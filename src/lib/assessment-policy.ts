import { FINAL_ASSESSMENT_PASS_MARK, REQUIRED_ACTIVITY_POLICY } from "./learner-progression-policy";
import { WHOLE_ASSESSMENT_MIN, WHOLE_ASSESSMENT_MAX, type WholeCourseAssessment, type AssessmentSourceRef } from "./whole-course-assessment";
import { assessmentVideo } from "./assessment-video";
import { reviewedRubric } from "./rubric-text";

export type AssessmentPair = { left: string; right: string; image?: string };
export type AssessmentGradingMode = "rule" | "ai_auto" | "ai_luna" | "ai_terra";
export type AssessmentQuestionRecord = {
  id: string;
  type: string;
  prompt?: string;
  options?: string[];
  correctAnswer?: string;
  points?: number;
  scheme?: string;
  feedbackCorrect?: string;
  feedbackIncorrect?: string;
  learnerAdvice?: string;
  outcomeIds?: string[];
  pairs?: AssessmentPair[];
  pairOptions?: string[];
  videoUrl?: string;
  videoMode?: "whole" | "part" | "pause";
  videoStart?: number;
  videoEnd?: number;
  videoTranscript?: string;
  assessmentSources?: AssessmentSourceRef[];
  whiteboardEnabled?: boolean;
  previewed?: boolean;
  approved?: boolean;
  gradingMode?: AssessmentGradingMode;
  responseEntryMode?: "type" | "paste" | "either";
  essayResponseFormat?: "typed" | "upload";
};
export type AssessmentConfigRecord = {
  passMark?: number;
  progressionPolicy?: typeof REQUIRED_ACTIVITY_POLICY;
  attempts?: string | number;
  questions?: AssessmentQuestionRecord[];
  questionFiles?: unknown[];
  wholeCourse?: WholeCourseAssessment;
  defaultAiModel?: "luna" | "terra" | "auto";
};

export const MAX_ASSESSMENT_BANK_SIZE = 100;
export const MAX_ASSESSMENT_ATTEMPTS = 20;
export const assessmentQuestionLimit = (value: unknown, fallback = MAX_ASSESSMENT_BANK_SIZE) =>
  Math.min(MAX_ASSESSMENT_BANK_SIZE, Math.max(1, Math.floor(Number(value) || fallback)));
export function approvedAssessmentQuestions<T extends Pick<AssessmentQuestionRecord, "approved" | "previewed">>(questions: T[] = [], limit?: number) {
  const approved = questions.filter(question => question.approved === true && question.previewed === true);
  return limit === undefined ? approved : approved.slice(0, assessmentQuestionLimit(limit));
}

export function questionsForAssessment<T extends Pick<AssessmentQuestionRecord, "id" | "approved" | "previewed">>(config: { questions?: T[]; wholeCourse?: WholeCourseAssessment }, limit = MAX_ASSESSMENT_BANK_SIZE): T[] {
  if (!config.wholeCourse) return approvedAssessmentQuestions(config.questions, limit);
  if (!Array.isArray(config.wholeCourse.questionIds)) return [];
  const approved = new Map(approvedAssessmentQuestions(config.questions).map(question => [question.id, question]));
  return [...new Set(config.wholeCourse.questionIds)].slice(0, WHOLE_ASSESSMENT_MAX).flatMap(id => {
    const question = approved.get(id);
    return question ? [question] : [];
  });
}

const AI_TYPES = new Set(["short answer", "essay", "scenario response", "oral defence prompt", "evidence upload prompt", "practical assignment"]);
const normalizedType = (value: string) => value.trim().toLowerCase();
const same = (a: unknown, b: unknown) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

export function questionNeedsAi(question: AssessmentQuestionRecord) {
  const mode = question.gradingMode ?? (AI_TYPES.has(normalizedType(question.type)) ? "ai_auto" : "rule");
  if (normalizedType(question.type) === "essay") return true;
  if (mode === "rule") return false;
  if (AI_TYPES.has(normalizedType(question.type))) return true;
  return normalizedType(question.type) === "video question" && !(question.options?.length && question.correctAnswer);
}

