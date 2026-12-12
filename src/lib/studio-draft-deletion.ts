import type { DatabaseSync } from "node:sqlite";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "./accounts";
import { rejectCrossSiteMutation } from "./request-security";

type Kind = "course" | "programme";
type CourseDraft = {
  id: number; code: string; status: string; version_number: number; created_by_email: string;
  activated_at: string | null; approval_recorded_at: string | null; approval_reference: string | null; review_comment: string | null;
};
type ProgrammeDraft = {
  id: number; code: string; status: string; version: number; lock_version: number; created_by_email: string; approval_json: string;
};

class DraftDeletionError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export function canDeleteCourseDraft(db: DatabaseSync, row: CourseDraft, email: string) {
  return row.created_by_email === email && ["draft", "rejected"].includes(row.status) &&
    !row.activated_at && !row.approval_recorded_at && !row.approval_reference &&
    row.review_comment !== "Unpublished for facilitator revision." &&
    !db.prepare(`SELECT 1 FROM admin_audit_log WHERE action IN ('course.activated_from_committee_record','course.unpublished_for_revision')
      AND json_extract(CASE WHEN json_valid(details_json) THEN details_json ELSE '{}' END,'$.courseId')=? LIMIT 1`).get(row.id);
}

export function canDeleteProgrammeDraft(row: ProgrammeDraft, email: string) {
  if (row.created_by_email !== email || row.status !== "draft") return false;
  try {
    const approval: unknown = JSON.parse(row.approval_json);
    return approval !== null && typeof approval === "object" && !Array.isArray(approval) && Object.keys(approval).length === 0;
  } catch { return false; }
}

const courseReferences = `
  SELECT 1 WHERE
    EXISTS (SELECT 1 FROM course_drafts WHERE code=$code AND id<>$id)
    OR EXISTS (SELECT 1 FROM course_revisions WHERE course_id=$id)
    OR EXISTS (SELECT 1 FROM enrollments WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM assessment_attempts WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM assessment_submissions WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM material_activity_submissions WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM learning_progress WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM certificates WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM colab_assignments WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM virtual_lab_submissions WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM course_runs WHERE offering_code=$code OR base_code=$code)
    OR EXISTS (SELECT 1 FROM course_cohorts WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM course_posts WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM delivery_sessions WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM programme_registrations WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM programme_credit_decisions WHERE course_code=$code)
    OR EXISTS (SELECT 1 FROM academic_programmes p,
      json_each(CASE WHEN json_valid(p.config_json) THEN p.config_json ELSE '{}' END, '$.courses') c
      WHERE json_extract(CASE WHEN c.type='object' THEN c.value ELSE '{}' END,'$.code')=$code)
    OR EXISTS (SELECT 1 FROM course_drafts c,
      json_each(CASE WHEN json_valid(c.design_json) THEN c.design_json ELSE '{}' END,'$.componentCredentialCodes') m
      WHERE c.id<>$id AND m.value=$code)`;

function hasFinanceRecords(db: DatabaseSync, kind: Kind, code: string) {
  return db.prepare(`SELECT 1 WHERE
    EXISTS (SELECT 1 FROM payment_orders WHERE offering_kind=$kind AND course_code=$code)
    OR EXISTS (SELECT 1 FROM learning_invoices WHERE offering_kind=$kind AND offering_code=$code)`)
    .get({ kind, code });
}

function clearOfferingSettings(db: DatabaseSync, kind: Kind, code: string) {
  db.prepare("DELETE FROM offering_access_groups WHERE offering_kind=? AND offering_code=?").run(kind, code);
  db.prepare("DELETE FROM offering_access WHERE offering_kind=? AND offering_code=?").run(kind, code);
  db.prepare("DELETE FROM offering_billing WHERE offering_kind=? AND offering_code=?").run(kind, code);
}

export function deleteStudioDraft(kind: Kind, id: number, expectedVersion: number, email: string) {
  return getRawDb().transaction(db => {
    let code: string;
    if (kind === "course") {
      const row = db.prepare("SELECT * FROM course_drafts WHERE id=?").get(id) as CourseDraft | undefined;
      if (!row || row.created_by_email !== email) throw new DraftDeletionError("Your course draft was not found.", 404);
      if (!canDeleteCourseDraft(db, row, email)) throw new DraftDeletionError("Only a draft that has never been published and is not awaiting review can be deleted.", 409);
      if (row.version_number !== expectedVersion) throw new DraftDeletionError("This draft changed. Refresh Saved courses before deleting it.", 409);
      code = row.code;
      if (db.prepare(courseReferences).get({ id, code }) || hasFinanceRecords(db, kind, code)) throw new DraftDeletionError("This course is linked to academic, delivery or financial records. It cannot be deleted from Course Studio.", 409);
      db.prepare("DELETE FROM course_team WHERE course_code=?").run(code);
      db.prepare("DELETE FROM library_readings WHERE course_code=?").run(code);
      db.prepare(`DELETE FROM studio_recovery WHERE draft_key=? OR
        json_extract(CASE WHEN json_valid(payload_json) THEN payload_json ELSE '{}' END,'$.draftId')=?`).run(`draft:${id}`, id);
      clearOfferingSettings(db, kind, code);
      db.prepare("DELETE FROM course_drafts WHERE id=?").run(id);
    } else {
      const row = db.prepare("SELECT * FROM academic_programmes WHERE id=?").get(id) as ProgrammeDraft | undefined;
      if (!row || row.created_by_email !== email) throw new DraftDeletionError("Your programme draft was not found.", 404);
      if (!canDeleteProgrammeDraft(row, email)) throw new DraftDeletionError("Only an unapproved programme draft that is not awaiting review can be deleted.", 409);
      if (row.lock_version !== expectedVersion) throw new DraftDeletionError("This draft changed. Refresh programmes before deleting it.", 409);
      if (db.prepare("SELECT 1 FROM programme_enrolments WHERE programme_id=? LIMIT 1").get(id)) throw new DraftDeletionError("This curriculum has learner applications or enrolments and cannot be deleted.", 409);
      code = row.code;
      // Access and fees belong to the programme code and are shared across versions.
      if (!db.prepare("SELECT 1 FROM academic_programmes WHERE code=? AND id<>? LIMIT 1").get(code, id)) {
        if (hasFinanceRecords(db, kind, code)) throw new DraftDeletionError("This programme has financial records and cannot be deleted.", 409);
        clearOfferingSettings(db, kind, code);
      }
      db.prepare("DELETE FROM academic_programmes WHERE id=?").run(id);
    }
    db.prepare("INSERT INTO admin_audit_log(admin_email,action,details_json) VALUES(?,?,?)")
      .run(email, kind + ".draft_deleted", JSON.stringify({ id, code, expectedVersion }));
    return { deleted: true, id };
  });
}

export async function deleteStudioDraftRequest(request: Request, kind: Kind) {
  const originError = rejectCrossSiteMutation(request);
  if (originError) return originError;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const payload = await request.json().catch(() => null) as { id?: number; expectedVersion?: number } | null;
  const { id, expectedVersion } = payload ?? {};
  if (!id || !expectedVersion || !Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    return Response.json({ error: "Choose a valid saved draft and its current version." }, { status: 400 });
  }
  try {
    return Response.json(deleteStudioDraft(kind, id, expectedVersion, account.profile.email), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (!(error instanceof DraftDeletionError)) throw error;
    return Response.json({ error: error.message }, { status: error.status });
  }
}
