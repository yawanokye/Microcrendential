import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + "/playwright")); }

const directory = mkdtempSync(join(tmpdir(), "ucc-browser-test-studio-journey-"));
const port = Number(process.env.TEST_PORT || 3192);
const origin = "http://127.0.0.1:" + port;
const secret = "isolated-studio-journey-fixture";
const env = {
  PATH: process.env.PATH, DATA_DIR: directory, SQLITE_PATH: join(directory, "test.sqlite"), AUTH_SECRET: secret,
  NODE_ENV: "production", PLATFORM_MODE: "demonstration", DEMONSTRATION_FULL_FUNCTIONALITY: "true",
  DEMONSTRATION_ALLOW_OFFICIAL_CREDENTIALS: "true", NEXT_PUBLIC_APP_URL: origin,
  AUTO_BACKUP_ENABLED: "false", HOSTNAME: "127.0.0.1", PORT: String(port),
};
execFileSync(process.execPath, ["--import", "tsx", "scripts/seed-programme-test.ts"], { env, stdio: "pipe" });
const db = new DatabaseSync(env.SQLITE_PATH);
const programme = JSON.parse(readFileSync(join(directory, "programme-fixture.json"), "utf8"));
const publishedProgrammeId = Number(db.prepare("INSERT INTO academic_programmes(code,title,version,status,config_json,created_by_email,approval_json) VALUES(?,?,1,'active',?,'owner@example.test',?)")
  .run(programme.code, programme.title, JSON.stringify(programme), JSON.stringify({ reference: "SYN-FACULTY" })).lastInsertRowid);
db.prepare("INSERT INTO offering_billing(offering_kind,offering_code,enrollment_pesewas,certificate_pesewas,enrollment_payer,certificate_payer,updated_by) VALUES('programme',?,0,0,'individual','individual','admin@example.test')").run(programme.code);