export function gradingModeForQuestion(question: AssessmentQuestionRecord): AssessmentGradingMode {
  if (!questionNeedsAi(question)) return "rule";
  return question.gradingMode && question.gradingMode !== "rule" ? question.gradingMode : "ai_auto";
}

export function allowedAttempts(config: AssessmentConfigRecord) {
  return Math.min(MAX_ASSESSMENT_ATTEMPTS, Math.max(1, Number(String(config.attempts ?? "1").match(/\d+/)?.[0]) || 1));
}

export function assessmentPassMark(config: AssessmentConfigRecord) {
  if (config.progressionPolicy === REQUIRED_ACTIVITY_POLICY) return FINAL_ASSESSMENT_PASS_MARK;
  return Math.min(100, Math.max(1, Number(config.passMark) || 60));
}

export function learnerSafeAssessmentConfig(config: AssessmentConfigRecord, limit = 100) {
  const approved = questionsForAssessment(config, limit);
  return {
    passMark: assessmentPassMark(config),
    progressionPolicy: config.progressionPolicy,
    attempts: String(allowedAttempts(config)),
    questions: approved.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt ?? "",
      options: q.options ?? [],
      points: Math.max(1, Number(q.points) || 1),
      outcomeIds: q.outcomeIds ?? [],
      pairs: (q.pairs ?? []).map((pair) => ({ left: pair.left, image: pair.image })),
      pairOptions: q.pairOptions || [...new Set((q.pairs ?? []).map((pair) => pair.right).filter(Boolean))].sort(),
      videoUrl: q.videoUrl,
      videoMode: q.videoMode,
      videoStart: q.videoStart,
      videoEnd: q.videoEnd,
      videoTranscript: q.videoTranscript,
      whiteboardEnabled: q.whiteboardEnabled,
      markingMode: questionNeedsAi(q) ? "ai" : "rule",
      responseEntryMode: normalizedType(q.type) === "essay" ? "type" : q.responseEntryMode ?? "either",
      essayResponseFormat: q.essayResponseFormat,
    })),
  };
}

export type RuleQuestionFeedback = {
  questionId: string;
  correct: boolean | null;
  earned: number;
  available: number;
  markingMode: "rule" | "ai";
  feedback?: string;
  learnerAdvice?: string;
};

export function gradeRuleQuestions(questions: AssessmentQuestionRecord[], answers: Record<string, unknown>) {
  let earned = 0;
  let ruleAvailable = 0;
  let aiAvailable = 0;
  let total = 0;
  const feedback: RuleQuestionFeedback[] = [];
  const aiQuestions: AssessmentQuestionRecord[] = [];

  for (const q of questions) {
    const points = Math.max(1, Number(q.points) || 1);
    total += points;
    if (questionNeedsAi(q)) {
      aiAvailable += points;
      aiQuestions.push(q);
      feedback.push({ questionId: q.id, correct: null, earned: 0, available: points, markingMode: "ai" });
      continue;
    }
    ruleAvailable += points;
    let correct = false;
    const answer = answers[q.id];
    if (["matching", "drag and drop", "picture matching"].includes(normalizedType(q.type))) {
      const expected = Object.fromEntries((q.pairs ?? []).map((pair) => [pair.left, pair.right]));
      const actual = answer && typeof answer === "object" ? answer as Record<string, unknown> : {};
      correct = Object.keys(expected).length > 0 && Object.entries(expected).every(([left, right]) => same(actual[left], right));
    } else {
      correct = same(answer, q.correctAnswer);
    }
    if (correct) earned += points;
    feedback.push({
      questionId: q.id,
      correct,
      earned: correct ? points : 0,
      available: points,
      markingMode: "rule",
      feedback: correct ? (q.feedbackCorrect?.trim() || "Correct. The response matches the approved answer rule.") : (q.feedbackIncorrect?.trim() || "Not yet correct. Review the related learning content and try again if another attempt is permitted."),
      learnerAdvice: !correct ? (q.learnerAdvice?.trim() || "Use the course explanation and the feedback above to correct the response.") : undefined,
    });
  }

  return {
    earned,
    total,
    ruleAvailable,
    aiAvailable,
    aiQuestions,
    feedback,
    ruleScore: ruleAvailable ? Math.floor((earned / ruleAvailable) * 10000) / 100 : null,
  };
}

