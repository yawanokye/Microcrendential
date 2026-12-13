import assert from "node:assert/strict";
import test from "node:test";
import { normalizePlan, promptFor, type GenerateInput, type RawPlan } from "../src/lib/course-ai";
import { studioIssueAction } from "../src/lib/studio-issue-navigation";

const input: GenerateInput = { mode: "idea", stage: "lessons", provider: "openai", sourceText: "Teaching synopsis", sectionCount: 1 };
const plan = {
  title: "Online teaching", outcomes: [{ statement: "Explain constructive alignment.", skill: "Planning", assessmentMethod: "Lesson plan" }, { statement: "Apply feedback to an online lesson.", skill: "Feedback", assessmentMethod: "Example" }],
  sections: [{ title: "Alignment", description: "Explain alignment.", lessonHtml: "<p>Alignment connects teaching and learning.</p>", conceptsHtml: `<p>${"A learning outcome identifies a performance that can be observed. Teaching and assessment should support the same performance. ".repeat(4)}</p>`, exampleHtml: `<p>${"For example, when the outcome is comparison, students examine two cases using the same criteria. Their response shows how they used those criteria. ".repeat(2)}</p>`, activityTitle: "Practise", activityInstructions: "Draft your own lesson plan.", videoSearchQuery: "alignment", openResourceQuery: "alignment", outcomeIndexes: [0], alignmentReason: "The explanation develops alignment.", sourceExcerpt: "", interactive: undefined }],
  assessmentQuestions: [],
} as unknown as RawPlan;
const normalize = (raw: RawPlan, request: GenerateInput = input) => normalizePlan({ plan: raw, provider: "openai", model: "simulated", usage: { inputTokens: 0, outputTokens: 0 } }, request);

test("generated teaching notes include the explanation and worked example before separate practice", () => {
  const result = normalize(structuredClone(plan));
  const reading = result.draft.materials[0];
  assert.equal(reading.developmentPending, false);
  assert.match(reading.readableHtml || "", /Core concepts and explanation/);
  assert.match(reading.readableHtml || "", /Worked example/);
  assert.match(reading.plainText || "", /A learning outcome identifies/);
  assert.doesNotMatch(reading.plainText || "", /Draft your own lesson plan/);
  const practice = result.draft.activities.find(activity => activity.materialId === reading.id);
  assert.equal(practice?.instructions, "Draft your own lesson plan.");
  assert.equal(result.draft.materials.length, 1);
});

test("activity-only and incomplete explanations remain drafts needing development", () => {
  const raw = structuredClone(plan);
  raw.sections[0].conceptsHtml = ""; raw.sections[0].exampleHtml = "";
  raw.sections[0].lessonHtml = `<p>${"Spend 15 minutes drafting a lesson plan. ".repeat(12)}</p>`;
  const result = normalize(raw);
  assert.equal(result.draft.materials[0].developmentPending, true);
  assert.match(result.warnings.join(" "), /explanation or worked example/);
});

test("full notes are requested for new sections and for an explicit improvement, without changing focused edits", () => {
  const full = promptFor(input);
  assert.match(full, /conceptsHtml/); assert.match(full, /exampleHtml/); assert.match(full, /not an activity schedule/i);
  const expand = promptFor({ ...input, mode: "lesson", action: "Develop full teaching notes" });
  assert.match(expand, /substantial explanatory paragraphs/);
  const simplify = promptFor({ ...input, mode: "lesson", action: "Simplify this lesson" });
  assert.match(simplify, /complete revised learner-facing lesson/);
});

test("stage actions point facilitators to the relevant editable area", () => {
  assert.equal(studioIssueAction("details", "Programme governance record").selector, "#studio-governance-record");
  assert.equal(studioIssueAction("content", "Accessible content").material, "accessibility");
  assert.deepEqual(studioIssueAction("review", "Award evidence", "assessment"), studioIssueAction("assessment", "Question previewed and approved"));
  assert.equal(studioIssueAction("review", "Unknown", "unknown").stage, "review");
});
