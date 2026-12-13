"use client";

import { useEffect, useState } from "react";
import { publicCourseAiError } from "@/lib/course-ai-display";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";
import type { InteractiveActivity } from "@/lib/interactive-activities";
import { lessonQuestionContext, planLessonQuestions, type LessonQuestionAction } from "@/lib/lesson-question-ai";

type Result = { assessment: InteractiveActivity; added: number; replacing: number };
type Pending = { id: string; version: string };
type Job = { status: string; error?: string; proposal?: { targetMaterialId?: string; lessonQuestions?: Result } };

function versionOf(assessment: InteractiveActivity, context: string) {
  // A local comparison catches changes to the editor while a proposal is being drafted.
  const data = JSON.stringify([assessment, context]);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return `${data.length}:${hash >>> 0}`;
}

export function AiLessonQuestionDraft({ courseCode, lesson, outcomes, assessment, onLoad }: {
  courseCode?: string; lesson: CourseMaterialRecord; outcomes?: Pick<LearningOutcome, "id" | "statement">[];
  assessment: InteractiveActivity; onLoad: (assessment: InteractiveActivity) => void;
}) {
  const key = `ucc-lesson-questions:${courseCode || "new"}:${lesson.id}`;
  const context = lessonQuestionContext(lesson, outcomes);
  const version = versionOf(assessment, context);
  const complete = planLessonQuestions(assessment, "complete"), add = planLessonQuestions(assessment, "add");
  const [pending, setPending] = useState<Pending>();
  const [job, setJob] = useState<Job>();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const result = job?.status === "completed" && job.proposal?.targetMaterialId === lesson.id ? job.proposal?.lessonQuestions : undefined;
  const waiting = starting || Boolean(pending && !error && (!job || job.status === "queued" || job.status === "running"));
  const current = pending?.version === version;
  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(key) || "null") as Pending | null;
      if (stored?.id && stored.version) setPending(stored);
    } catch { /* A saved proposal can still be created if browser storage is unavailable. */ }
  }, [key]);
  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll(id: string) {
      try {
        const response = await fetch(`/api/course-ai/jobs?id=${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json() as { jobs?: Job[] };
        if (controller.signal.aborted) return;
        const row = data.jobs?.[0];
        if (!response.ok || !row) throw new Error("The saved question request could not be opened. You can draft a new set.");
        setJob(row);
        if (row.status === "queued" || row.status === "running") timer = setTimeout(() => void poll(id), 2000);
      } catch (cause) {
        if (!controller.signal.aborted) setError(publicCourseAiError(cause instanceof Error ? cause.message : null));
      }
    }
    void poll(pending.id);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [pending]);

  const draft = async (action: LessonQuestionAction) => {
    if (waiting) return;
    setStarting(true); setError(""); setLoaded(false); setJob(undefined); setPending(undefined);
    try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
    try {
      const response = await fetch("/api/course-ai/lesson-questions", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseCode, lessonId: lesson.id, lessonTitle: lesson.title, context, activity: assessment, action }) });
      const data = await response.json() as { job?: { id: string }; error?: string };
      if (!response.ok || !data.job?.id) throw new Error(data.error || "The question request could not start.");
      const next = { id: data.job.id, version };
      setPending(next);
      try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Storage is optional. */ }
    } catch (cause) { setError(publicCourseAiError(cause instanceof Error ? cause.message : null)); }
    finally { setStarting(false); }
  };

  const readyCount = complete?.count;
  return <section className="ai-review-guide lesson-question-draft" aria-label="Draft lesson questions with AI">
    <b>Draft lesson questions with AI</b>
    <p>Use this lesson to draft questions, answers and feedback. Review or edit the results before applying the assessment.</p>
    <div className="studio-inline-actions">
      {readyCount && <button type="button" disabled={waiting} onClick={() => void draft("complete")}>{complete?.retained.length ? "Draft missing questions with AI" : "Draft the full assessment with AI"}</button>}
      <button type="button" disabled={!add || waiting} onClick={() => void draft("add")}>Draft one more question with AI</button>
    </div>
    {waiting && <p role="status">Drafting questions. The assessment stays as it is while the AI works.</p>}
    {error && <p role="alert">{error}</p>}
    {job?.status === "failed" && <p role="alert">{publicCourseAiError(job.error)}</p>}
    {result && <><p role="status">{current ? `${result.added} AI ${result.added === 1 ? "item is" : "items are"} ready for review.${result.replacing ? ` The proposal replaces ${result.replacing} incomplete or repeated ${result.replacing === 1 ? "item" : "items"}.` : ""}` : "The lesson or assessment changed while drafting. Request fresh questions to keep your edits."}</p>
      <button type="button" disabled={!current} onClick={() => { onLoad(result.assessment); setJob(undefined); setPending(undefined); setLoaded(true); try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ } }}>Load AI questions for review</button></>}
    {loaded && <p role="status">Draft questions are in the editor below. Check their answers and feedback before applying.</p>}
  </section>;
}
