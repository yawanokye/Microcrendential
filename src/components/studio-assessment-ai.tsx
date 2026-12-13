"use client";

import { useEffect, useState } from "react";
import { QuestionMarkingGuide } from "./staff-marking-guide";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aiAssessmentFormats, assessmentPromptKey, MAX_AI_ASSESSMENT_QUESTIONS, type AiAssessmentFormat } from "@/lib/assessment-question-ai";
import { MAX_ASSESSMENT_BANK_SIZE, type AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { publicCourseAiError } from "@/lib/course-ai-display";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";

type RequestJob = {
  id: string; status: "queued" | "running" | "completed" | "failed"; error?: string; createdAt: string;
  proposal?: { draft: { assessmentConfig: { questions: AssessmentQuestionRecord[] } }; warnings: string[] };
};

export function StudioAssessmentAi({ courseCode, title, outcomes, materials, questions, onAdd, onClose }: {
  courseCode: string; title: string; outcomes: LearningOutcome[]; materials: CourseMaterialRecord[];
  questions: AssessmentQuestionRecord[]; onAdd: (questions: AssessmentQuestionRecord[]) => void; onClose: () => void;
}) {
  const [format, setFormat] = useState<AiAssessmentFormat>("Mixed");
  const [outcomeId, setOutcomeId] = useState("");
  const [count, setCount] = useState(3);
  const [jobId, setJobId] = useState("");
  const [jobs, setJobs] = useState<RequestJob[]>([]);
  const [exclude, setExclude] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [loadingError, setLoadingError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const room = Math.max(0, MAX_ASSESSMENT_BANK_SIZE - questions.length);
  const readyOutcomes = outcomes.filter(outcome => outcome.statement.trim());
  const selectedJob = jobId ? jobs.find(job => job.id === jobId) : jobs[0];
  const waiting = starting || Boolean(jobId && !selectedJob && !loadingError) || selectedJob?.status === "queued" || selectedJob?.status === "running";
  const suggestions = selectedJob?.status === "completed" ? selectedJob.proposal?.draft.assessmentConfig.questions ?? [] : [];
  const used = new Set(questions.map(question => assessmentPromptKey(question.prompt || "")));
  const selected = suggestions.filter(question => !exclude.includes(question.id) && !used.has(assessmentPromptKey(question.prompt || "")));
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    if (!courseCode.trim()) return;
    async function poll() {
      try {
        const response = await fetch(`/api/course-ai/jobs?view=assessment&code=${encodeURIComponent(courseCode)}`, { cache: "no-store", signal: controller.signal });
        const result = await response.json() as { jobs?: RequestJob[] };
        if (!response.ok) throw new Error("The saved assessment requests could not be loaded.");
        if (controller.signal.aborted) return;
        const saved = result.jobs ?? [];
        setJobs(saved);
        setLoadingError("");
        const watch = jobId ? saved.find(job => job.id === jobId) : saved[0];
        if (jobId && !watch || watch?.status === "queued" || watch?.status === "running") timer = setTimeout(poll, 1800);
      } catch {
        if (!controller.signal.aborted) setLoadingError("The assessment requests could not be loaded. You can try again.");
      }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [courseCode, jobId, refresh]);
  const generate = async () => {
    if (waiting || room === 0) return;
    setStarting(true);
    setError("");
    const chosen = readyOutcomes.filter(outcome => !outcomeId || outcome.id === outcomeId);
    const chosenIds = new Set(chosen.map(outcome => outcome.id));
    const relevant = materials.filter(material => !material.developmentPending && material.outcomeIds?.some(id => chosenIds.has(id)));
    const lessonContext = (relevant.length ? relevant : materials.filter(material => !material.developmentPending)).slice(0, 8)
      .map(material => `${material.title}: ${(material.plainText ?? "").slice(0, 1600)}`).join("\n").slice(0, 10000);
    try {
      const response = await fetch("/api/course-ai/assessment", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseCode, title, format, count: Math.min(count, room), outcomes: chosen.map(({ id, statement }) => ({ id, statement })),
          lessonContext, previousPrompts: questions.map(question => question.prompt) }),
      });
      const result = await response.json() as { job?: { id: string }; error?: string };
      if (!response.ok || !result.job) throw new Error(result.error || "The request could not start.");
      setJobId(result.job.id);
      setRefresh(value => value + 1);
    } catch (cause) {
      setError(publicCourseAiError(cause instanceof Error ? cause.message : "", "Extra questions could not be drafted."));
    } finally {
      setStarting(false);
    }
  };
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="course-decision-dialog studio-assessment-ai-dialog">
      <DialogHeader className="course-decision-heading"><DialogTitle>Draft more questions with AI</DialogTitle>
        <DialogDescription>Use course outcomes and lesson excerpts to draft extra questions. Your existing bank and assessment settings stay as they are.</DialogDescription>
      </DialogHeader>
      <div className="course-decision-body">
        <div className="governance-record-grid">
          <label>Learning outcome<select aria-label="Learning outcome" value={outcomeId} onChange={event => setOutcomeId(event.target.value)}><option value="">All course outcomes</option>
            {readyOutcomes.map((outcome, index) => <option key={outcome.id} value={outcome.id}>{index + 1}. {outcome.statement}</option>)}</select></label>
          <label>Question format<select aria-label="Question format" value={format} onChange={event => setFormat(event.target.value as AiAssessmentFormat)}>
            {aiAssessmentFormats.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Number of new questions<select aria-label="Number of new questions" value={Math.min(count, Math.max(1, room))} onChange={event => setCount(Number(event.target.value))}>
            {Array.from({ length: Math.min(MAX_AI_ASSESSMENT_QUESTIONS, Math.max(1, room)) }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label>
        </div>
        <button type="button" className="secondary-action" disabled={waiting || !readyOutcomes.length || !title.trim() || !courseCode.trim() || room === 0} onClick={() => void generate()}>Generate assessment questions</button>
        {(!readyOutcomes.length || !title.trim() || !courseCode.trim()) && <p>Complete the course title, code and at least one outcome to use AI here.</p>}
        {room === 0 && <p>The bank is full. Remove an item before adding new questions.</p>}
        {waiting && <p role="status">Drafting questions. You can close this window and return to the saved request.</p>}
        {error && <p role="alert" className="course-review-error">{error}</p>}
        {loadingError && <p role="alert">{loadingError} <button type="button" onClick={() => setRefresh(value => value + 1)}>Retry</button></p>}
        {selectedJob?.status === "failed" && <p role="alert" className="course-review-error">{publicCourseAiError(selectedJob.error, "This request could not draft questions. Try another format or outcome.")}</p>}
        {jobs.length > 1 && <label className="assessment-ai-saved">Saved requests<select value={selectedJob?.id || ""} onChange={event => { setJobId(event.target.value); setExclude([]); }}>
          {jobs.map((job, index) => <option key={job.id} value={job.id}>{index === 0 ? "Latest request" : `Request ${index + 1}`} · {job.status}</option>)}</select></label>}
        {suggestions.length > 0 && <section className="assessment-ai-suggestions" aria-label="Drafted questions">
          <h3>Choose which questions to add</h3>
          {selectedJob?.proposal?.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
          {suggestions.map((question, index) => {
            const duplicate = used.has(assessmentPromptKey(question.prompt || ""));
            return <article key={question.id}>
              <label><input type="checkbox" disabled={duplicate} checked={!duplicate && !exclude.includes(question.id)}
                onChange={event => setExclude(omitted => event.target.checked ? omitted.filter(id => id !== question.id) : [...omitted, question.id])} />
                <span><small>{question.type} · {question.points ?? 1} marks{duplicate ? " · already in the bank" : ""}</small><b>{question.prompt}</b></span></label>
              <p><b>Answer or key points:</b> {question.correctAnswer || "Check the answer in the question editor."}</p>
              {!!question.options?.length && <p><b>Options:</b> {question.options.join(" · ")}</p>}
              <QuestionMarkingGuide question={question}/>
              {!question.outcomeIds?.length && <p>Assign an outcome to question {index + 1} before approval.</p>}
            </article>;
          })}
        </section>}
      </div>
      <footer className="course-decision-footer"><div>
        <button type="button" className="secondary-action" onClick={onClose}>Close</button>
        <button type="button" className="primary-action" disabled={!selected.length || selected.length > room} onClick={() => onAdd(selected)}>Add selected to question bank</button>
      </div></footer>
    </DialogContent>
  </Dialog>;
}