const server = spawn(process.execPath, [resolve(".next/standalone/server.js")], { env, stdio: ["ignore", "pipe", "pipe"] });
let logs = "", browser;
server.stdout.on("data", data => { logs += data; }); server.stderr.on("data", data => { logs += data; });
const cookie = name => {
  const body = Buffer.from(JSON.stringify({ email: name + "@example.test", fullName: "Test " + name, expiresAt: Date.now() + 3600000, version: 3, sessionVersion: 1 })).toString("base64url");
  return body + "." + createHmac("sha256", secret).update(body).digest("base64url");
};
const api = async (actor, path, method = "GET", payload, referer = origin) => {
  const res = await fetch(origin + path, {
    method, headers: { ...(actor ? { cookie: "ucc_render_session=" + cookie(actor) } : {}), origin: referer, "content-type": "application/json" },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  return { status: res.status, data: await res.json() };
};
const expectStatus = async (result, status) => {
  const value = await result;
  assert.equal(value.status, status, JSON.stringify(value.data));
  return value.data;
};
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (await fetch(origin + "/api/health/live").then(result => result.ok, () => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_EXECUTABLE || undefined, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addCookies([{ name: "ucc_render_session", value: cookie("owner"), url: origin }]);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [], aiRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.method() === "POST" && new URL(request.url()).pathname.startsWith("/api/course-ai/")) aiRequests.push(request.url()); });
  const nav = page.getByRole("navigation", { name: "Facilitator workspace" });
  await page.goto(origin + "/facilitator-studio");
  await page.getByRole("heading", { name: "Create a course", exact: true }).waitFor();
  await page.getByRole("button", { name: "Start with AI", exact: true }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
  await page.getByRole("button", { name: "Start manually", exact: true }).click();
  const courseCode = "E2E-STUDIO-MANUAL";
  const courseTitle = "Review evidence to reach a decision";
  assert.equal(await page.getByLabel("Course title", { exact: true }).inputValue(), "");
  await page.getByLabel("Course title", { exact: true }).fill(courseTitle);
  await page.getByLabel("Unique course code").fill(courseCode);
  await page.getByRole("button", { name: "Next: Complete description" }).click();
  await page.locator("#studio-course-description textarea").fill("Learners compare dated records, verify independent sources and make a decision they can explain to a review committee.");
  await page.getByRole("button", { name: "Next: Complete programme record" }).click();
  await page.getByLabel("Originating unit").fill("Synthetic teaching unit");
  await page.getByLabel("Programme home").fill("Synthetic academic unit");
  const saving = page.waitForResponse(response => response.url() === origin + "/api/courses" && response.request().method() === "POST");
  await page.locator(".studio-command-bar").getByRole("button", { name: "Save draft", exact: true }).click();
  const draft = (await (await saving).json()).course;
  assert.ok(draft.id);
  await page.reload();
  await page.getByRole("button", { name: "Continue a saved course" }).click();
  const savedCard = page.locator(".clickable-course-card").filter({ hasText: courseCode });
  await savedCard.getByRole("button", { name: "Review and continue" }).click();
  await page.getByRole("button", { name: "Next: Add learning blocks" }).waitFor();

  await page.locator(".advanced-content-ingestion > summary").click();
  const composer = page.locator(".content-ingestion-studio");
  const secondOutcome = composer.getByRole("checkbox").nth(1);
  await secondOutcome.check();
  for (const title of ["Recognise a useful source", "Apply a decision criterion"]) {
    await composer.getByLabel("Learning-block title").fill(title);
    await composer.getByLabel("Lesson content").fill("Read the supplied example, identify the date and author, and compare the two records. State which record better supports the decision and why.");
    await composer.getByRole("button", { name: "Add learning block to course" }).click();
    const needsReview = page.getByRole("region", { name: "Items needing attention in Content" });
    await needsReview.getByRole("button", { name: new RegExp("Review accessibility for " + title) }).click();
    const review = page.getByRole("dialog", { name: "Review accessibility" });
    await review.getByRole("checkbox", { name: /I reviewed keyboard access/ }).check();
    await review.getByRole("button", { name: "Save accessibility review" }).click();
    await review.waitFor({ state: "hidden" });
  }
  await page.getByRole("button", { name: "Next: Practical tools" }).click();
  await page.getByRole("button", { name: "Continue without practical activity" }).click();
  const deadline = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16);
  await page.getByLabel(/Final assessment deadline/).fill(deadline);
  const question = page.locator("#question-editor");
  await question.getByLabel("Question or task").fill("Which evidence supports a defensible decision?");
  await question.getByPlaceholder("Answer option 1").fill("Verified records");
  await question.getByPlaceholder("Answer option 2").fill("An unchecked claim");
  await question.getByRole("radio").first().check();
  await question.getByLabel("Marking scheme or rubric").fill("One mark for choosing the verified records. No mark for the unchecked claim.");
  await question.getByRole("button", { name: "Save and preview for approval" }).click();
  const questionPreview = page.locator(".question-preview-dialog");
  await questionPreview.getByRole("button", { name: "Approve for assessment" }).click();
  await questionPreview.waitFor({ state: "hidden" });
  await page.getByLabel("Question selection", { exact: true }).selectOption("fixed");
  await page.getByLabel("Questions per attempt", { exact: false }).fill("1");
  await page.getByRole("button", { name: "Add question", exact: true }).click();
  await question.getByLabel("Question type", { exact: true }).selectOption("True / false");
  await question.getByLabel("Question or task").fill("A corroborated record is stronger than an unchecked claim.");
  await question.getByRole("radio", { name: "True is correct", exact: true }).check();
  await question.getByRole("button", { name: "Save question as draft", exact: true }).click();
  await page.getByRole("heading", { name: "2 in bank · 1 approved · 1 per attempt" }).waitFor();
  await page.getByRole("button", { name: "Next: Quality & submit" }).click();
  const completion = page.getByRole("region", { name: "Final assessment and certification" });
  assert.match(await completion.innerText(), /80%.*1 approved question/s);
  await page.getByRole("button", { name: "Next: Preview as student" }).click();
  const learnerPreview = page.getByRole("dialog");
  await learnerPreview.getByRole("heading", { name: courseTitle, exact: true }).first().waitFor();
  await page.keyboard.press("Escape");
  const submit = page.waitForResponse(response => response.url() === origin + "/api/courses" && response.request().method() === "PUT");
  await page.getByRole("button", { name: "Submit version for UCC review", exact: true }).click();
  const submission = await submit;
  assert.ok(submission.ok(), await submission.text());
  await page.getByText("Submitted for academic review.", { exact: false }).first().waitFor();
  assert.deepEqual(aiRequests, []);
  console.log("Manual entry, resume, lessons, optional practicals, assessment preview and submission passed without AI.");

  const course = (await expectStatus(api("owner", "/api/courses?code=" + courseCode), 200)).courses[0];
  assert.equal(course.canDelete, false);
  assert.equal(course.questionLimit, 1);
  assert.equal(course.assessmentConfig.questions.length, 2);
  assert.equal(course.assessmentConfig.questions[1].approved, false);
  assert.equal(course.design.delivery.assessmentDueAt.slice(0,16), deadline);
  await expectStatus(api("owner", "/api/courses", "DELETE", { id: course.id, expectedVersion: course.versionNumber }), 409);
  assert.equal((await expectStatus(api("learner", "/api/courses?code=" + courseCode), 200)).courses.length, 0);
  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await adminContext.addCookies([{ name: "ucc_render_session", value: cookie("admin"), url: origin }]);
  const adminPage = await adminContext.newPage();
  adminPage.setDefaultTimeout(15000);
  adminPage.on("pageerror", error => errors.push(error.message));
  await adminPage.goto(origin + "/?portal=admin");
  await adminPage.getByRole("navigation", { name: "Governance navigation" }).getByRole("button", { name: "Course review & publishing" }).click();
  const queue = adminPage.getByRole("region", { name: "Course approval queue" });
  const courseCard = queue.locator("article").filter({ hasText: courseCode });
  const review = adminPage.getByRole("dialog", { name: "Review submitted course" });
  await courseCard.getByRole("button", { name: "Review course", exact: true }).click();
  const reviewedLesson = review.locator("details").filter({ has: adminPage.locator("summary", { hasText: /^Recognise a useful source$/ }) });
  await reviewedLesson.locator("summary").click();
  await reviewedLesson.getByText(/Read the supplied example, identify the date and author/).waitFor();
  await review.getByText(/Question 1: Which evidence supports/).click();
  await review.getByText("Answer: Verified records", { exact: true }).waitFor();
  await review.getByRole("button", { name: "Continue to decision" }).click();
  await review.getByRole("button", { name: "Return for changes" }).click();
  await review.getByRole("alert").filter({ hasText: "Add feedback" }).waitFor();
  const returnNote = "Clarify how the evidence meets each outcome.";
  await review.getByLabel("Feedback for the facilitator").fill(returnNote);
  await review.getByRole("button", { name: "Return for changes" }).click();
  await review.waitFor({ state: "hidden" });
  await courseCard.getByText(returnNote, { exact: false }).waitFor();
  const returned = (await expectStatus(api("owner", "/api/courses?code=" + courseCode), 200)).courses[0];
  assert.equal(returned.status, "rejected");
  assert.equal(returned.reviewComment, returnNote);
  assert.equal((await expectStatus(api("learner", "/api/courses?code=" + courseCode), 200)).courses.length, 0);
  await expectStatus(api("owner", "/api/courses", "PUT", { ...course, expectedVersion: returned.versionNumber, submissionMode: "review" }), 200);
  await expectStatus(api("admin", "/api/courses", "PATCH", { id: course.id, expectedVersion: returned.versionNumber, status: "rejected", comment: "Stale review" }), 409);
  await expectStatus(api("owner", "/api/courses", "PATCH", { id: course.id, status: "rejected", comment: "Not an administrator" }), 403);
  await queue.getByRole("button", { name: "Refresh queue" }).click();
  await queue.getByRole("button", { name: /^Submitted \(/ }).click();
  await courseCard.getByRole("button", { name: "Review course", exact: true }).click();
  await adminPage.setViewportSize({ width: 390, height: 844 });
  await review.getByRole("button", { name: "Continue to decision" }).click();
  const publish = review.getByRole("button", { name: "Record approval & publish course" });
  await publish.waitFor();
  const publishBounds = await publish.boundingBox();
  assert.ok(publishBounds && publishBounds.y >= 0 && publishBounds.y + publishBounds.height <= 844);
  await publish.click();
  await review.getByRole("alert").filter({ hasText: "Enter the approving committee" }).waitFor();
  await review.getByLabel("Approving committee or authority").fill("Synthetic Academic Board");
  await review.getByLabel("Decision date", { exact: true }).fill("2025-01-01");
  await review.getByLabel("Approval reference").fill("SYNTHETIC-APPROVAL");
  await publish.click();
  await review.getByRole("alert").filter({ hasText: "authorises issuing the certificate" }).waitFor();
  await review.getByLabel("The academic decision authorises certificate issuance").check();
  await publish.click();
  await review.waitFor({ state: "hidden" });
  await queue.getByRole("status").filter({ hasText: "was published" }).waitFor();
  await courseCard.getByText(/Approved by Synthetic Academic Board/).waitFor();
  const publishedCourse = (await expectStatus(api("admin", "/api/courses?code=" + courseCode), 200)).courses[0];
  assert.equal(publishedCourse.status, "active");
  assert.equal(publishedCourse.approvalRecord.reference, "SYNTHETIC-APPROVAL");
  await expectStatus(api("admin", "/api/courses", "PATCH", { id: course.id, status: "rejected", comment: "Already decided" }), 409);
  await adminContext.close();
  console.log("Administrator can inspect a submitted course, return it with feedback, then record approval and publish the resubmission.");
  await expectStatus(api("learner", "/api/enrollments", "POST", { courseCode }), 201);
  const learnerCourse = (await expectStatus(api("learner", "/api/courses?code=" + courseCode), 200)).courses[0];
  assert.deepEqual(learnerCourse.assessmentConfig.questions.map(item => item.id), [course.assessmentConfig.questions[0].id]);
  assert.equal("correctAnswer" in learnerCourse.assessmentConfig.questions[0], false);
  for (const material of course.materials) await expectStatus(api("learner", "/api/learning-progress", "POST", { courseCode, materialId: material.id, completed: true }), 200);
  const assessment = await expectStatus(api("learner", "/api/assessments", "POST", { courseCode, answers: { [course.assessmentConfig.questions[0].id]: "Verified records" } }), 202);
  const marking = (await expectStatus(api("owner", "/api/assessments?courseCode=" + courseCode), 200)).submissions[0];
  assert.deepEqual(marking.questions.map(item => item.id), [course.assessmentConfig.questions[0].id]);
  const result = await expectStatus(api("owner", "/api/assessments", "PATCH", { id: assessment.submissionId, decision: "marked", finalScore: 100, feedback: "Correct. The learner selected the independently verified records." }), 200);
  assert.equal(result.passed, true);
  assert.ok(db.prepare("SELECT id FROM certificates WHERE course_code=? AND user_email='learner@example.test' AND status='active'").get(courseCode));
  await expectStatus(api("owner", "/api/courses/unpublish", "POST", { courseId: course.id }), 403);
  await expectStatus(api("admin", "/api/courses/unpublish", "POST", { courseId: course.id }), 200);
  const previouslyLive = (await expectStatus(api("owner", "/api/courses?code=" + courseCode), 200)).courses[0];
  assert.equal(previouslyLive.canDelete, false);
  await expectStatus(api("owner", "/api/courses", "DELETE", { id: course.id, expectedVersion: previouslyLive.versionNumber }), 409);
  assert.ok(db.prepare("SELECT id FROM certificates WHERE course_code=?").get(courseCode));
  console.log("Academic approval, learner completion, certification and administrator-only unpublishing passed.");

  const discard = (await expectStatus(api("owner", "/api/courses", "POST", { code: "E2E-STUDIO-DISCARD", title: "Course draft to remove", discipline: "Interdisciplinary" }), 201)).course;
  db.prepare("INSERT INTO course_team(course_code,user_email,team_role,assigned_by) VALUES(?,'outsider@example.test','cofacilitator','owner@example.test')").run(discard.code);
  db.prepare("INSERT INTO studio_recovery(user_email,draft_key,payload_json) VALUES('owner@example.test','before-ai-start:test-deletion',?)").run(JSON.stringify({ draftId: discard.id }));
  await expectStatus(api("outsider", "/api/courses", "DELETE", { id: discard.id, expectedVersion: 1 }), 404);
  await expectStatus(api("learner", "/api/courses", "DELETE", { id: discard.id, expectedVersion: 1 }), 403);
  await expectStatus(api("owner", "/api/courses", "DELETE", { id: discard.id, expectedVersion: 2 }), 409);
  await expectStatus(api("owner", "/api/courses", "DELETE", { id: discard.id, expectedVersion: 1 }, "https://other.example.test"), 403);
  await page.reload();
  await nav.getByRole("button", { name: /Saved courses/ }).click();
  const deleting = page.locator(".clickable-course-card").filter({ hasText: discard.code });
  await deleting.getByRole("button", { name: "Delete draft" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete course draft?" });
  assert.ok(await confirm.getByText(discard.title, { exact: true }).isVisible());
  await confirm.getByRole("button", { name: "Keep draft" }).click();
  await deleting.getByRole("button", { name: "Delete draft" }).click();
  await confirm.getByRole("button", { name: "Delete permanently" }).click();
  await deleting.waitFor({ state: "hidden" });
  assert.equal((await expectStatus(api("owner", "/api/courses?code=" + discard.code), 200)).courses.length, 0);
  assert.ok(db.prepare("SELECT id FROM admin_audit_log WHERE action='course.draft_deleted' AND admin_email='owner@example.test'").get());
  assert.equal(db.prepare("SELECT 1 FROM course_team WHERE course_code=?").get(discard.code), undefined);
  assert.equal(db.prepare("SELECT 1 FROM studio_recovery WHERE draft_key='before-ai-start:test-deletion'").get(), undefined);

  console.log("Course deletion confirms the title and protects other owners, stale versions and learner records.");

  const revision = (await expectStatus(api("owner", "/api/programmes", "POST", { action: "revise", id: publishedProgrammeId, expectedVersion: 1 }), 201)).programme;
  await expectStatus(api("outsider", "/api/programmes", "DELETE", { id: revision.id, expectedVersion: 1 }), 404);
  await expectStatus(api("owner", "/api/programmes", "DELETE", { id: publishedProgrammeId, expectedVersion: 1 }), 409);
  await expectStatus(api("owner", "/api/programmes", "POST", { action: "close", id: publishedProgrammeId, expectedVersion: 1, note: "Synthetic admissions closure decision" }), 403);
  await page.goto(origin + "/programmes");
  const cards = page.locator(".programme-catalogue article").filter({ hasText: programme.code });
  const published = cards.filter({ hasText: "active · curriculum 1" });
  const revised = cards.filter({ hasText: "draft · curriculum 2" });
  await revised.getByRole("button", { name: "Open " + programme.code }).click();
  await page.getByRole("button", { name: "Delete draft" }).click();
  await page.getByRole("alertdialog", { name: "Delete programme draft?" }).getByRole("button", { name: "Delete permanently" }).click();
  await published.waitFor();
  assert.equal(await revised.count(), 0);
  assert.equal(await published.getByRole("button", { name: "Delete draft" }).count(), 0);
  assert.ok(db.prepare("SELECT 1 FROM offering_billing WHERE offering_kind='programme' AND offering_code=?").get(programme.code));
  console.log("Programme draft revision can be deleted without changing the active curriculum or its fees.");

  const createFromTemplate = async (label, title, code) => {
    await page.goto(origin + "/facilitator-studio");
    await page.getByRole("radio", { name: label, exact: true }).check();
    await page.getByRole("button", { name: "Start manually", exact: true }).click();
    await page.getByLabel("Course title", { exact: true }).fill(title);
    await page.getByLabel("Unique course code").fill(code);
    return page;
  };
  await createFromTemplate("CPD course", "Professional development in verifying evidence", "E2E-STUDIO-CPD");
  const certificate = page.locator(".certificate-issuance-editor");
  assert.equal(await certificate.getByLabel("Award type").inputValue(), "cpd_achievement");
  await page.getByLabel("Expected learning hours").fill("8");
  assert.equal(await certificate.getByLabel("Verified CPD learning hours").inputValue(), "8");
  const cpdSaved = page.waitForResponse(response => response.url() === origin + "/api/courses" && response.request().method() === "POST");
  await page.locator(".studio-command-bar").getByRole("button", { name: "Save draft", exact: true }).click();
  assert.ok((await cpdSaved).ok());
  const cpd = (await expectStatus(api("owner", "/api/courses?code=E2E-STUDIO-CPD"), 200)).courses[0];
  assert.equal(cpd.design.certificate.cpdHours, 8);
  assert.equal(cpd.design.authoringPurpose, "cpd");

  const trainingCode = "E2E-STUDIO-WORKPLACE";
  await createFromTemplate("Workplace training", "Practice an evidence based workplace decision", trainingCode);
  await page.getByText("Employee group access", { exact: true }).waitFor();
  const trainingSaved = page.waitForResponse(response => response.url() === origin + "/api/courses" && response.request().method() === "POST");
  await page.locator(".studio-command-bar").getByRole("button", { name: "Save draft", exact: true }).click();
  assert.ok((await trainingSaved).ok());
  await page.getByRole("link", { name: "Set catalogue audience" }).waitFor();
  const training = (await expectStatus(api("owner", "/api/courses?code=" + trainingCode), 200)).courses[0];
  assert.equal(training.design.delivery.markingMode, "human");
  assert.equal(training.certificateEnabled, false);
  const settings = db.prepare("SELECT visibility,version FROM offering_access WHERE offering_kind='course' AND offering_code=?").get(trainingCode);
  assert.equal(settings.visibility, "private");
  assert.equal(settings.version, 1);
  const updated = await expectStatus(api("owner", "/api/courses", "PUT", {
    ...course, ...training, expectedVersion: training.versionNumber, description: course.description,
    design: { ...course.design, authoringPurpose: "workplace", initialAudience: "private", delivery: training.design.delivery },
    assessmentConfig: course.assessmentConfig, materials: course.materials, activities: course.activities, submissionMode: "review",
  }), 200);
  await expectStatus(api("admin", "/api/courses", "PATCH", { id: updated.course.id, status: "active", approvalRecord: {
    authorityName: "Synthetic Academic Board", meetingDate: "2025-01-01", reference: "SYNTHETIC-WORKPLACE", decision: "approved",
  } }), 200);
  const publicCatalogue = await expectStatus(api(null, "/api/courses/public?q=" + trainingCode), 200);
  assert.equal(publicCatalogue.courses.length, 0);
  assert.equal((await expectStatus(api("learner2", "/api/courses?code=" + trainingCode), 200)).courses.length, 0);
  const organisationId = (await expectStatus(api("admin", "/api/organisations", "POST", { action: "create_organisation", name: "Synthetic workplace partner" }), 201)).result;
  const group = (await expectStatus(api("admin", "/api/organisations", "POST", { action: "create_group", organisationId, name: "Approved employee cohort" }), 201)).result;
  await expectStatus(api("admin", "/api/organisations", "POST", { action: "add_members", groupId: group, emails: ["owner@example.test"], reference: "SYNTHETIC-AUTHOR", canAuthor: true }), 201);
  await expectStatus(api("admin", "/api/organisations", "POST", { action: "add_members", groupId: group, emails: ["learner2@example.test"], reference: "SYNTHETIC-ROSTER" }), 201);
  await expectStatus(api("owner", "/api/catalogue", "POST", { action: "audience", kind: "course", code: trainingCode, visibility: "private", groupIds: [group], expectedVersion: 1, confirmed: true }), 200);
  assert.equal((await expectStatus(api("learner2", "/api/courses?code=" + trainingCode), 200)).courses.length, 1);
  assert.equal((await expectStatus(api("learner3", "/api/courses?code=" + trainingCode), 200)).courses.length, 0);
  await expectStatus(api("learner2", "/api/enrollments", "POST", { courseCode: trainingCode }), 201);
  await expectStatus(api("learner3", "/api/enrollments", "POST", { courseCode: trainingCode }), 404);
  assert.deepEqual(errors, []);
  console.log("CPD hours save correctly; workplace training starts private and is available only to authorised employees.");
} catch (error) {
  console.error(logs.slice(-3600));
  throw error;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  db.close();
}
