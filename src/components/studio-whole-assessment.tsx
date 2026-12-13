"use client";

import { useEffect, useState } from "react";
import { QuestionMarkingGuide } from "./staff-marking-guide";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { publicCourseAiError } from "@/lib/course-ai-display";
import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { WHOLE_ASSESSMENT_MIN, WHOLE_ASSESSMENT_MAX, type AssessmentSourceRef, type WholeCourseAssessment } from "@/lib/whole-course-assessment";

type SourceReview = {
  digest: string; items: { title: string; kind: AssessmentSourceRef["kind"]; note: string; ready: boolean }[];
  clipCount: number; missingSections: string[]; missingOutcomes: string[]; unfinished: number; sections: number; outcomes: number;
};
type Prepared = { selection: WholeCourseAssessment; count: number; revisionId?: number };
type Proposal = { wholeAssessment: Prepared; draft: { assessmentConfig: { questions: AssessmentQuestionRecord[] } }; warnings: string[] };
type Job = { id: string; status: "queued" | "running" | "completed" | "failed"; proposal?: Proposal; error?: string };

export function StudioWholeAssessment({ courseCode, revisionId, initialCount, onClose, onReviewContent, onApply }: {
  courseCode: string; revisionId: number | null; initialCount?: number; onClose: () => void; onReviewContent: () => void;
  onApply: (questions: AssessmentQuestionRecord[], selection: WholeCourseAssessment) => void;
}) {
  const [count, setCount] = useState(initialCount ?? 20);
  const [source, setSource] = useState<SourceReview>();
  const [reviewedDigest, setReviewedDigest] = useState("");
  const [job, setJob] = useState<Job>();
  const [jobId, setJobId] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [failure, setFailure] = useState("");
  const [reload, setReload] = useState(0);
  const params = `code=${encodeURIComponent(courseCode)}&revisionId=${revisionId || 0}`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/course-ai/whole-assessment?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async res => { const result = await res.json() as SourceReview & { error?: string }; if (!res.ok) throw new Error(result.error || "The materials could not be loaded."); return result; })
      .then(result => { if (!controller.signal.aborted) setSource(result); })
      .catch(error => { if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : "The materials could not be loaded."); });
    return () => controller.abort();
  }, [params, reload]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const res = await fetch(`/api/course-ai/jobs?view=whole-assessment&${params}`, { cache: "no-store", signal: controller.signal });
        const data = await res.json() as { jobs?: Job[] };
        if (!res.ok) throw new Error("The saved final assessment could not be loaded.");
        if (controller.signal.aborted) return;
        const result = jobId ? data.jobs?.find(item => item.id === jobId) : data.jobs?.[0];
        setJob(result);
        if (result?.status === "queued" || result?.status === "running" || jobId && !result) timer = setTimeout(check, 2000);
      } catch (error) {
        if (!controller.signal.aborted) setFailure(error instanceof Error ? error.message : "The saved final assessment could not be loaded.");
      }
    }
    void check();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [params, jobId, reload]);

  const waiting = requesting || Boolean(jobId && !job && !failure) || job?.status === "queued" || job?.status === "running";
  const ready = Boolean(source && !source.unfinished && !source.missingSections.length && !source.missingOutcomes.length && source.items.some(item => item.ready));
  const proposal = job?.status === "completed" && job.proposal?.wholeAssessment ? job.proposal : null;
  const questions = proposal?.draft.assessmentConfig.questions ?? [];
  const current = Boolean(proposal && proposal.wholeAssessment.selection.sourceDigest === source?.digest && (proposal.wholeAssessment.revisionId ?? null) === revisionId);
  const complete = Boolean(proposal && questions.length === proposal.wholeAssessment.count);
  const generate = async () => {
    if (waiting || !source || !ready || reviewedDigest !== source.digest) return;
    setRequesting(true); setFailure("");
    try {
      const response = await fetch("/api/course-ai/whole-assessment", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseCode, revisionId, count, reviewConfirmed: true, reviewedDigest }) });
      const result = await response.json() as { job?: { id: string }; error?: string };
      if (!response.ok || !result.job) throw new Error(result.error || "The final assessment request could not start.");
      setJob(undefined); setJobId(result.job.id);
    } catch (error) {
      setFailure(publicCourseAiError(error instanceof Error ? error.message : null, "The final assessment request could not start."));
    } finally {
      setRequesting(false);
    }
  };
  const sources = proposal ? new Map(questions.map(question => [question.id, (question.assessmentSources ?? []).map(item => item.title).join(", ")])) : new Map<string, string>();
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="course-decision-dialog studio-whole-assessment-dialog">
      <DialogHeader className="course-decision-heading"><DialogTitle>Whole-course final assessment</DialogTitle>
        <DialogDescription>Confirm the saved course materials, then draft 10 to 30 questions across the sections and outcomes. Questions still need preview and facilitator approval before submission.</DialogDescription>
      </DialogHeader>
      <div className="course-decision-body">
        {!source && !failure && <p role="status">Loading reviewed course materials…</p>}
        {source && <section>
          <h3>1. Confirm the latest course materials</h3><p>{source.sections} sections · {source.outcomes} outcomes · {source.items.filter(item => item.ready).length} readable sources</p>
          <details><summary>See the reviewed readings, uploads and videos</summary>
            <ul className="whole-assessment-sources">{source.items.map((item, index) => <li key={index}><b>{item.title}</b> · {item.kind}. {item.note}</li>)}</ul>
          </details>
          {!!source.unfinished && <p className="course-review-error">Finish the accessibility or alignment review for {source.unfinished} learning {source.unfinished === 1 ? "material" : "materials"} first.</p>}
          {!!source.missingSections.length && <p className="course-review-error">Add reviewed material to: {source.missingSections.join(", ")}.</p>}
          {!!source.missingOutcomes.length && <details className="course-review-error"><summary>{source.missingOutcomes.length} outcomes need reviewed material linked to them</summary>
            <ul>{source.missingOutcomes.map((outcome, index) => <li key={index}>{outcome}</li>)}</ul>
          </details>}
          {!ready && <button type="button" className="secondary-action" onClick={onReviewContent}>Return to Content review</button>}
          <label className="record-checkbox"><input type="checkbox" disabled={!ready} checked={reviewedDigest === source.digest} onChange={event => setReviewedDigest(event.target.checked ? source.digest : "")} />I have reviewed these saved materials and approve them as the basis for the final assessment.</label>
          <h3>2. Draft a mix of question types</h3>
          <p>Multiple choice, fill-in, matching and short typed essays{source.clipCount ? ", plus video-pause questions from the reviewed clips." : ". No timed video clip is available. Reviewed untimed transcripts can still inform written questions."}</p>
          {!source.clipCount && <small>For video-pause questions, use a playable video and a reviewed transcript with consecutive timestamps, for example 00:15 and 00:45.</small>}
          <div className="governance-record-grid"><label>Questions in the final assessment<select aria-label="Questions in the final assessment" value={count} onChange={event => setCount(Number(event.target.value))}>
            {Array.from({ length: WHOLE_ASSESSMENT_MAX - WHOLE_ASSESSMENT_MIN + 1 }, (_, index) => <option key={index}>{index + WHOLE_ASSESSMENT_MIN}</option>)}
          </select></label></div>
          <button type="button" className="secondary-action" disabled={!ready || reviewedDigest !== source.digest || waiting} onClick={() => void generate()}>Generate final assessment</button>
        </section>}
        {waiting && <p role="status">Drafting the final assessment. You can close this window and return to the saved request.</p>}
        {failure && <p className="course-review-error" role="alert">{failure} <button type="button" onClick={() => { setFailure(""); setReload(value => value + 1); }}>Refresh source review</button></p>}
        {job?.status === "failed" && <p className="course-review-error" role="alert">{publicCourseAiError(job.error, "The final assessment could not be generated. Try again.")}</p>}
        {proposal && <section className="assessment-ai-suggestions" aria-label="Whole-course questions">
          <h3>3. Review the proposed set</h3>
          <p>{questions.length} of {proposal.wholeAssessment.count} drafted · {proposal.wholeAssessment.selection.formats.join(", ")}</p>
          {!current && source && <p className="course-review-error">This request used an earlier version of the course materials. Generate a fresh set from the latest review.</p>}
          {proposal.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
          {questions.map((question, index) => <details key={question.id}>
            <summary>{index + 1}. {question.type} · {question.prompt}</summary>
            <p><b>Sources:</b> {sources.get(question.id)}</p>
            {!!question.options?.length && <p><b>Choices:</b> {question.options.join(" · ")}</p>}
            {!!question.pairs?.length && <ul>{question.pairs.map((pair, i) => <li key={i}>{pair.left} → {pair.right}</li>)}</ul>}
            {question.correctAnswer && <p><b>Answer or model points:</b> {question.correctAnswer}</p>}
            <QuestionMarkingGuide question={question}/>
            {question.videoTranscript && <p><b>Clip:</b> {question.videoStart}–{question.videoEnd} seconds. {question.videoTranscript}</p>}
          </details>)}
        </section>}
      </div>
      <footer className="course-decision-footer"><div>
        <button type="button" className="secondary-action" onClick={onClose}>Close</button>
        <button type="button" className="primary-action" disabled={!proposal || !current || !complete || waiting}
          onClick={() => { if (proposal && current && complete) onApply(questions, proposal.wholeAssessment.selection); }}>Add final set for question review</button>
      </div></footer>
    </DialogContent>
  </Dialog>;
}
