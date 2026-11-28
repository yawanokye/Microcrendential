import assert from "node:assert/strict";
import test from "node:test";
import { summarizeCourseForAgent, agentCourseSummarySchema, agentReplySchema } from "../src/lib/course-ai-agent";
import { generateCourseAgentTurn } from "../src/lib/course-ai";
import { hasExistingStudioWork } from "../src/lib/ai-draft-merge";
import { defaultCourseDesign } from "../src/lib/course-design";

const draft = {
  title: "Procurement practice", code: "PROC-1", description: "Make responsible decisions.", fee: 800,
  design: { intendedAudience: "Procurement officers", certificate: { secret: "certificate-secret" }, outcomes: [{ statement: "Evaluate evidence" }], sections: [{ id: "s1", title: "Evidence", description: "Assess sources" }] },
  materials: [{ sectionId: "s1", title: "Private document", readableHtml: "private-lesson-body" }],
  activities: [{ learnerEmail: "learner-private@example.test" }],
  assessmentConfig: { questions: [{ correctAnswer: "private-answer" }] },
};
const reply = { reply: "Who will take the course?", title: "Procurement practice", idea: "A course about evidence-based procurement.", audience: "", goals: "", level: "", durationHours: 0, deliveryMode: "", awardType: "CPD", sectionCount: 0, recommendations: ["Use an authentic workplace case."] };

test("The agent receives a bounded course summary without settings, learner data or answer keys", () => {
  const summary = summarizeCourseForAgent(draft);
  assert.deepEqual(agentCourseSummarySchema.parse(summary), summary);
  assert.equal(summary.sections[0].learningBlocks, 1);
  assert.equal(summary.assessmentQuestionCount, 1);
  assert.doesNotMatch(JSON.stringify(summary), /certificate-secret|private-lesson-body|learner-private|private-answer|800|PROC-1/);
  assert.throws(() => agentCourseSummarySchema.parse({ ...summary, fee: 800 }));
});

test("A conversational turn uses the configured provider and validates its structured result", async () => {
  const oldKey = process.env.OPENAI_API_KEY, oldFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = "isolated-test-key";
  let requests = 0;
  globalThis.fetch = async (_url, init) => {
    requests++;
    const request = JSON.parse(String(init?.body));
    assert.equal(request.text.format.name, "course_agent");
    assert.match(request.input, /Who will take|CONVERSATION/);
    assert.doesNotMatch(request.input, /private-answer|private-lesson-body|learner-private/);
    return Response.json({ output_text: JSON.stringify(reply), usage: { input_tokens: 12, output_tokens: 23 } });
  };
  try {
    const result = await generateCourseAgentTurn({ mode: "agent", provider: "openai", sourceText: "", sectionCount: 2, agentMessages: [{ role: "user", content: "Help me plan a course." }], agentSummary: summarizeCourseForAgent(draft) });
    assert.equal(requests, 1);
    assert.equal(result.reply.reply, reply.reply);
    assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 23 });
    assert.throws(() => agentReplySchema.parse({ ...reply, durationHours: 9999 }));
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test("A generated proposal must merge into existing or saved work", () => {
  assert.equal(hasExistingStudioWork({}), false);
  assert.equal(hasExistingStudioWork({}, true), true);
  assert.equal(hasExistingStudioWork(draft), true);
  assert.equal(hasExistingStudioWork({ assessmentConfig: { questions: [{ prompt: "Work already entered" }] } }), true);
  const design=defaultCourseDesign();
  assert.equal(hasExistingStudioWork({ design }), false);
  design.priceGhs=150;
  assert.equal(hasExistingStudioWork({ design }), true);
});
