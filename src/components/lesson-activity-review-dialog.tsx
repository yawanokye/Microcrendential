"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CourseMaterialRecord, LearningOutcome } from "@/lib/course-design";
import type { LessonActivityReviewItem } from "@/lib/lesson-activity-review";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { ExternalActivityAuthor } from "./external-activity-author";
import { LessonAssessmentEditor } from "./lesson-assessment-editor";

export function LessonActivityReviewDialog({ courseCode, item, availableLessons, suggestedLessonId, outcomes, onApply, onRelink, onRemove, onClose }: {
  courseCode: string;
  item: LessonActivityReviewItem;
  availableLessons: CourseMaterialRecord[];
  suggestedLessonId?: string;
  outcomes: Pick<LearningOutcome, "id" | "statement">[];
  onApply: (activity: StructuredLearningActivity) => void;
  onRelink: (lesson: CourseMaterialRecord) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [targetId, setTargetId] = useState(suggestedLessonId ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const target = availableLessons.find(lesson => lesson.id === targetId);
  return <Dialog open onOpenChange={open => !open && onClose()}>
    <DialogContent className="ai-proposal-dialog lesson-activity-review-dialog">
      <DialogHeader>
        <DialogTitle>{item.editor === "unlinked" ? "Review activity without a lesson" : item.editor === "connected" ? "Edit connected activity" : "Edit lesson assessment"}</DialogTitle>
        <DialogDescription>{item.activity.title || "Untitled activity"}{item.lesson && item.lesson.title !== item.activity.title ? ` · ${item.lesson.title}` : ""}</DialogDescription>
      </DialogHeader>
      {item.editor === "assessment" ? <LessonAssessmentEditor courseCode={courseCode} lesson={item.lesson} outcomes={outcomes} existing={item.activity} onApply={onApply} onCancel={onClose} /> :
        <div className="ai-proposal-body">
          <p>{suggestedLessonId ? "Check the suggested lesson below, or choose a different one." : item.reasons.join(" ")}</p>
          {item.editor === "connected" ? <ExternalActivityAuthor startOpen courseCode={courseCode} lesson={item.lesson} existing={item.activity} onApply={onApply} /> : <>
            <label>Link to a lesson<select value={targetId} onChange={event => setTargetId(event.target.value)}>
              <option value="">Choose a learning block</option>
              {availableLessons.map(lesson => <option value={lesson.id} key={lesson.id}>{lesson.sectionTitle && lesson.sectionTitle !== lesson.title ? `${lesson.sectionTitle}: ` : ""}{lesson.title}</option>)}
            </select></label>
            <p>{availableLessons.length ? "Only learning blocks without another activity are listed. Linking keeps the activity and its answer key or rubric." : "There are no learning blocks without an activity. Add a learning block first, or remove this activity if it is no longer needed."}</p>
            <div className="studio-inline-actions">
              <button type="button" onClick={onClose}>Cancel</button>
              <button type="button" disabled={!target} onClick={() => target && onRelink(target)}>Link activity to lesson</button>
              <button type="button" onClick={() => confirmRemove ? onRemove() : setConfirmRemove(true)}>{confirmRemove ? "Confirm removal from draft" : "Remove activity from draft"}</button>
            </div>
            {confirmRemove && <p role="status">Remove this activity only if you no longer need it. You can undo the change in the course editor.</p>}
          </>}
        </div>}
    </DialogContent>
  </Dialog>;
}
