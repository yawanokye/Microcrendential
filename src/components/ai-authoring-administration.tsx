"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

type Usage = { owner_email: string; requests: number; input_tokens: number; output_tokens: number };

type LimitStatus = { admin?: boolean; dailyLimit: number | null; institutionDailyLimit: number | null; institutionUsage?: Usage[] };

export function AiAuthoringAdministration() {
  const [limit, setLimit] = useState<number | null>(null), [draft, setDraft] = useState<string | null>(null);
  const [institutionLimit, setInstitutionLimit] = useState<number | null>(null), [institutionDraft, setInstitutionDraft] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage[]>([]), [ready, setReady] = useState(false), [saving, setSaving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/course-ai/jobs");
        if (!response.ok) return;
        const data = await response.json() as LimitStatus;
        if (!cancelled && data.admin) { setReady(true); setLimit(data.dailyLimit); setInstitutionLimit(data.institutionDailyLimit); setUsage(data.institutionUsage || []); }
      } catch { /* Retain the last loaded settings if the connection is interrupted. */ }
    };
    void load(); const timer = window.setInterval(() => void load(), 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);
  if (!ready) return null;
  const perFacilitator = draft ?? (limit === null ? "" : String(limit));
  const institution = institutionDraft ?? (institutionLimit === null ? "" : String(institutionLimit));
  return <details className="studio-tools ai-authoring-administration">
    <summary>AI authoring usage and limits</summary>
    <p>There is no daily limit unless an administrator sets one. Each outline, agent response or lesson section can use an AI call. A resumed course reserves calls only for unfinished sections.</p>
    <table><thead><tr><th>Facilitator</th><th>Calls reserved</th><th>Input tokens</th><th>Output tokens</th></tr></thead><tbody>{usage.map(u => <tr key={u.owner_email}><td>{u.owner_email}</td><td>{u.requests}</td><td>{u.input_tokens || 0}</td><td>{u.output_tokens || 0}</td></tr>)}</tbody></table>
    <p>{usage.reduce((sum,u) => sum + u.requests,0)} institution-wide calls reserved today. {institutionLimit === null ? "No institution-wide daily limit is set." : `Institution-wide daily limit: ${institutionLimit.toLocaleString()}.`}</p>
    <p>Each facilitator: {limit === null ? "no daily limit" : `${limit.toLocaleString()} calls per day`}.</p>
    <form onSubmit={async event => {
      event.preventDefault(); setSaving(true);
      try {
        const response = await fetch("/api/course-ai/jobs", {method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({dailyLimit:perFacilitator === "" ? null : Number(perFacilitator),institutionDailyLimit:institution === "" ? null : Number(institution)})});
        const data = await response.json() as LimitStatus & {error?: string};
        if (!response.ok) throw new Error(data.error || "The AI limits could not be saved.");
        setLimit(data.dailyLimit); setInstitutionLimit(data.institutionDailyLimit); setDraft(null); setInstitutionDraft(null); toast.success("AI authoring limits saved");
      } catch (error) { toast.error(error instanceof Error ? error.message : "The AI limits could not be saved."); }
      finally { setSaving(false); }
    }}>
      <label>Daily AI calls per facilitator<input type="number" min={1} max={1000000} value={perFacilitator} onChange={event => setDraft(event.target.value)} placeholder="No limit" /><small>Leave blank for no limit.</small></label>
      <label>Daily AI calls across the institution<input type="number" min={1} max={10000000} value={institution} onChange={event => setInstitutionDraft(event.target.value)} placeholder="No limit" /><small>Leave blank for no limit.</small></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save AI usage limits"}</button>
    </form>
    <p>These are limits on course-authoring requests, not currency spending caps. AI usage can still incur charges. OCR extraction and external tool charges are separate.</p>
  </details>;
}