// Backwards-compatible name used by older tests and routes.
export const gradeAutomaticQuestions = gradeRuleQuestions;

export function validateAssessmentForPublication(config: AssessmentConfigRecord, limit = 100) {
  const whole = config.wholeCourse;
  const idsInFinal = Array.isArray(whole?.questionIds) ? whole.questionIds : [];
  const allQuestions = (config.questions ?? []).filter(question => !whole || idsInFinal.includes(question.id));
  const questions = questionsForAssessment(config, limit);
  const issues: string[] = [];
  if (whole) {
    if (idsInFinal.length < WHOLE_ASSESSMENT_MIN || idsInFinal.length > WHOLE_ASSESSMENT_MAX || new Set(idsInFinal).size !== idsInFinal.length) issues.push("Set a whole-course assessment of 10 to 30 distinct questions.");
    if (questions.length !== idsInFinal.length) issues.push(`Preview and approve all ${idsInFinal.length} questions in the whole-course assessment before submission.`);
    const coveredSections = new Set(questions.flatMap(question => (question.assessmentSources ?? []).map(source => source.sectionId)));
    const coveredOutcomes = new Set(questions.flatMap(question => question.outcomeIds ?? []));
    const formats = new Set(questions.map(question => question.type));
    if ((whole.sectionIds ?? []).some(id => !coveredSections.has(id)) || (whole.outcomeIds ?? []).some(id => !coveredOutcomes.has(id))) issues.push("The final set must cover the reviewed sections and learning outcomes.");
    if ((whole.formats ?? []).some(format => !formats.has(format))) issues.push("Keep the required mix of question formats in the final set.");
    if (questions.some(question => question.type === "Essay" && question.essayResponseFormat !== "upload" && question.responseEntryMode !== "type")) issues.push("Set final-assessment essays to typed response only.");
    if (questions.some(question => question.type === "Video question" && (!assessmentVideo(question.videoUrl) || question.videoMode !== "pause" || !Number.isFinite(question.videoStart) || !Number.isFinite(question.videoEnd) || Number(question.videoEnd) <= Number(question.videoStart) || !question.videoTranscript?.trim()))) issues.push("Each final video question needs a valid reviewed clip and transcript.");
  }
  if (!questions.length) issues.push("Preview and approve at least one question for the learner assessment.");
  const ids = new Set<string>();
  allQuestions.forEach((q, index) => {
    if (q.approved !== true) return;
    const label = `Question ${index + 1}`;
    if (q.previewed !== true) { issues.push(`${label} must be previewed before it can be included.`); return; }
    if (!q.id || !q.prompt?.trim()) issues.push(`${label} needs an ID and prompt.`);
    if (ids.has(q.id)) issues.push(`${label} shares an ID with another approved question.`);
    ids.add(q.id);
    if (!q.outcomeIds?.length) issues.push(`${label} must map to a learning outcome.`);
    const type = normalizedType(q.type);
    if (type === "multiple choice" || type === "true / false" || type === "video question" && q.options?.length) {
      const options = type === "true / false" && !q.options?.length ? ["True", "False"] : q.options ?? [];
      if (options.length < 2 || options.some(option => !option.trim()) || new Set(options.map(option => option.trim().toLowerCase())).size !== options.length) issues.push(`${label} needs at least two distinct, non-empty answer options.`);
      if (!options.includes(q.correctAnswer ?? "")) issues.push(`${label} must have a correct answer that matches one of its options.`);
    }
    if (questionNeedsAi(q)) {
      if (!reviewedRubric(q.scheme)) issues.push(`${label} needs a reviewed marking rubric for the written response.`);
    } else if (["matching", "drag and drop", "picture matching"].includes(normalizedType(q.type))) {
      if (!q.pairs?.length || q.pairs.some((p) => !p.left.trim() || !p.right.trim())) issues.push(`${label} needs complete matching pairs.`);
    } else if (!q.correctAnswer?.trim()) issues.push(`${label} needs a correct answer.`);
  });
  return { valid: questions.length > 0 && issues.length === 0, issues };
}
