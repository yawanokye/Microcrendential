import { questionNeedsAi, type AssessmentQuestionRecord } from "./assessment-policy";
import { linkActivityToLesson, suggestActivityLessonLinks } from "./activity-lesson-links";
import type { CourseAiProposal } from "./course-ai";
import type { CourseMaterialRecord } from "./course-design";
import { interactiveIssues } from "./interactive-activities";
import { learnerActivityInstructions, requestsPracticalEvidence } from "./learner-activity-instructions";
import { ACTIVITY_PASS_MARK, MIN_LESSON_QUESTIONS } from "./learner-progression-policy";
import type { StructuredLearningActivity } from "./structured-learning-activities";
import { reviewedRubric } from "./rubric-text";

export function proposedActivityMarkingIssue(activity: StructuredLearningActivity) {
  if (activity.interactive) return interactiveIssues(activity.interactive, MIN_LESSON_QUESTIONS)[0] ?? "";
  if (activity.lti) return "";
  if (!activity.instructions?.trim()) return "Tell learners what to do and what they must submit.";
  if (activity.gradingMode === "rule") return activity.correctAnswer?.trim() ? "" : "Add an accepted answer or answer rule.";
  return reviewedRubric(activity.rubric) ? "" : "Add or draft a marking rubric with criteria and marks for this activity.";
}

export function proposedQuestionMarkingIssue(question: AssessmentQuestionRecord) {
  if (!question.prompt?.trim()) return "Enter a question prompt.";
  if (questionNeedsAi(question)) return reviewedRubric(question.scheme) ? "" : "Add a marking rubric showing the criteria and marks for this response.";
  if (question.type === "Multiple choice") return question.correctAnswer && question.options?.includes(question.correctAnswer) ? "" : "Select the correct answer from the choices.";
  return "";
}

export function isAiActivityBlock(material: CourseMaterialRecord) {
  return material.kind === "Activity" && /^AI-assisted activity draft\b/i.test(material.source);
}

export function draftWrittenActivity(material: CourseMaterialRecord, rubric = ""): StructuredLearningActivity {
  const instructions = learnerActivityInstructions(material.plainText ?? "");
  return { id: `${material.id}-marking`, kind: "inline", title: material.title,
    instructions: instructions || "Complete the task and submit your response.",
    materialId: material.id, sectionId: material.sectionId, sectionTitle: material.sectionTitle,
    required: true, passMark: ACTIVITY_PASS_MARK, attemptsAllowed: 3, maxMark: 100,
    responseType: requestsPracticalEvidence(instructions) ? "file" : "long_text", gradingMode: "ai_auto", rubric: reviewedRubric(rubric) };
}

/** Make old saved proposals reviewable before they are applied. Do not invent a rubric. */
export function prepareProposalMarking(proposal: CourseAiProposal) {
  const copy = structuredClone(proposal);
  const suggestions = new Map(suggestActivityLessonLinks(copy.draft.materials, copy.draft.activities, copy.draft.design.sections)
    .map(({ activityId, lesson }) => [activityId, lesson]));
  copy.draft.activities = copy.draft.activities.map(activity => {
    const lesson = suggestions.get(activity.id);
    return lesson ? linkActivityToLesson(activity, lesson) : activity;
  });
  const linked = new Set(copy.draft.activities.map(activity => activity.materialId));
  for (const material of copy.draft.materials) {
    if (material.id && isAiActivityBlock(material) && !linked.has(material.id)) copy.draft.activities.push(draftWrittenActivity(material));
  }
  return copy;
}
