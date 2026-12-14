"use client";

import { useEffect, useRef, useState } from "react";
import type { ActivityLessonSuggestion } from "@/lib/activity-lesson-links";
import type { AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { publicCourseAiError } from "@/lib/course-ai-display";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";
import { interactiveIssues, type InteractiveActivity } from "@/lib/interactive-activities";
import type { LessonActivityReviewItem } from "@/lib/lesson-activity-review";
import { requestsPracticalEvidence } from "@/lib/learner-activity-instructions";
import { lessonQuestionContext, planLessonQuestions } from "@/lib/lesson-question-ai";
import { MIN_LESSON_QUESTIONS } from "@/lib/learner-progression-policy";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { ActivityMarkingGuide, QuestionMarkingGuide } from "./staff-marking-guide";
import { StudioActivityUpload, type ActivityUploadDraft } from "./studio-activity-upload";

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

export function StudioMarkingReview<Q extends AssessmentQuestionRecord>({ courseCode, outcomes, activities, materials, activityIssues, lessonSuggestions, questions, onActivity, onQuestion, onUseDrafts, onUseLessonLinks, onAddUpload }: {
  courseCode: string;
  outcomes: LearningOutcome[];
  activities: StructuredLearningActivity[];
  materials: CourseMaterialRecord[];
  activityIssues: LessonActivityReviewItem[];
  lessonSuggestions: ActivityLessonSuggestion[];
  questions: Q[];
  onActivity?: (activity: StructuredLearningActivity) => void;
  onQuestion?: (question: Q) => void;
  onUseDrafts?: (activities: StructuredLearningActivity[]) => void;
  onUseLessonLinks?: (suggestions: ActivityLessonSuggestion[]) => void;
  onAddUpload?: (quiz: StructuredLearningActivity, draft: ActivityUploadDraft) => boolean;
}) {
  const [uploadFor, setUploadFor] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [failures, setFailures] = useState<Record<string, string>>({});
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const forScope = (item: LessonActivityReviewItem) => JSON.stringify([item.activity.interactive, item.lesson?.id, item.lesson && lessonQuestionContext(item.lesson, outcomes)]);
  const byActivity = new Map(activityIssues.map(item => [item.activity.id, item]));
  const byLesson = new Map(materials.map(material => [material.id, material]));
  const suggestedLessons = new Map(lessonSuggestions.map(item => [item.activityId, item]));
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
      {lessonSuggestions.length > 0 && <p>{lessonSuggestions.length === 1 ? "One lesson link is" : `${lessonSuggestions.length} lesson links are`} suggested below. Check the lesson names, then use the suggested links or change them here.</p>}
      {activityIssues.some(item => !item.lesson && !suggestedLessons.has(item.activity.id)) && <p>Choose a lesson only for activities without a clear match.</p>}
      {onUseLessonLinks && lessonSuggestions.length > 0 && <div className="studio-inline-actions"><button type="button" onClick={() => onUseLessonLinks(lessonSuggestions)}>Use suggested lesson links</button></div>}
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
        const lesson = activity.materialId ? byLesson.get(activity.materialId) : undefined;
        const suggested = suggestedLessons.get(activity.id);
        const draft = validDraft(issue);
        const assessed = draft ? { ...activity, interactive: draft.interactive } : activity;
        const upload = activities.find(item => item.uploadForActivityId === activity.id && item.responseType === "file" && item.materialId && byLesson.has(item.materialId));
        const needsUpload = Boolean(lesson && activity.interactive && !upload && requestsPracticalEvidence(activity.instructions));
        return <details key={activity.id}><summary>{activity.title} <span className="review-assessment-status">{suggested ? `Suggested lesson: ${suggested.lesson.title}` : draft ? "AI questions ready" : reviewStatus(issue)}</span></summary>
          {lesson && <p>Lesson: {lesson.title}</p>}
          {suggested ? <p>{suggested.reason} Using this link keeps the existing questions or rubric.</p>
            : issue && !issue.lesson && <p>Studio couldn’t find a clear lesson match. Choose where this activity belongs.</p>}
          {issue && issue.lesson && !draft && <p>{issue.reasons[0]}</p>}
          {failures[activity.id] && <p role="alert">{failures[activity.id]}</p>}
          {needsUpload && <p>This quiz mentions practical evidence but has no file submission. Add an upload task if learners must hand in this work.</p>}
          {upload && <p>Practical evidence is submitted under <b>{upload.title}</b>.</p>}
          <p>{activity.instructions}</p><ActivityMarkingGuide activity={assessed}/>
          <div className="studio-inline-actions">
            {suggested && onUseLessonLinks && <button type="button" onClick={() => onUseLessonLinks([suggested])}>Use this lesson</button>}
            {onActivity && <button type="button" onClick={()=>onActivity(assessed)}>{!issue?.lesson && issue ? suggested ? "Change lesson" : "Choose lesson" : assessed.interactive ? "Edit lesson assessment" : "Review marking settings"}</button>}
            {needsUpload && onAddUpload && uploadFor !== activity.id && <button type="button" onClick={() => setUploadFor(activity.id)}>Prepare upload task</button>}
          </div>
          {needsUpload && lesson && onAddUpload && uploadFor === activity.id && <StudioActivityUpload key={activity.id} quiz={activity}
            lesson={lesson} courseCode={courseCode} outcomes={outcomes} onCancel={() => setUploadFor("")} onAdd={draft => {
              if (onAddUpload(activity, draft)) setUploadFor("");
            }}/>}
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
