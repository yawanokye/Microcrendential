import assert from "node:assert/strict";
import test from "node:test";
import { learnerActivityInstructions, requestsPracticalEvidence, uploadTaskInstructions } from "../src/lib/learner-activity-instructions";
import { ensureStructuredLearningActivities } from "../src/lib/structured-learning-activities";

test("remove facilitator editing language while keeping the task and its actual requirements", () => {
  const source = "This proposed task, its resources, evidence and criteria require facilitator approval. Choose a topic and rehearse in a facilitator-approved format. Proposed resources are a plan template and an agreed discussion space. Retain the plan and an observation record as proposed evidence. Obtain consent before recording. The facilitator must approve the task and evidence before use. Complete the six scenario items for formative practice; they do not replace review of the practical evidence.";
  assert.equal(requestsPracticalEvidence(source), true);
  const task = uploadTaskInstructions(source);
  assert.doesNotMatch(task, /require facilitator approval|proposed|must approve|scenario items/i);
  assert.match(task, /facilitator-approved format/);
  assert.match(task, /Retain the plan and an observation record as evidence/);
  assert.match(task, /Obtain consent before recording/);
  assert.equal(requestsPracticalEvidence("Select your answers, then submit the quiz."), false);
  assert.equal(learnerActivityInstructions("For facilitator review: Prepare an outline."), "Prepare an outline.");
});

test("a quiz submits answers, while its linked upload keeps the document response format", () => {
  const [quiz, upload] = ensureStructuredLearningActivities([], [
    { id: "quiz", responseType: "file", interactive: { kind: "knowledge_check", items: [{ id: "q", prompt: "Choose evidence", choices: ["Record", "Guess"], answer: "Record", explanation: "Use a source record." }] } },
    { id: "upload", responseType: "file", uploadForActivityId: "quiz", gradingMode: "facilitator" },
  ]);
  assert.equal(quiz.responseType, "long_text");
  assert.equal(upload.responseType, "file");
  assert.equal(upload.uploadForActivityId, quiz.id);
});
