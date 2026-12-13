import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const directory = mkdtempSync(join(tmpdir(), "ucc-browser-test-assessment-progression-"));
const origin = "http://127.0.0.1:" + (process.env.TEST_PORT || 3198);
const secret = "isolated-assessment-progression-test";
const rubric = "Evidence: 3 points for verifiable sources. Reasoning: 2 points for a defensible conclusion.";
const env = { PATH: process.env.PATH, DATA_DIR: directory, SQLITE_PATH: join(directory, "test.sqlite"), AUTH_SECRET: secret,
  NODE_ENV: "production", PLATFORM_MODE: "demonstration", DEMONSTRATION_FULL_FUNCTIONALITY: "true", AUTO_BACKUP_ENABLED: "false",
  NEXT_PUBLIC_APP_URL: origin, PORT: new URL(origin).port, HOSTNAME: "127.0.0.1", OPENAI_API_KEY: "isolated-grading-stub" };
execFileSync(process.execPath, ["--import", "tsx", "scripts/seed-native-test.ts"], { env, stdio: "pipe" });
const trace = join(directory, "grade-trace.txt"), preload = join(directory, "mock.mjs");
writeFileSync(preload, `
import { appendFileSync } from "node:fs";
const fetchOriginal = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url) !== "https://api.openai.com/v1/responses") return fetchOriginal(url, options);
  const req = JSON.parse(options.body), schema = req.text.format.name;
  if (schema === "ucc_assessment_grade") {
    appendFileSync(${JSON.stringify(trace)}, JSON.stringify(req.input) + "\\n");
    return Response.json({ output_text: JSON.stringify({ score: 100, feedback: "Clearly supported reasoning.", learnerAdvice: "Show how the evidence was verified.", criteria: [] }) });
  }
  const written = { points: 5, scheme: ${JSON.stringify(rubric)}, correctAnswer: "Compare records and explain the conclusion.", options: [], pairs: [], feedbackCorrect: "Use the verified record.", feedbackIncorrect: "Check the original source." };
  if (schema === "assessment_questions") return Response.json({ output_text: JSON.stringify({ assessmentQuestions: [{ ...written, type: "Essay", prompt: "Explain the decision.", outcomeIndexes: [0] }], warnings: [] }) });
  if (schema === "lesson_assessment") return Response.json({ output_text: JSON.stringify({ lessonItems: [1, 2].map(n => ({
    id: "new-" + n, prompt: "How should the learner verify example " + n + "?", choices: ["Check an independent record", "Guess"], answer: "Check an independent record",
    explanation: "An independent record can support a decision."
  })), lessonOrder: [] }) });
  const slots = JSON.parse(req.input.split("Blueprint slots: ")[1].split("\\n")[0]);
  if (slots.length === 10) slots.pop();
  return Response.json({ output_text: JSON.stringify({ warnings: [], wholeCourseQuestions: slots.map(({ number, format }) => ({ ...written, number,
    prompt: "Assess the evidence in requirement " + number + " using the source provided.",
    ...(format === "Multiple choice" ? { options: ["Verified record", "Unverified claim"], correctAnswer: "Verified record" } : {}),
    ...(format === "Matching" ? { pairs: [{ left: "Date", right: "Time recorded" }, { left: "Author", right: "Source recorded" }] } : {}),
  })) }) });
};
`);
env.NODE_OPTIONS = "--import=" + pathToFileURL(preload).href;
const server = spawn(process.execPath, [resolve(".next/standalone/server.js")], { env, stdio: ["ignore", "pipe", "pipe"] });
let logs = "";
server.stdout.on("data", data => logs += data);
server.stderr.on("data", data => logs += data);
const cookie = actor => {
  const value = Buffer.from(JSON.stringify({ email: actor + "@example.test", fullName: "Test " + actor, expiresAt: Date.now() + 3600000, version: 3, sessionVersion: 1 })).toString("base64url");
  return "ucc_render_session=" + value + "." + createHmac("sha256", secret).update(value).digest("base64url");
};
function request(actor, path, body, method = body ? "POST" : "GET") {
  const isForm = body instanceof FormData;
  return fetch(origin + path, { method, headers: { origin, cookie: cookie(actor), ...(isForm ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
}
async function api(actor, path, status, body, method) {
  const response = await request(actor, path, body, method);
  const value = await response.json();
  assert.equal(response.status, status, JSON.stringify(value));
  return value;
}
async function poll(get, acceptable) {
  let value;
  for (let i = 0; i < 80; i++) {
    value = await get();
    if (acceptable(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error("Expected state not reached: " + JSON.stringify(value));
}
const progress = (courseCode, materialId, status = 200) => api("learner", "/api/learning-progress", status, { courseCode, materialId, completed: true });
function essay(courseCode, questionId, text, answers = {}) {
  const form = new FormData();
  form.set("assessment", JSON.stringify({ courseCode, answers }));
  form.set("essay-" + questionId, new File([text], "response.txt", { type: "text/plain" }));
  return form;
}
const db = new DatabaseSync(env.SQLITE_PATH);

try {
  await poll(() => fetch(origin + "/api/health/live").then(r => r.ok, () => false), Boolean);
  const existing = (await api("owner", "/api/courses?code=E2E-NATIVE", 200)).courses[0];
  const code = "TEST-ASSESSMENT-PROGRESSION";
  const sections = [{ id: "one", title: "Review records", description: "Compare sources." }, { id: "two", title: "Explain decisions", description: "Apply the criteria." }];
  const material = (id, sectionId, extra = {}) => ({ id, title: id, kind: "Read", source: "Fixture", sectionId, accessibilityChecked: true, alignmentConfirmed: true,
    outcomeIds: existing.design.outcomes.map(outcome => outcome.id), plainText: "Compare a dated independent record with the original before choosing the defensible explanation.", ...extra });
  const materials = [material("reading", "one"), material("facilitator-marked", "two", { fileName: "brief.txt" }), material("instant-marked", "two"),
    material("delayed-marked", "two"), material("reviewed-video", "two", { kind: "Watch", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", required: false,
      transcriptPublished: true, transcript: "00:15 The example compares independent records for a justified decision.\n00:40 The class reviews the result." })];
  const items = ["date", "record", "support", "reason", "finding"].map((name, i) => ({ id: "q" + i, prompt: "Identify the " + name, answer: name, choices: [name, "Guess"], explanation: "Use the verified " + name + "." }));
  const activity = (id, rest) => ({ id, kind: "inline", materialId: id, title: id, instructions: "Support a conclusion with evidence.", attemptsAllowed: 3, required: false, passMark: 30, maxMark: 5, rubric, ...rest });
  const activities = [
    activity("reading", { sectionId: "one", gradingMode: "rule", interactive: { kind: "knowledge_check", items } }),
    activity("facilitator-marked", { sectionId: "two", gradingMode: "facilitator", responseType: "file" }),
    activity("instant-marked", { sectionId: "two", gradingMode: "ai_auto", gradingTiming: "instant", responseType: "file" }),
    activity("delayed-marked", { sectionId: "two", gradingMode: "ai_auto", gradingTiming: "delayed", responseType: "file" }),
  ];
  const design = { ...existing.design, sections, delivery: { ...existing.design.delivery, markingMode: "human", requireLessonSequence: false,
    assessmentReleaseMode: "scheduled", assessmentReleaseAt: new Date(Date.now() + 3_600_000).toISOString() } };
  const draft = { code, title: "Required Activity Assessment Test", description: "Test the full lifecycle of course activities and assessment decisions with reviewed evidence and consistent progression.",
    discipline: "Learning", design, materials, activities, certificateEnabled: false, assessmentConfig: { passMark: 40, attempts: "2" } };
  const saved = (await api("owner", "/api/courses", 201, draft)).course;
  const source = (await api("owner", "/api/courses?code=" + code, 200)).courses[0];
  assert.ok(source.activities.every(item => item.required && item.passMark === 70));
  assert.equal(source.assessmentConfig.passMark, 80);

  await api("outsider", "/api/course-ai/whole-assessment?code=" + code, 404);
  const reviewed = await api("owner", "/api/course-ai/whole-assessment?code=" + code, 200);
  assert.equal(reviewed.clipCount, 1);
  const generation = { courseCode: code, reviewedDigest: reviewed.digest, count: 10 };
  await api("owner", "/api/course-ai/whole-assessment", 400, generation);
  await api("owner", "/api/course-ai/whole-assessment", 409, { ...generation, reviewConfirmed: true, reviewedDigest: "0".repeat(64) });
  const job = (await api("owner", "/api/course-ai/whole-assessment", 202, { ...generation, reviewConfirmed: true })).job;
  const jobInfo = id => api("owner", "/api/course-ai/jobs?id=" + id, 200).then(result => result.jobs[0]);
  const proposal = (await poll(() => jobInfo(job.id), item => item?.status === "completed")).proposal;
  assert.deepEqual(proposal.wholeAssessment.slotNumbers, Array.from({length:10},(_,index)=>index+1));
  assert.ok(proposal.draft.assessmentConfig.questions.every(question=>!question.approved && !question.previewed));
  const lessonRequest = { courseCode:code, lessonId:"reading", lessonTitle:"Review records", context:materials[0].plainText, action:"complete",
    activity:{ kind:"knowledge_check", items:items.slice(0,3) } };
  await api("outsider", "/api/course-ai/lesson-questions", 403, lessonRequest);
  const lessonJob = (await api("owner", "/api/course-ai/lesson-questions", 202, lessonRequest)).job;
  const lessonProposal = (await poll(() => jobInfo(lessonJob.id), item => item?.status === "completed")).proposal.lessonQuestions;
  assert.equal(lessonProposal.assessment.items.length,5);
  assert.deepEqual(lessonProposal.assessment.items.slice(0,3),items.slice(0,3));
  assert.deepEqual((await api("owner", "/api/courses?code="+code, 200)).courses[0].activities,source.activities);
  const final = proposal.draft.assessmentConfig.questions.map(question => ({ ...question, approved: true, previewed: true }));
  assert.equal(final.length, 10);
  assert.deepEqual(new Set(final.map(q => q.type)), new Set(["Multiple choice", "Fill in", "Matching", "Essay", "Video question"]));
  const uploadQuestion = final.find(q => q.type === "Essay");
  uploadQuestion.essayResponseFormat = "upload";
  const jobRubric = (await api("owner", "/api/course-ai/assessment", 202, {
    courseCode: code, title: draft.title, count: 1, format: "Essay", outcomes: design.outcomes,
    rubricFor: { prompt: uploadQuestion.prompt, points: 5 },
  })).job;
  const proposedRubric = (await poll(() => jobInfo(jobRubric.id), item => item?.status === "completed")).proposal.draft.assessmentConfig.questions[0];
  assert.equal(proposedRubric.scheme, rubric);
  assert.equal(proposedRubric.prompt, uploadQuestion.prompt);
  assert.equal(proposedRubric.approved, false);
  const bank = {
    ...draft.assessmentConfig, questions: [{ ...final[0], id: "preliminary-bank-question" }, ...final],
    wholeCourse: proposal.wholeAssessment.selection,
  };
  await api("owner", "/api/courses", 200, { ...draft, id: saved.id, expectedVersion: saved.versionNumber, assessmentConfig: bank }, "PUT");
  // Promote this synthetic fixture without issuing an institutional award. Real releases still require governance.
  db.prepare("UPDATE course_drafts SET status='active' WHERE id=?").run(saved.id);
  const enrolled = db.prepare("SELECT * FROM course_drafts WHERE id=?").get(saved.id);
  db.prepare("INSERT INTO enrollments(user_email,course_code,status,course_snapshot_json) VALUES('learner@example.test',?,'active',?)").run(code, JSON.stringify(enrolled));
  const learner = (await api("learner", "/api/courses?code=" + code, 200)).courses[0];
  assert.deepEqual(learner.assessmentConfig.questions.map(q => q.id), bank.wholeCourse.questionIds);
  assert.ok(learner.assessmentConfig.questions.every(q => !("scheme" in q) && !("correctAnswer" in q)));
  await progress(code, "facilitator-marked", 409);

  const submitActivity = (id, response) => {
    const form = new FormData();
    form.set("courseCode", code); form.set("activityId", id);
    if (response) form.set("responseText", JSON.stringify({ selections: Object.fromEntries(items.map((item, i) => [item.id, i < response ? item.answer : "Guess"])) }));
    else form.set("evidence", new File(["I reviewed the primary record with the date and author and justified my decision."], "activity.txt", { type: "text/plain" }));
    return form;
  };
  await api("learner", "/api/learning-activity-submissions", 409, submitActivity("facilitator-marked"));
  const failed = (await api("learner", "/api/learning-activity-submissions", 201, submitActivity("reading", 3))).submission;
  assert.equal(failed.passed, false);
  await progress(code, "reading", 409);
  const passed = (await api("learner", "/api/learning-activity-submissions", 201, submitActivity("reading", 4))).submission;
  assert.equal(passed.passed, true);
  await progress(code, "reading");
  const human = (await api("learner", "/api/learning-activity-submissions", 202, submitActivity("facilitator-marked"))).submission;
  assert.match(human.feedback, /facilitator marking/i);
  await progress(code, "facilitator-marked", 409);
  const marked = await api("owner", "/api/delivery/evidence", 200, { type: "inline", id: human.id, mark: 4, feedback: "Good use of the rubric and supporting evidence." }, "PATCH");
  assert.equal(marked.passed, true);
  await progress(code, "facilitator-marked");
  const instant = (await api("learner", "/api/learning-activity-submissions", 201, submitActivity("instant-marked"))).submission;
  assert.equal(instant.passed, true);
  await progress(code, "instant-marked");
  const delayed = (await api("learner", "/api/learning-activity-submissions", 202, submitActivity("delayed-marked"))).submission;
  assert.equal(delayed.status, "submitted");
  await poll(() => api("learner", "/api/course-activity-status?courseCode=" + code, 200), state => state.statuses["delayed-marked"]?.passed);
  await progress(code, "delayed-marked");

  const answers = Object.fromEntries(final.filter(q => q.id !== uploadQuestion.id).map(q => [q.id, q.pairs ? Object.fromEntries(q.pairs.map(p => [p.left, p.right])) : q.correctAnswer]));
  await api("learner", "/api/assessments", 400, { courseCode: code, answers });
  const receipt = await api("learner", "/api/assessments", 202, essay(code, uploadQuestion.id, "Upload evidence for final marking. It explains how the dates were verified.", answers));
  const evidenceUrl = "/api/assessments/evidence?submissionId=" + receipt.submissionId + "&questionId=" + uploadQuestion.id;
  assert.equal((await request("outsider", evidenceUrl)).status, 404);
  assert.match(await (await request("owner", evidenceUrl)).text(), /Upload evidence for final marking/);
  const beforeRelease = (await api("owner", "/api/assessments?id=" + receipt.submissionId, 200)).submissions[0];
  assert.equal(beforeRelease.questions.find(q => q.id === uploadQuestion.id).scheme, rubric);
  const scheduled = await api("owner", "/api/assessments", 200, { id: receipt.submissionId, decision: "marked", finalScore: 79, feedback: "The essay needs more supporting evidence." }, "PATCH");
  assert.ok(scheduled.releaseAt);
  let result = (await api("learner", "/api/assessments?courseCode=" + code, 200)).submissions[0];
  assert.equal(result.status, "awaiting_release");
  assert.equal(result.finalScore, null);
  assert.equal(result.markerFeedback, "");
  assert.deepEqual((await api("learner", "/api/delivery?area=assessment-history&id=" + receipt.submissionId, 200)).history, []);
  assert.equal(db.prepare("SELECT id FROM assessment_attempts WHERE course_code=?").get(code), undefined);
  db.prepare("UPDATE assessment_result_queue SET release_at='2000-01-01T00:00:00.000Z' WHERE submission_id=?").run(receipt.submissionId);
  result = (await api("learner", "/api/assessments?courseCode=" + code, 200)).submissions[0];
  assert.equal(result.status, "marked");
  assert.equal(result.finalScore, 79);
  assert.equal(result.passed, false);

  // Automated rubric grading reads the submitted original and honours the published release policy.
  const autoCode = code + "-AUTO";
  const autoCourse = { ...enrolled, code: autoCode, title: "Automatic essay test",
    design_json: JSON.stringify({ ...design, delivery: {...design.delivery, markingMode: "automatic", assessmentReleaseMode: "immediate" } }),
    assessment_config_json: JSON.stringify({ questions: [uploadQuestion], passMark: 80 }), materials_json: "[]", activities_json: "[]" };
  db.prepare("INSERT INTO course_drafts(code,title,status,created_by_email,design_json,assessment_config_json,materials_json,activities_json) VALUES(?,?,'active','owner@example.test',?,?,?,?)")
    .run(autoCode, autoCourse.title, autoCourse.design_json, autoCourse.assessment_config_json, autoCourse.materials_json, autoCourse.activities_json);
  db.prepare("INSERT INTO enrollments(user_email,course_code,status,course_snapshot_json) VALUES('learner@example.test',?,'active',?)").run(autoCode, JSON.stringify(autoCourse));
  await api("learner", "/api/assessments", 202, essay(autoCode, uploadQuestion.id, "The synthetic uploaded essay compares the independent dated sources."));
  const autoResult = await poll(() => api("learner", "/api/assessments?courseCode=" + autoCode, 200), current => current.submissions[0]?.status === "marked");
  assert.equal(autoResult.submissions[0].passed, true);
  const traceText = readFileSync(trace, "utf8");
  assert.match(traceText, /The synthetic uploaded essay compares the independent dated sources/);
  assert.ok(traceText.includes(rubric));
  console.log("Passed: five-format drafting, essay rubric review, required progression, upload grading, scheduled release, and automatic use of the approved rubric.");
} catch (error) {
  console.error(logs.slice(-6000)); throw error;
} finally {
  db.close();
  server.kill("SIGTERM");
}
