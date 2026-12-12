"use client";

import { useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { CourseAiProposal } from "@/lib/course-ai";
import { aiJourneyView, type AiJourney, type AiNext } from "@/lib/ai-design-progress";

export type SavedCourseAiJob = {
  id: string; mode: string; status: string; createdAt: string;
  stage?: string; outlineApproved?: boolean;
  proposal?: CourseAiProposal; progress?: { total: number; completed: number; sections?: Array<{ index: number; status: string; phase: string }> };
};
type WorkingCopy = { key: string; title: string; code: string; updatedAt: string; value: Record<string, unknown> };

export function AiStudioHome({ onStartNew, onOpenAgent, onOpenRequests, onReview, onRestore, onNext, journey, editorReady, backupBusy, refreshToken }: {
  onStartNew: () => void; onOpenAgent: () => void; onOpenRequests: () => void;
  onReview: (job: SavedCourseAiJob, separate: boolean) => void;
  onRestore: (value: Record<string, unknown>) => void; onNext: (next: AiNext, job?: SavedCourseAiJob) => void;
  journey: AiJourney | null; editorReady: boolean; backupBusy: boolean; refreshToken: number;
}) {
  const [jobs, setJobs] = useState<SavedCourseAiJob[]>([]), [copies, setCopies] = useState<WorkingCopy[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [showAll, setShowAll] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const response = await fetch("/api/course-ai/jobs?view=course-proposals", {cache:"no-store"});
      if (!response.ok) throw new Error();
      const data = await response.json() as { jobs?: SavedCourseAiJob[] };
      setJobs(data.jobs || []); setError("");
    } catch { setError("Saved AI work could not be loaded. Refresh to try again."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadJobs(); const timer = window.setInterval(() => void loadJobs(), 10000); return () => window.clearInterval(timer); }, [loadJobs, journey?.jobId]);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/delivery?area=recovery", {cache:"no-store"}).then(async response => {
      if (!response.ok) return;
      const data = await response.json() as { items?: { draft_key: string; payload_json: string; updated_at: string }[] };
      const entries: WorkingCopy[] = [];
      for (const row of data.items || []) {
        try {
          const value: unknown = JSON.parse(row.payload_json);
          if (!value || typeof value !== "object" || Array.isArray(value)) continue;
          const copy = value as Record<string, unknown>;
          if (!copy.design || !Array.isArray(copy.materials)) continue;
          entries.push({ key: row.draft_key, title: String(copy.courseTitle || "Untitled working copy"), code: String(copy.courseCode || "Code not set"), updatedAt: row.updated_at, value: copy });
        } catch { /* Ignore a damaged recovery entry without hiding the rest. */ }
      }
      if (!cancelled) setCopies(entries);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [refreshToken]);

  const activeJob = jobs.find(job => job.id === journey?.jobId);
  const progress = aiJourneyView(journey, activeJob, editorReady);
  const taskState = {complete:"Completed",current:"Next",waiting:"In progress",upcoming:"Not started",skipped:"Not required",unrecorded:"Not recorded"} as const;

  return <section className="studio-ai-home" aria-labelledby="studio-ai-home-title">
    <div className="studio-ai-home-heading"><span><Sparkles aria-hidden="true" /></span><div><p className="eyebrow">OPTIONAL AI COURSE DESIGN</p><h3 id="studio-ai-home-title">AI course design</h3><p>Describe your course, approve the outline, then review and save the generated lessons and assessment.</p></div></div>
    <div className="studio-ai-home-actions"><button type="button" className="dialog-primary" disabled={backupBusy} onClick={onStartNew}>{backupBusy ? "Keeping a working copy…" : "Start a new course with AI"}</button><button type="button" className="secondary-action" onClick={onOpenAgent}>Use AI with the open course</button></div>
    <section className="studio-ai-progress" aria-labelledby="studio-ai-progress-title">
      <div className="studio-ai-progress-heading"><div><h4 id="studio-ai-progress-title">AI course design progress</h4><p>{journey?.title || activeJob?.proposal?.draft?.title || "Your current AI course design"}</p></div><span>Progress in this browser tab</span></div>
      <ol>{progress.steps.map((step,index) => <li key={step.label} className={`ai-progress-${step.status}`} aria-current={step.status === "current" || step.status === "waiting" ? "step" : undefined}><span className="ai-progress-number" aria-hidden="true">{step.status === "complete" ? "✓" : index+1}</span><span><b>{step.label}</b><small>{taskState[step.status]}</small></span></li>)}</ol>
      <div className="studio-ai-progress-next"><p role="status">{progress.message}</p><button type="button" disabled={backupBusy} onClick={() => onNext(progress.next,activeJob)}>{progress.label}</button></div>
    </section>
    <details className="studio-ai-saved" aria-labelledby="studio-ai-saved-title">
      <summary><h4 id="studio-ai-saved-title">Saved AI proposals</h4><span>{loading ? "Loading…" : `${jobs.length} available`}</span></summary>
      <p>Your latest 30 AI results appear here. Apply and save a proposal to add the course to Saved courses.</p>
      {loading ? <p>Loading your AI work…</p> : error ? <p role="alert">{error}</p> : jobs.length === 0 ? <p>No AI course proposals yet. Start a course above to create one.</p> : <div className="studio-ai-saved-list">{(showAll ? jobs : jobs.slice(0, 3)).map(job => {
        const completed = job.status === "completed" && job.proposal?.draft;
        const label = completed ? job.proposal?.stage === "outline" ? "Outline ready to review" : "Lessons and activities ready to review" : job.status === "failed" ? "Request needs attention" : "Generation in progress";
        return <article key={job.id}><div><b>{job.proposal?.draft?.title || "Course design request"}</b><small>{label}{job.progress?.total ? ` · ${job.progress.completed}/${job.progress.total} sections` : ""}{job.proposal?.targetCourseCode ? ` · ${job.proposal.targetCourseCode}` : ""}</small></div><div className="studio-ai-saved-actions">{completed ? <>{job.mode !== "improve" && <button type="button" disabled={backupBusy} onClick={() => onReview(job, true)}>Review as a new course</button>}<button type="button" disabled={backupBusy} onClick={() => onReview(job, false)}>{job.proposal?.targetCourseCode ? "Review this course redesign" : "Review for open course"}</button></> : <button type="button" onClick={onOpenRequests}>Open AI requests</button>}</div></article>;
      })}</div>}
      {jobs.length > 3 && <button type="button" className="studio-ai-more" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer proposals" : `Show ${jobs.length} recent proposals`}</button>}
    </details>
    {copies.length > 0 && <details className="studio-ai-recovery" id="ai-working-copies"><summary>Restore a saved working copy</summary><p>Working copies help recover edits. Restoring one opens it in the editor; save it as a course draft when ready.</p>{copies.map(copy => <div className="studio-ai-copy" key={copy.key} data-recovery-key={copy.key}><span><b>{copy.title}</b><small>{copy.code} · Recovery copy · {copy.updatedAt}</small></span><button type="button" disabled={backupBusy} onClick={() => onRestore(copy.value)}>Restore copy</button></div>)}</details>}
  </section>;
}
