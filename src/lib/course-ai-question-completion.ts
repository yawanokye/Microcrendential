import type { CourseAiProposal, GenerateInput } from "./course-ai";
import { planLessonQuestions } from "./lesson-question-ai";

/** Keep usable questions and source mappings when a provider leaves part of the draft incomplete. */
export async function completeCourseAiQuestions(input: GenerateInput, proposal: CourseAiProposal, reserve: () => boolean, generate: (input: GenerateInput) => Promise<CourseAiProposal>) {
  if (input.verification || input.stage === "outline") return proposal;
  const followUp = async (task: GenerateInput) => {
    if (!reserve()) return;
    try {
      const result = await generate({ ...task, provider: proposal.provider });
      if (result.usage) proposal.usage = {
        inputTokens: (proposal.usage?.inputTokens || 0) + result.usage.inputTokens,
        outputTokens: (proposal.usage?.outputTokens || 0) + result.usage.outputTokens,
      };
      return result;
    } catch { return; }
  };

  const final = proposal.wholeAssessment, blueprint = input.wholeAssessment;
  if (input.mode === "whole_assessment" && final?.slotNumbers && blueprint) {
    const questions = proposal.draft.assessmentConfig.questions;
    const drafted = new Map(final.slotNumbers.map((number, index) => [number, questions[index]]));
    const missing = blueprint.slots.filter(slot => !drafted.has(slot.number));
    if (missing.length) {
      const evidence = new Set(missing.flatMap(slot => slot.evidenceIds));
      const addition = await followUp({ ...input, wholeAssessment: { ...blueprint, slots: missing, evidence: blueprint.evidence.filter(item => evidence.has(item.id)) },
        previousWholePrompts: questions.map(question => String(question.prompt)) });
      addition?.wholeAssessment?.slotNumbers?.forEach((number, index) => {
        if (!drafted.has(number)) drafted.set(number, addition.draft.assessmentConfig.questions[index]);
      });
      final.slotNumbers = blueprint.slots.flatMap(slot => drafted.has(slot.number) ? [slot.number] : []);
      proposal.draft.assessmentConfig.questions = final.slotNumbers.map(number => drafted.get(number)!);
      final.selection.questionIds = proposal.draft.assessmentConfig.questions.map(question => String(question.id));
      proposal.warnings = proposal.warnings.filter(message => !/^Only \d+ of \d+ distinct questions/.test(message));
      if (addition) proposal.warnings.push(...addition.warnings.filter(message => !/^Only \d+ of \d+ distinct questions/.test(message)));
      if (final.slotNumbers.length !== final.count) proposal.warnings.push(`AI drafted ${final.slotNumbers.length} of ${final.count} questions. Retry with AI before applying the final set.`);
    }
    return proposal;
  }

  const assessment = input.assessmentRequest;
  if (input.mode === "assessment" && assessment && !assessment.rubricFor) {
    const questions = proposal.draft.assessmentConfig.questions;
    if (questions.length < assessment.count) {
      const addition = await followUp({ ...input, assessmentRequest: { ...assessment, count: assessment.count - questions.length,
        previousPrompts: [...assessment.previousPrompts, ...questions.map(question => String(question.prompt))] } });
      if (addition) questions.push(...addition.draft.assessmentConfig.questions);
      if (questions.length === assessment.count) proposal.warnings = proposal.warnings.filter(message => message !== "Some suggestions were duplicates or did not match the requested format.");
      proposal.draft.questionLimit = questions.length;
    }
    return proposal;
  }

  const developsLessons = ["idea", "manual", "media", "improve"].includes(input.mode) || input.mode === "lesson" && ["Create guided practice", "Convert to interactive activity"].includes(input.action || "");
  if (!developsLessons) return proposal;
  // Course development normally processes each section separately. Bound extra calls for legacy requests that draft many sections at once.
  let repairs = 0;
  for (const activity of proposal.draft.activities) {
    const lesson = proposal.draft.materials.find(material => material.id === activity.materialId);
    if (!activity.interactive || !lesson || repairs >= 3) continue;
    const request = planLessonQuestions(activity.interactive, "complete");
    if (!request) continue;
    repairs++;
    const result = await followUp({ mode: "lesson_assessment", provider: proposal.provider, sectionCount: 1, lessonQuestionRequest: request,
      preferredTitle: lesson.title, targetMaterialId: lesson.id, targetCourseCode: input.targetCourseCode,
      sourceText: [lesson.title, lesson.plainText, ...proposal.draft.design.outcomes.filter(outcome => lesson.outcomeIds?.includes(outcome.id)).map(outcome => outcome.statement), input.sourceText.slice(0, 3000)].join("\n") });
    if (result?.lessonQuestions) {
      activity.interactive = result.lessonQuestions.assessment;
      proposal.warnings = proposal.warnings.filter(message => !message.startsWith(`${lesson.sectionTitle}: interactive practice needs attention:`));
    }
  }
  return proposal;
}
