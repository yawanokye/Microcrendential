import { after } from "next/server";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile, type AccountProfile } from "@/lib/accounts";
import { recordAudit } from "@/lib/audit";
import type { AssessmentConfigRecord } from "@/lib/assessment-policy";
import { coursePermission, parseRecord } from "@/lib/course-access";
import { courseAiStatus } from "@/lib/course-ai";
import { processWholeCourseAiJob, queueCourseAi, recoverStaleAiJobs } from "@/lib/course-ai-jobs";
import { normalizeCourseDesign, type CourseMaterialRecord } from "@/lib/course-design";
import { assessmentRequired } from "@/lib/delivery-policy";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { reviewedAssessmentSources, wholeAssessmentBlueprint } from "@/lib/whole-course-assessment";
import { assessmentSourceDigest } from "@/lib/whole-course-assessment-source";

class SourceReviewError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const codeFor = (value: unknown) => typeof value === "string" ? value.trim().toUpperCase().slice(0, 80) : "";
async function editableSource(profile: AccountProfile, code: string, revisionId: number) {
  if (!code || revisionId < 0 || !Number.isSafeInteger(revisionId)) throw new SourceReviewError("Choose a saved course or revision first.", 400);
  const db = getRawDb();
  const row = await db.prepare("SELECT id, title, status, materials_json, design_json, assessment_config_json FROM course_drafts WHERE code=?").bind(code)
    .first<{ id: number; title: string; status: string; materials_json: string; design_json: string; assessment_config_json: string }>();
  if (!row || !await coursePermission(profile, code, "teach")) throw new SourceReviewError("An editable course draft could not be found.", 404);
  let snapshot = { title: row.title, materials: parseRecord<CourseMaterialRecord[]>(row.materials_json, []), design: normalizeCourseDesign(parseRecord(row.design_json, {})),
    assessmentConfig: parseRecord<AssessmentConfigRecord>(row.assessment_config_json, {}) };
  if (revisionId) {
    const revision = await db.prepare("SELECT status, snapshot_json, created_by_email FROM course_revisions WHERE id=? AND course_id=?").bind(revisionId, row.id)
      .first<{ status: string; snapshot_json: string; created_by_email: string }>();
    if (!revision || profile.role !== "admin" && revision.created_by_email !== profile.email) throw new SourceReviewError("That revision is not editable by your account.", 404);
    if (!["draft", "rejected"].includes(revision.status)) throw new SourceReviewError("Open an editable revision before generating questions.", 409);
    const value = parseRecord<{ title?: string; materials?: CourseMaterialRecord[]; design?: unknown; assessmentConfig?: AssessmentConfigRecord }>(revision.snapshot_json, {});
    snapshot = { title: value.title ?? row.title, materials: value.materials ?? [], design: normalizeCourseDesign(value.design), assessmentConfig: value.assessmentConfig ?? {} };
  } else if (!["draft", "rejected"].includes(row.status)) {
    throw new SourceReviewError("Use an editable draft or a controlled revision of the published course.", 409);
  }
  if (snapshot.design.credentialStructure === "broader" || !assessmentRequired(snapshot.design.certificate.awardType)) throw new SourceReviewError("This offering uses inherited, attendance or participation evidence and does not require a whole-course final assessment.", 400);
  return { ...snapshot, code, digest: assessmentSourceDigest(snapshot.design, snapshot.materials) };
}

function errorReply(error: unknown, fallback: string) {
  return Response.json({ error: error instanceof Error ? error.message : fallback }, { status: error instanceof SourceReviewError ? error.status : 409 });
}

export async function GET(request: Request) {
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const params = new URL(request.url).searchParams;
  try {
    const source = await editableSource(account.profile, codeFor(params.get("code")), Number(params.get("revisionId") || 0));
    const { items, clips, missingSections, missingOutcomes, unfinished } = reviewedAssessmentSources(source.design, source.materials);
    return Response.json({ digest: source.digest, items, clipCount: clips.length, missingSections, missingOutcomes, unfinished,
      sections: source.design.sections.length, outcomes: source.design.outcomes.length }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) { return errorReply(error, "The saved assessment sources could not be loaded."); }
}

export async function POST(request: Request) {
  const origin = rejectCrossSiteMutation(request);
  if (origin) return origin;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const body = await request.json().catch(() => null) as { courseCode?: string; revisionId?: number; count?: number; reviewedDigest?: string; reviewConfirmed?: boolean } | null;
  if (body?.reviewConfirmed !== true || !/^[a-f0-9]{64}$/.test(body.reviewedDigest ?? "")) return Response.json({ error: "Confirm the saved course sources before requesting a final assessment." }, { status: 400 });
  try {
    const revisionId = Number(body.revisionId ?? 0);
    const source = await editableSource(account.profile, codeFor(body.courseCode), revisionId);
    if (source.digest !== body.reviewedDigest) throw new SourceReviewError("The saved material changed. Reopen the source review before generating.", 409);
    const blueprint = wholeAssessmentBlueprint(source.design, source.materials, Number(body.count), source.digest, revisionId || undefined);
    if (!courseAiStatus().providers.some(provider => provider.configured)) throw new SourceReviewError("AI authoring is unavailable. You can still add and review questions manually.", 503);
    const existing = (source.assessmentConfig.questions ?? []).slice(0, 60).map(question => String(question.prompt || "").slice(0, 180));
    await recoverStaleAiJobs();
    const id = queueCourseAi(account.profile.email, { mode: "whole_assessment", provider: "auto", sectionCount: 1, targetCourseCode: source.code,
      preferredTitle: source.title, sourceText: JSON.stringify(existing), wholeAssessment: blueprint });
    after(() => processWholeCourseAiJob(id));
    await recordAudit(account.profile.email, "course_ai.whole_assessment_queued", { jobId: id, courseCode: source.code, revisionId, count: blueprint.slots.length, evidenceCount: blueprint.evidence.length });
    return Response.json({ job: { id } }, { status: 202 });
  } catch (error) {
    return errorReply(error, "The whole-course assessment request could not be started.");
  }
}
