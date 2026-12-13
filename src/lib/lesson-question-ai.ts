import { assessmentPromptKey } from "./assessment-question-ai";
import type { CourseMaterialRecord, LearningOutcome } from "./course-design";
import { interactiveIssues, normalizeInteractive, type InteractiveActivity, type InteractiveItem, type InteractiveKind } from "./interactive-activities";
import { MIN_LESSON_QUESTIONS } from "./learner-progression-policy";

export type LessonQuestionAction = "complete" | "add";
export type LessonQuestionRequest = { kind: InteractiveKind; count: number; retained: InteractiveItem[]; replacing: number; minimum: number };
export const MAX_LESSON_ITEMS = 16;

export function lessonQuestionContext(lesson: CourseMaterialRecord, outcomes: Pick<LearningOutcome, "id" | "statement">[] = []) {
  return [lesson.title, ...outcomes.filter(outcome => lesson.outcomeIds?.includes(outcome.id)).map(outcome => outcome.statement),
    (lesson.plainText || lesson.readableHtml?.replace(/<[^>]*>/g, " ") || "").slice(0, 8000),
    (lesson.transcriptPublished ? lesson.transcript || "" : "").slice(0, 4200)].filter(Boolean).join("\n\n");
}

export function planLessonQuestions(current: unknown, action: LessonQuestionAction): LessonQuestionRequest | null {
  const assessment = normalizeInteractive(current);
  if (!assessment) return null;
  const { kind, items, order } = assessment;
  const used = new Set<string>();
  const answers = new Set<string>();
  const ids = new Set<string>();
  const entered = items.filter(item => item.prompt || item.answer || item.explanation || item.choices.length);
  const byId = new Map(entered.map(item => [item.id, item]));
  const ordered = kind === "sequencing" && order && order.length === items.length && new Set(order).size === items.length && order.every(id => items.some(item => item.id === id))
    ? order.flatMap(id => byId.has(id) ? [byId.get(id)!] : []) : entered;
  const retained = ordered.filter(item => {
    const key = assessmentPromptKey(item.prompt);
    const answer = assessmentPromptKey(item.answer || "");
    const invalid = interactiveIssues({ kind, items: [item], ...(kind === "sequencing" ? { order: [item.id] } : {}) }, 1).length;
    if (invalid || !key || used.has(key) || ids.has(item.id) || kind === "matching" && answers.has(answer)) return false;
    ids.add(item.id); used.add(key); answers.add(answer);
    return true;
  });
  const replacing = entered.length - retained.length;
  if (action === "add" && (replacing > 0 || retained.length >= MAX_LESSON_ITEMS)) return null;
  const minimum = action === "add" ? retained.length + 1 : Math.max(MIN_LESSON_QUESTIONS, entered.length);
  const count = minimum - retained.length;
  return count > 0 ? { kind, count, retained, replacing, minimum } : null;
}

/** Add only distinct, usable questions. For sequencing, require a proposed order that preserves the existing sequence. */
export function finishLessonQuestions(request: LessonQuestionRequest, incoming: unknown, order: unknown): InteractiveActivity {
  const answer = normalizeInteractive({ kind: request.kind, items: incoming, order });
  const fail = () => new Error("AI did not return a complete set of distinct questions with answers and feedback. Try drafting the questions again.");
  if (!answer || answer.items.length !== request.count) throw fail();
  const previousIds = new Set(request.retained.map(item => item.id));
  const draftIds = new Map<string, string>();
  for (const item of answer.items) {
    if (previousIds.has(item.id) || draftIds.has(item.id)) throw fail();
    draftIds.set(item.id, `ai-item-${crypto.randomUUID()}`);
  }
  const complete: InteractiveActivity = { kind: request.kind, items: [...request.retained, ...answer.items.map(item => ({ ...item, id: draftIds.get(item.id)! }))] };
  if (request.kind === "sequencing") {
    const sequence = answer.order ?? [];
    const retainedOrder = sequence.filter(id => previousIds.has(id));
    if (retainedOrder.length !== request.retained.length || retainedOrder.some((id, index) => id !== request.retained[index].id)) throw fail();
    complete.order = sequence.map(id => draftIds.get(id) || id);
  }
  if (complete.items.length !== request.minimum || interactiveIssues(complete, request.minimum).length) throw fail();
  const prompts = complete.items.map(item => assessmentPromptKey(item.prompt));
  const keys = complete.items.map(item => assessmentPromptKey(item.answer || ""));
  if (new Set(prompts).size !== prompts.length || request.kind === "matching" && new Set(keys).size !== keys.length) throw fail();
  return complete;
}
