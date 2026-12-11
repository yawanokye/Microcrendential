import type { DatabaseSync } from "node:sqlite";
import { getRawDb } from "@/db/raw";
import { nonSampleOfferingSql } from "./pilot-sample-offerings";

export type PilotOfferingSelection = { kind: "course" | "programme"; code: string; version: number };
type Offering = PilotOfferingSelection & { title: string; reference: string };
export const pilotScopeLimit = 12;
const setting = "pilot_offering_scope_v1";

export function selectionKey(item: PilotOfferingSelection) {
  return JSON.stringify([item.kind, item.code, item.version]);
}

function approvedOfferings(db: DatabaseSync) {
  return db.prepare(`
    SELECT 'course' AS kind, code, version_number AS version, title, approval_reference AS reference
    FROM course_drafts
    WHERE status='active' AND TRIM(COALESCE(approval_reference,'')) <> '' AND ${nonSampleOfferingSql("code")}
    UNION ALL
    SELECT 'programme', code, version, title, json_extract(approval_json,'$.reference')
    FROM academic_programmes
    WHERE status='active' AND TRIM(COALESCE(json_extract(approval_json,'$.reference'),'')) <> '' AND ${nonSampleOfferingSql("code")}
    ORDER BY title, code, version
  `).all() as Offering[];
}

function selectedOfferings(db: DatabaseSync) {
  const row = db.prepare("SELECT setting_value, updated_at FROM platform_settings WHERE setting_key=?").get(setting) as { setting_value: string; updated_at: string } | undefined;
  if (!row) return { selected: [] as PilotOfferingSelection[], savedAt: null };
  try {
    const parsed = JSON.parse(row.setting_value) as PilotOfferingSelection[];
    if (!Array.isArray(parsed) || parsed.length > pilotScopeLimit || parsed.some(item => !item || !["course","programme"].includes(item.kind) || typeof item.code !== "string" || !Number.isInteger(item.version))) throw new Error();
    return { selected: parsed, savedAt: row.updated_at };
  } catch { return { selected: [] as PilotOfferingSelection[], savedAt: null }; }
}

export function readPilotScope() {
  return getRawDb().read(db => {
    const candidates = approvedOfferings(db);
    const { selected, savedAt } = selectedOfferings(db);
    const active = new Set(candidates.map(selectionKey));
    const stale = selected.filter(item => !active.has(selectionKey(item)));
    return { candidates, selected, stale, savedAt, ready: selected.length > 0 && !stale.length };
  });
}

export function savePilotScope(actor: string, selected: PilotOfferingSelection[]) {
  const keys = new Set(selected.map(selectionKey));
  if (keys.size !== selected.length || keys.size > pilotScopeLimit) return false;
  return getRawDb().transaction(db => {
    const active = new Set(approvedOfferings(db).map(selectionKey));
    if (selected.some(item => !active.has(selectionKey(item)))) return false;
    db.prepare("INSERT INTO platform_settings(setting_key,setting_value,updated_by_email) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by_email=excluded.updated_by_email,updated_at=CURRENT_TIMESTAMP")
      .run(setting, JSON.stringify(selected), actor);
    db.prepare("INSERT INTO admin_audit_log(admin_email,action,details_json) VALUES(?,?,?)").run(actor, "pilot.scope_recorded", JSON.stringify({ selected }));
    return true;
  });
}
