import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { getRawDb } from "../src/db/raw";
import { queueCourseAi, processCourseAiJob, processWholeCourseAiJob, recoverStaleAiJobs } from "../src/lib/course-ai-jobs";
import { defaultCourseDesign } from "../src/lib/course-design";
import type { CourseAiProposal, GenerateInput } from "../src/lib/course-ai";
import { combineSectionProposals } from "../src/lib/course-ai-sections";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "ucc-section-tests-")); process.env.SQLITE_PATH = join(process.env.DATA_DIR, "test.sqlite");
const design = defaultCourseDesign(); design.sections = [{ id: "approved-first", title: "Evidence", description: "Check the evidence" }, { id: "approved-second", title: "Decision records", description: "Document the audit trail" }]; design.outcomes = [{ id: "approved-evidence", statement: "Evaluate evidence for a decision.", skill: "Appraisal", assessmentMethod: "Case" }, { id: "approved-record", statement: "Document a reasoned decision.", skill: "Documentation", assessmentMethod: "Case" }];
const input: GenerateInput = { mode: "manual", provider: "openai", stage: "lessons", generationStrategy: "sectioned", sectionCount: 2, sourceText: "Evidence informs decisions. Decision records establish an audit trail.", approvedOutline: JSON.stringify({ title: "Approved course", description: "A full course covering evidence and decision records.", discipline: "Business", design }) };
test("Saved section generation survives a provider failure and resumes only unfinished work with distinct IDs", async () => {
  const original = globalThis.fetch, key = process.env.OPENAI_API_KEY; process.env.OPENAI_API_KEY = "isolated-section-test"; let calls = 0;
  globalThis.fetch = async (_url, init) => { calls++; if (calls === 2) return new Response(JSON.stringify({ error: { message: "Simulated interruption" } }), { status: 503 });
    const body = JSON.parse(String(init?.body)), second = body.input.includes("approved section: Decision records"), outcomes = second ? [...design.outcomes].reverse() : design.outcomes;
    return Response.json({ output_text: JSON.stringify({ title: "Provider drift must not replace title", outcomes, sections: [{ title: "Generated", description: "Section", lessonHtml: "<p>A developed lesson about evidence and a documented decision.</p>", outcomeIndexes: [0], alignmentReason: "The decision requires this demonstrated skill.", sourceExcerpt: "Evidence informs decisions.", interactive: { kind: "flashcards", items: ["Evidence", "Source", "Context", "Date", "Decision"].map((prompt, index) => ({ id: String(index), prompt, answer: "Verifiable support " + prompt, choices: [], explanation: "Use verifiable support." })), order: [] } }], assessmentQuestions: [{ type: "Short answer", prompt: "Explain how evidence informs a decision.", correctAnswer: "Review reliable evidence", outcomeIndexes: [0] }] }), usage: { input_tokens: 10, output_tokens: 20 } }); };
  try {
    const id = queueCourseAi("author@example.test", input); await Promise.all([processCourseAiJob(id), processCourseAiJob(id)]);
    const row = await getRawDb().prepare("SELECT status FROM course_ai_jobs WHERE id=?").bind(id).first<{status:string}>(); assert.equal(row?.status, "queued"); assert.equal(calls, 1);
    await processCourseAiJob(id); assert.equal((await getRawDb().prepare("SELECT status FROM course_ai_jobs WHERE id=?").bind(id).first<{status:string}>())?.status, "failed");
    assert.throws(() => queueCourseAi("other@example.test", input, id), /Only your/);
    const retry = queueCourseAi("author@example.test", input, id); await processCourseAiJob(retry);
    const result = await getRawDb().prepare("SELECT status,proposal_json,request_units,input_tokens FROM course_ai_jobs WHERE id=?").bind(retry).first<{status:string;proposal_json:string;request_units:number;input_tokens:number}>();
    assert.equal(calls, 3); assert.equal(result?.status, "completed"); assert.equal(result?.request_units, 1); assert.equal(result?.input_tokens, 10);
    const proposal = JSON.parse(result!.proposal_json) as CourseAiProposal; assert.equal(proposal.draft.title, "Approved course"); assert.equal(proposal.draft.description, "A full course covering evidence and decision records."); assert.equal(proposal.draft.discipline, "Business"); assert.deepEqual(proposal.draft.design.sections, design.sections); assert.equal(new Set(proposal.draft.materials.map(m => m.id)).size, proposal.draft.materials.length);
    assert.deepEqual(proposal.draft.materials.filter(m=>m.kind==="Read").map(m=>m.outcomeIds), [["approved-evidence"], ["approved-record"]]); assert.equal(proposal.draft.activities[1].sectionId, "approved-second");
    assert.equal(proposal.sourceCoverage?.analysedCharacters, input.sourceText.length);
    const legacy = combineSectionProposals({...input,approvedOutline:JSON.stringify({title:"Old approved outline",design})},[proposal,proposal]);
    assert.match(legacy.warnings.join(" "), /did not include a full course description/i);
  } finally { globalThis.fetch = original; if (key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = key; }
});
test("A complete course saves real resource suggestions with each generated section", async () => {
  const original = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldYoutube = process.env.YOUTUBE_API_KEY;
  process.env.OPENAI_API_KEY = "isolated-section-test"; delete process.env.YOUTUBE_API_KEY;
  globalThis.fetch = async (target, init) => {
    const url = String(target);
    if (url.includes("api.openai.com")) {
      const body = JSON.parse(String(init?.body)), second = body.input.includes("approved section: Decision records");
      const title = second ? "Decision records" : "Evidence", query = second ? "decision records" : "evidence decision";
      return Response.json({ output_text: JSON.stringify({ title: "Course", outcomes: design.outcomes, sections: [{ title, description: "Develop the approved objective", lessonHtml: "<p>Introduce the subject.</p>", conceptsHtml: `<p>${"Explain the evidence and the decision in sufficient detail. ".repeat(8)}</p>`, exampleHtml: `<p>${"A worked example shows evidence and reasoning for a documented decision. ".repeat(3)}</p>`, outcomeIndexes: [second ? 1 : 0], alignmentReason: "Supports the approved outcome.", sourceExcerpt: "", activityTitle: "Practice", activityInstructions: "Explain your decision.", videoSearchQuery: query, openResourceQuery: query, interactive: { kind: "flashcards", items: ["Evidence", "Source", "Date", "Record", "Decision"].map((prompt, i) => ({ id: String(i), prompt, answer: "Verified " + prompt, choices: [], explanation: "Check the source." })), order: [] } }], assessmentQuestions: [] }), usage: { input_tokens: 10, output_tokens: 20 } });
    }
    if (url.includes("archive.org")) return Response.json({ response: { docs: [{ identifier: "evidence-decision", title: "Evidence and decision records", collection: ["mit_ocw"], licenseurl: "https://creativecommons.org/licenses/by/4.0/" }] } });
    if (url.includes("openalex.org")) return Response.json({ results: [{ id: "https://openalex.org/W1", display_name: "Evidence and decision records", type: "book", open_access: { is_oa: true, oa_url: "https://example.org/book/evidence-decision" } }] });
    if (url.includes("openstax.org")) return Response.json({ items: [] });
    throw new Error("Unexpected provider request");
  };
  try {
    const withResources = { ...input, resourceOptions: { videos: true, readings: true } };
    const id = queueCourseAi("resources@example.test", withResources);
    await processWholeCourseAiJob(id);
    const row = await getRawDb().prepare("SELECT status,proposal_json FROM course_ai_jobs WHERE id=?").bind(id).first<{status:string;proposal_json:string}>();
    assert.equal(row?.status, "completed");
    const result = JSON.parse(row!.proposal_json) as CourseAiProposal;
    assert.equal(result.draft.materials.filter(m => m.kind === "Watch").length, 2);
    assert.deepEqual(result.draft.materials.filter(m => m.kind === "Watch").map(m => m.sectionId), ["approved-first", "approved-second"]);
    assert.deepEqual(result.sectionSuggestions.map(section => section.resources?.video), ["found", "found"]);
    assert.deepEqual(result.sectionSuggestions.map(section => section.resources?.reading), ["found", "found"]);
    const saved = await getRawDb().prepare("SELECT status,phase FROM course_ai_job_sections WHERE job_id=? ORDER BY section_index").bind(id).all<{status:string;phase:string}>();
    assert.ok(saved.results.every(section => section.status === "completed" && section.phase === "completed"));
  } finally {
    globalThis.fetch = original;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldYoutube === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = oldYoutube;
  }
});
test("A retry reuses saved teaching notes when a worker stops during resource search", async () => {
  const original = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldYoutube = process.env.YOUTUBE_API_KEY;
  process.env.OPENAI_API_KEY = "isolated-section-test"; delete process.env.YOUTUBE_API_KEY;
  let providerCalls = 0, signalSearch!: () => void, releaseSearch!: () => void;
  const searchStarted = new Promise<void>(resolve => { signalSearch = resolve; });
  const searchReleased = new Promise<void>(resolve => { releaseSearch = resolve; });
  globalThis.fetch = async target => {
    if (String(target).includes("api.openai.com")) { providerCalls++; return Response.json({ output_text: JSON.stringify({ title: "Course", outcomes: design.outcomes, sections: [{ title: "Evidence", description: "Assess decision evidence", lessonHtml: "<p>A saved explanation.</p>", conceptsHtml: `<p>${"Explain evidence and reasoned decisions. ".repeat(10)}</p>`, exampleHtml: `<p>${"A worked decision illustrates the evidence. ".repeat(4)}</p>`, outcomeIndexes: [0], alignmentReason: "Develops the objective.", sourceExcerpt: "", videoSearchQuery: "evidence retrieval resilience", openResourceQuery: "evidence retrieval resilience", activityTitle: "Practice", activityInstructions: "Explain.", interactive: { kind: "flashcards", items: ["Evidence", "Source", "Date", "Record", "Decision"].map((prompt, i) => ({ id: String(i), prompt, answer: "Verified " + prompt, choices: [], explanation: "Check the source." })), order: [] } }], assessmentQuestions: [] }), usage: { input_tokens: 7, output_tokens: 11 } }); }
    if (String(target).includes("archive.org")) { signalSearch(); await searchReleased; return Response.json({ response: { docs: [{ identifier: "evidence-retry", title: "Evidence retrieval and resilience for decision making", collection: ["mit_ocw"], licenseurl: "https://creativecommons.org/licenses/by/4.0/" }] } }); }
    throw new Error("Unexpected request");
  };
  try {
    const oneSection = structuredClone(design); oneSection.sections = [oneSection.sections[0]];
    const request = { ...input, resourceOptions: { videos: true, readings: false }, approvedOutline: JSON.stringify({ title: "Approved course", design: oneSection }) };
    const id = queueCourseAi("resume-resources@example.test", request), work = processCourseAiJob(id);
    await searchStarted;
    const db = getRawDb();
    const saved = await db.prepare("SELECT phase,proposal_json FROM course_ai_job_sections WHERE job_id=?").bind(id).first<{phase:string;proposal_json:string}>();
    assert.equal(saved?.phase, "resources"); assert.match(saved!.proposal_json, /A saved explanation/);
    await db.prepare("UPDATE course_ai_jobs SET started_at=datetime('now','-15 minutes') WHERE id=?").bind(id).run();
    await recoverStaleAiJobs();
    const retry = queueCourseAi("resume-resources@example.test", request, id);
    assert.equal((await db.prepare("SELECT request_units FROM course_ai_jobs WHERE id=?").bind(retry).first<{request_units:number}>())?.request_units, 0);
    releaseSearch(); await work; await processCourseAiJob(retry);
    const result = await db.prepare("SELECT status,proposal_json FROM course_ai_jobs WHERE id=?").bind(retry).first<{status:string;proposal_json:string}>();
    assert.equal(result?.status, "completed"); assert.equal(providerCalls, 1); assert.match(result!.proposal_json, /A saved explanation/);
  } finally {
    releaseSearch(); globalThis.fetch = original;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
    if (oldYoutube === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = oldYoutube;
  }
});
test("Sectioned requests reserve every planned call before generation starts", async () => {
  await getRawDb().prepare("INSERT OR REPLACE INTO platform_settings(setting_key,setting_value) VALUES('course_ai_daily_limit','1')").run(); assert.throws(() => queueCourseAi("limited@example.test", input), /needs 2 AI calls/);
});
test("Reassembling finished saved sections does not consume another AI call", async () => {
  const db=getRawDb();
  await db.prepare("INSERT OR REPLACE INTO platform_settings(setting_key,setting_value) VALUES('course_ai_daily_limit','1'),('course_ai_institution_daily_limit','1')").run();
  await db.prepare("INSERT INTO course_ai_jobs(id,owner_email,input_json,status,request_units) VALUES('complete-sections','resume@example.test',?,'failed',2)").bind(JSON.stringify(input)).run();
  await db.prepare("INSERT INTO course_ai_job_sections(job_id,section_index,status,proposal_json) VALUES('complete-sections',0,'completed','{}'),('complete-sections',1,'completed','{}')").run();
  const retry=queueCourseAi('resume@example.test',input,'complete-sections');
  const row=await db.prepare('SELECT request_units FROM course_ai_jobs WHERE id=?').bind(retry).first<{request_units:number}>();
  assert.equal(row?.request_units,0);
});
