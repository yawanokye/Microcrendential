import type { CourseMaterialRecord } from "./course-design";
import { interactiveIssues } from "./interactive-activities";
import { ACTIVITY_PASS_MARK, MIN_LESSON_QUESTIONS } from "./learner-progression-policy";
import { externalActivityIssues } from "./lti-types";
import type { StructuredLearningActivity } from "./structured-learning-activities";

export type LessonActivityReviewItem = {
  activity: StructuredLearningActivity;
  lesson?: CourseMaterialRecord;
  editor: "assessment" | "marking" | "connected" | "lab" | "unlinked";
  reasons: string[];
};

export function lessonActivityReviewItems(materials: CourseMaterialRecord[], activities: StructuredLearningActivity[]): LessonActivityReviewItem[] {
  const lessons = new Map(materials.map((lesson, index) => [lesson.id ?? `material-${index + 1}`, lesson]));
  return activities.flatMap(activity => {
    if (activity.kind !== "inline") return [];
    const lesson = lessons.get(activity.materialId ?? "");
    const reasons: string[] = [];
    if (!lesson) reasons.push("The learning block linked to this activity is missing. Link it to a lesson or remove it from the draft.");
    if (!activity.title.trim()) reasons.push("Add an activity title.");
    if (!activity.instructions.trim()) reasons.push("Add instructions telling learners what to do.");
    if (!Number.isFinite(activity.attemptsAllowed) || activity.attemptsAllowed < 1) reasons.push("Allow at least one attempt.");
    if (!activity.required || activity.passMark !== ACTIVITY_PASS_MARK) reasons.push(`Apply the activity with the required ${ACTIVITY_PASS_MARK}% pass mark.`);
    if (activity.lti) reasons.push(...externalActivityIssues(activity.lti));
    else if (activity.interactive) reasons.push(...interactiveIssues(activity.interactive, MIN_LESSON_QUESTIONS));
    else if (activity.gradingMode === "rule") {
      if (!activity.correctAnswer?.trim()) reasons.push("Enter the approved correct answer or answer rule.");
    } else if (!activity.rubric?.trim()) {
      reasons.push("Add a marking rubric with the criteria and marks for the learner’s response.");
    }
    if (!reasons.length) return [];
    const editor = !lesson ? "unlinked" : activity.lab ? "lab" : activity.lti ? "connected" : activity.interactive ? "assessment" : "marking";
    return [{ activity, lesson, editor, reasons }];
  });
}
