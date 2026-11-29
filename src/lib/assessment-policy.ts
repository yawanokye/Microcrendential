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
  whiteboardEnabled?: boolean;
  previewed?: boolean;
  approved?: boolean;
  gradingMode?: AssessmentGradingMode;
  responseEntryMode?: "type" | "paste" | "either";
};
export type AssessmentConfigRecord = {
  passMark?: number;
  attempts?: string | number;
  questions?: AssessmentQuestionRecord[];
  questionFiles?: unknown[];
  defaultAiModel?: "luna" | "terra" | "auto";
};

const AI_TYPES = new Set(["short answer", "essay", "scenario response", "oral defence prompt", "evidence upload prompt", "practical assignment"]);
const normalizedType = (value: string) => value.trim().toLowerCase();
const same = (a: unknown, b: unknown) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

export function questionNeedsAi(question: AssessmentQuestionRecord) {
  const mode = question.gradingMode ?? (AI_TYPES.has(normalizedType(question.type)) ? "ai_auto" : "rule");
  if (mode === "rule") return false;
  if (AI_TYPES.has(normalizedType(question.type))) return true;
  return normalizedType(question.type) === "video question" && !(question.options?.length && question.correctAnswer);
}

export function gradingModeForQuestion(question: AssessmentQuestionRecord): AssessmentGradingMode {
  if (!questionNeedsAi(question)) return "rule";
  return question.gradingMode && question.gradingMode !== "rule" ? question.gradingMode : "ai_auto";
}

export function allowedAttempts(config: AssessmentConfigRecord) {
  return Math.min(20, Math.max(1, Number(String(config.attempts ?? "1").match(/\d+/)?.[0]) || 1));
}

export function assessmentPassMark(config: AssessmentConfigRecord) {
  return Math.min(100, Math.max(1, Number(config.passMark) || 60));
}

export function learnerSafeAssessmentConfig(config: AssessmentConfigRecord, limit = 100) {
  const approved = (config.questions ?? []).filter((q) => q.approved === true && q.previewed === true).slice(0, limit);
  return {
    passMark: assessmentPassMark(config),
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
      whiteboardEnabled: q.whiteboardEnabled,
      markingMode: questionNeedsAi(q) ? "ai" : "rule",
      responseEntryMode: q.responseEntryMode ?? "either",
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
  const allQuestions = (config.questions ?? []).slice(0, limit);
  const questions = allQuestions.filter((q) => q.approved === true && q.previewed === true);
  const issues: string[] = [];
  if (allQuestions.length > 0 && questions.length === 0) issues.push("Preview and approve at least one question for the learner assessment.");
  allQuestions.forEach((q, index) => {
    const label = `Question ${index + 1}`;
    if (!q.previewed) issues.push(`${label} must be previewed before it can be approved.`);
    if (!q.approved) issues.push(`${label} must be approved before it can enter the learner assessment.`);
  });
  questions.forEach((q, index) => {
    const label = `Question ${index + 1}`;
    if (!q.id || !q.prompt?.trim()) issues.push(`${label} needs an ID and prompt.`);
    if (!q.outcomeIds?.length) issues.push(`${label} must map to a learning outcome.`);
    if (["multiple choice", "video question"].includes(normalizedType(q.type)) && q.options?.length && !q.options.includes(q.correctAnswer ?? "")) issues.push(`${label} must have a correct answer that matches one of its options.`);
    if (questionNeedsAi(q)) {
      if (!q.scheme?.trim() || q.scheme.trim().length < 20) issues.push(`${label} requires a marking rubric for AI grading.`);
    } else if (["matching", "drag and drop", "picture matching"].includes(normalizedType(q.type))) {
      if (!q.pairs?.length || q.pairs.some((p) => !p.left.trim() || !p.right.trim())) issues.push(`${label} needs complete matching pairs.`);
    } else if (!q.correctAnswer?.trim()) issues.push(`${label} needs a correct answer.`);
  });
  return { valid: questions.length > 0 && issues.length === 0, issues };
}
