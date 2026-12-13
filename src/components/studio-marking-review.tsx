"use client";

import { useEffect, useRef, useState } from "react";
import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { publicCourseAiError } from "@/lib/course-ai-display";
import type { LearningOutcome } from "@/lib/course-design";
import { interactiveIssues, type InteractiveActivity } from "@/lib/interactive-activities";
import type { LessonActivityReviewItem } from "@/lib/lesson-activity-review";
import { lessonQuestionContext, planLessonQuestions } from "@/lib/lesson-question-ai";
import { MIN_LESSON_QUESTIONS } from "@/lib/learner-progression-policy";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { ActivityMarkingGuide, QuestionMarkingGuide } from "./staff-marking-guide";

type Draft = { interactive: InteractiveActivity; source: string };
type Job = { status: string; error?: string; proposal?: { targetMaterialId?: string; lessonQuestions?: { assessment: InteractiveActivity } } };

function reviewStatus(item: LessonActivityReviewItem | undefined) {
  if (!item) return "Ready to review";
  if (!item.lesson) return "Choose a lesson";
  const quiz = item.activity.interactive;
  if (quiz && quiz.items.length < MIN_LESSON_QUESTIONS) {
    const missing = MIN_LESSON_QUESTIONS - quiz.items.length;
    return `${missing} ${missing === 1 ? "item" : "items"} missing`;
  }
  return quiz ? "Check questions and answers" : "Check marking settings";
}

function waitForPoll(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const timer = setTimeout(() => { signal.removeEventListener("abort", stop); resolve(); }, 2200);
    function stop() { clearTimeout(timer); resolve(); }
    signal.addEventListener("abort", stop, { once: true });
  });
}

