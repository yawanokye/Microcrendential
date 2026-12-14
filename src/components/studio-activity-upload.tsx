"use client";

import { useState } from "react";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";
import { uploadTaskInstructions } from "@/lib/learner-activity-instructions";
import { reviewedRubric } from "@/lib/rubric-text";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { StudioEssayRubric } from "./studio-essay-rubric";

export type ActivityUploadDraft = {
  title: string;
  instructions: string;
  rubric: string;
  gradingMode: "facilitator" | "ai_auto";
  gradingTiming: "delayed" | "instant";
  accessibilityChecked: boolean;
};

export function StudioActivityUpload({ quiz, lesson, courseCode, outcomes, onAdd, onCancel }: {
  quiz: StructuredLearningActivity;
  lesson: CourseMaterialRecord;
  courseCode: string;
  outcomes: LearningOutcome[];
  onAdd: (draft: ActivityUploadDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<ActivityUploadDraft>(() => ({
    title: `Upload work: ${quiz.title}`.slice(0, 240),
    instructions: uploadTaskInstructions(quiz.instructions),
    rubric: "", gradingMode: "facilitator", gradingTiming: "delayed", accessibilityChecked: false,
  }));
  const update = (change: Partial<ActivityUploadDraft>) => setDraft(current => ({ ...current, ...change }));
  return <section className="studio-review-upload" aria-label="Prepare an upload task">
    <h5>Prepare an upload task</h5>
    <p>This adds a required file submission beside the quiz. The quiz keeps its questions and marks. Tell learners exactly what to put in the file.</p>
    <label>Upload task title<input value={draft.title} maxLength={240} onChange={event => update({ title: event.target.value })}/></label>
    <label>Learner instructions<textarea value={draft.instructions} maxLength={12000} onChange={event => update({ instructions: event.target.value })}/></label>
    <p>Learners will see an <b>Upload your work</b> field for one file, up to 15 MB.</p>
    <label>Who marks the file?<select value={draft.gradingMode} onChange={event => update({ gradingMode: event.target.value as ActivityUploadDraft["gradingMode"] })}>
      <option value="facilitator">Facilitator</option><option value="ai_auto">Automated marking</option>
    </select></label>
    {draft.gradingMode === "ai_auto" && <label>When is feedback shown?<select value={draft.gradingTiming} onChange={event => update({ gradingTiming: event.target.value as ActivityUploadDraft["gradingTiming"] })}>
      <option value="delayed">When automated marking is ready</option><option value="instant">Immediately when available</option>
    </select></label>}
    <label>Marking rubric for this upload<textarea value={draft.rubric} maxLength={3000} onChange={event => update({ rubric: event.target.value })} placeholder="Describe the criteria and allocate 100 marks in total."/></label>
    <StudioEssayRubric activity courseCode={courseCode} title={draft.title} prompt={draft.instructions} points={100}
      outcomes={outcomes.filter(outcome => lesson.outcomeIds?.includes(outcome.id))} lesson={lesson.plainText} onApply={rubric => update({ rubric })}/>
    <label><input type="checkbox" checked={draft.accessibilityChecked} onChange={event => update({ accessibilityChecked: event.target.checked })}/> I checked that the instructions are clear and learners can use the required file format.</label>
    <div className="studio-inline-actions">
      <button type="button" onClick={onCancel}>Cancel upload task</button>
      <button type="button" disabled={!draft.title.trim() || !draft.instructions.trim() || !reviewedRubric(draft.rubric)} onClick={() => onAdd(draft)}>Add required upload to draft</button>
    </div>
  </section>;
}
