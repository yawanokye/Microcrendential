import assert from "node:assert/strict";
import test from "node:test";
import { completeCourseAiQuestions } from "../src/lib/course-ai-question-completion";
import type { CourseAiProposal, GenerateInput } from "../src/lib/course-ai";
import { defaultCourseDesign } from "../src/lib/course-design";
import type { InteractiveActivity, InteractiveItem } from "../src/lib/interactive-activities";
import { finishLessonQuestions, planLessonQuestions } from "../src/lib/lesson-question-ai";

const item = (number: number): InteractiveItem => ({ id: String(number), prompt: `Which action checks evidence in example ${number}?`, choices: ["Read the source", "Guess"], answer: "Read the source", explanation: "Check the original source before making a decision." });
const quiz: InteractiveActivity = { kind: "knowledge_check", items: [1, 2, 3].map(item) };

test("AI fills the missing questions leaving the existing questions and answer keys intact", () => {
  const request = planLessonQuestions(quiz, "complete")!;
  assert.equal(request.count, 2);
  const complete = finishLessonQuestions(request, [item(4), item(5)], []);
  assert.equal(complete.items.length, 5);
  assert.deepEqual(complete.items.slice(0, 3), quiz.items);
  assert.equal(planLessonQuestions(complete, "complete"), null);
  const addition = planLessonQuestions(complete, "add")!;
  assert.equal(addition.count, 1);
  assert.deepEqual(finishLessonQuestions(addition, [item(6)], []).items.slice(0, 5), complete.items);
});

test("A short, repeated or unkeyed response cannot masquerade as a completed AI assessment", () => {
  const request = planLessonQuestions(quiz, "complete")!;
  assert.throws(() => finishLessonQuestions(request, [item(4)], []), /complete set/);
  assert.throws(() => finishLessonQuestions(request, [{ ...item(4), prompt: quiz.items[0].prompt.toUpperCase() }, item(5)], []), /complete set/);
  assert.throws(() => finishLessonQuestions(request, [item(4), { ...item(5), answer: "Not a choice" }], []), /complete set/);
  const missingKey = { ...quiz, items: [...quiz.items, { ...item(4), answer: "" }, item(5)] };
  assert.equal(planLessonQuestions(missingKey, "add"), null);
  const repair = planLessonQuestions(missingKey, "complete")!;
  assert.equal(repair.replacing, 1);
  assert.equal(repair.count, 1);
});

test("AI can extend the order of a sequence without changing the order of its retained steps", () => {
  const current: InteractiveActivity = { kind: "sequencing", items: [item(2), item(1), item(3)], order: ["1", "2", "3"] };
  const request = planLessonQuestions(current, "complete")!;
  const complete = finishLessonQuestions(request, [item(4), item(5)], ["1", "4", "2", "3", "5"]);
  assert.deepEqual(complete.order?.filter(id => current.order!.includes(id)), current.order);
  assert.throws(() => finishLessonQuestions(request, [item(4), item(5)], ["2", "1", "4", "3", "5"]), /complete set/);
});

test("Course generation fills an incomplete quiz before review and preserves the lesson and grading rules", async () => {
  const design = defaultCourseDesign(), lesson = { id: "lesson", kind: "Read" as const, title: "Review the evidence", source: "AI-assisted draft", plainText: "Check the source of the evidence." };
  const proposal: CourseAiProposal = { id: "p1", mode: "idea", provider: "openai", model: "test", warnings: [], sectionSuggestions: [],
    draft: { code: "TEST", title: "Test course", discipline: "Education", description: "", design, materials: [lesson], assessmentModes: [], activities: [{
      id: "a1", kind: "inline", title: "Evidence check", instructions: "Answer the questions.", materialId: "lesson", required: true, passMark: 70, attemptsAllowed: 3, interactive: quiz,
    }], assessmentConfig: { passMark: 80, attempts: "1", questions: [], questionFiles: [] }, questionLimit: 10, gateRequired: true, certificateEnabled: true } };
  const input: GenerateInput = { mode: "idea", provider: "auto", sectionCount: 1, stage: "lessons", sourceText: "Check evidence." };
  const complete = await completeCourseAiQuestions(input, structuredClone(proposal), () => true, async task => {
    assert.equal(task.mode, "lesson_assessment");
    assert.equal(task.lessonQuestionRequest?.count, 2);
    return { ...proposal, usage: { inputTokens: 30, outputTokens: 20 }, lessonQuestions: { added: 2, replacing: 0, assessment: finishLessonQuestions(task.lessonQuestionRequest!, [item(4), item(5)], []) } };
  });
  assert.equal(complete.draft.activities[0].interactive?.items.length, 5);
  assert.equal(complete.draft.activities[0].passMark, 70);
  assert.deepEqual(complete.draft.materials, [lesson]);
  const withoutAllowance = await completeCourseAiQuestions(input, structuredClone(proposal), () => false, async () => { throw new Error("should not call AI"); });
  assert.deepEqual(withoutAllowance.draft.activities, proposal.draft.activities);
});