export function StudioMarkingReview<Q extends AssessmentQuestionRecord>({ courseCode, outcomes, activities, activityIssues, questions, onActivity, onQuestion, onUseDrafts }: {
  courseCode: string;
  outcomes: LearningOutcome[];
  activities: StructuredLearningActivity[];
  activityIssues: LessonActivityReviewItem[];
  questions: Q[];
  onActivity?: (activity: StructuredLearningActivity) => void;
  onQuestion?: (question: Q) => void;
  onUseDrafts?: (activities: StructuredLearningActivity[]) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [failures, setFailures] = useState<Record<string, string>>({});
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const forScope = (item: LessonActivityReviewItem) => JSON.stringify([item.activity.interactive, item.lesson?.id, item.lesson && lessonQuestionContext(item.lesson, outcomes)]);
  const byActivity = new Map(activityIssues.map(item => [item.activity.id, item]));
  const validDraft = (item?: LessonActivityReviewItem) => item && drafts[item.activity.id]?.source === forScope(item) ? drafts[item.activity.id] : undefined;
  const pending = activityIssues.filter(item => item.editor === "assessment" && item.lesson?.id && item.activity.interactive && planLessonQuestions(item.activity.interactive, "complete") && !validDraft(item));
  const ready = activityIssues.flatMap(item => {
    const draft = validDraft(item);
    return draft ? [{ ...item.activity, interactive: draft.interactive }] : [];
  });
  const sorted = [...activities].sort((a, b) => Number(byActivity.has(b.id)) - Number(byActivity.has(a.id)));

  async function draftMissing() {
    if (!pending.length || progress) return;
    const request = new AbortController();
    controller.current = request;
    const { signal } = request;
    setProgress({ done: 0, total: pending.length });
    setFailures({});
    try {
      for (const [index, item] of pending.entries()) {
        if (signal.aborted) return;
        const { lesson, activity } = item;
        if (!lesson) continue;
        try {
          const res = await fetch("/api/course-ai/lesson-questions", { method: "POST", headers: { "content-type": "application/json" }, signal,
            body: JSON.stringify({ courseCode, lessonId: lesson.id, lessonTitle: lesson.title, context: lessonQuestionContext(lesson, outcomes), activity: activity.interactive, action: "complete" }) });
          const data = await res.json() as { job?: { id: string }; error?: string };
          if (!res.ok || !data.job?.id) throw new Error(data.error || "Could not start drafting.");
          let job: Job | undefined;
          for (let attempt = 0; attempt < 120 && !signal.aborted; attempt++) {
            const status = await fetch(`/api/course-ai/jobs?id=${encodeURIComponent(data.job.id)}`, { cache: "no-store", signal });
            if (!status.ok) throw new Error("Could not check the saved question draft.");
            job = (await status.json() as { jobs?: Job[] }).jobs?.[0];
            if (job?.status === "completed" || job?.status === "failed") break;
            await waitForPoll(signal);
          }
          if (signal.aborted) return;
          const interactive = job?.proposal?.targetMaterialId === lesson.id ? job?.proposal?.lessonQuestions?.assessment : undefined;
          if (job?.status !== "completed" || !interactive || interactiveIssues(interactive, MIN_LESSON_QUESTIONS).length) throw new Error(job?.error || "AI did not return a complete draft. Try again.");
          const source = forScope(item);
          setDrafts(items => ({ ...items, [activity.id]: { interactive, source } }));
        } catch (cause) {
          if (signal.aborted) return;
          setFailures(items => ({ ...items, [activity.id]: publicCourseAiError(cause instanceof Error ? cause.message : null) }));
        }
        setProgress({ done: index + 1, total: pending.length });
      }
    } finally {
      if (!signal.aborted) setProgress(undefined);
    }
  }

  return <section id="studio-marking-review" className="course-development-review studio-marking-review" aria-label="Marking guides for course review">
    <div><h3>Marking guides for course review</h3><p>Review every lesson activity and assessment question here. Open an item to see the questions, answers or rubric.</p></div>
    {activityIssues.length > 0 && <aside className="ai-review-guide">
      <b>{activityIssues.length} {activityIssues.length === 1 ? "activity needs" : "activities need"} attention</b>
      <p>Let AI draft the missing questions. If an activity has no lesson, choose its lesson first.</p>
      {onUseDrafts && <div className="studio-inline-actions">
        {pending.length > 0 && <button type="button" disabled={Boolean(progress)} onClick={() => void draftMissing()}>Draft missing quiz questions with AI</button>}
        {ready.length > 0 && <button type="button" disabled={Boolean(progress)} onClick={() => onUseDrafts(ready)}>Use drafted questions for {ready.length} {ready.length === 1 ? "activity" : "activities"}</button>}
      </div>}
      {progress && <p role="status">Drafting questions: {progress.done} of {progress.total} activities checked.</p>}
      {ready.length > 0 && <p role="status">Open the activities marked “AI questions ready” to review the suggestions before using them.</p>}
    </aside>}
    <section><h4>Learning activities ({activities.length})</h4>
      {!activities.length && <p>No graded activities are in this draft.</p>}
      {sorted.map(activity => {
        const issue = byActivity.get(activity.id);
        const draft = validDraft(issue);
        const assessed = draft ? { ...activity, interactive: draft.interactive } : activity;
        return <details key={activity.id}><summary>{activity.title} <span className="review-assessment-status">{draft ? "AI questions ready" : reviewStatus(issue)}</span></summary>
          {issue?.lesson && <p>Lesson: {issue.lesson.title}</p>}
          {issue && !issue.lesson && <p>This activity has no linked lesson. Choose where it belongs or remove it from this draft.</p>}
          {issue && issue.lesson && !draft && <p>{issue.reasons[0]}</p>}
          {failures[activity.id] && <p role="alert">{failures[activity.id]}</p>}
          <p>{activity.instructions}</p><ActivityMarkingGuide activity={assessed}/>
          {onActivity && <button type="button" onClick={()=>onActivity(assessed)}>{!issue?.lesson && issue ? "Choose lesson" : assessed.interactive ? "Edit lesson assessment" : "Review marking settings"}</button>}
        </details>;
      })}
    </section>
    <section><h4>Assessment questions ({questions.length})</h4>
      {!questions.length && <p>No assessment questions are in this draft.</p>}
      {questions.map((question,index) => <details key={question.id}><summary>{index+1}. {question.type} · {question.prompt} · {question.approved&&question.previewed ? "Approved" : "Draft"}</summary>
        <QuestionMarkingGuide question={question}/>
        {question.correctAnswer && <p><b>Model answer or answer key:</b> {question.correctAnswer}</p>}
        {onQuestion && <button type="button" onClick={()=>onQuestion(question)}>Preview or edit this question</button>}
      </details>)}
    </section>
  </section>;
}
