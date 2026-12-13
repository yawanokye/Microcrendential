import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { defaultCourseDesign } from "../src/lib/course-design";
import { prepareCourseRedesign, assertRedesignOutline, assertRedesignTarget } from "../src/lib/course-redesign";
import { mergeAiDraft, type StudioAiSnapshot } from "../src/lib/ai-draft-merge";
import { approvedCourseOutline } from "../src/lib/course-ai-sections";
import { queueCourseAi, processWholeCourseAiJob } from "../src/lib/course-ai-jobs";
import { getRawDb } from "../src/db/raw";
import type { CourseAiProposal, GenerateInput } from "../src/lib/course-ai";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "ucc-redesign-tests-"));
process.env.SQLITE_PATH = join(process.env.DATA_DIR, "test.sqlite");

function existingCourse(): StudioAiSnapshot {
  const design = defaultCourseDesign();
  design.priceGhs = 275; design.certificateFeeGhs = 95; design.originatingUnit = "Private unit";
  design.sections = [
    {id:"first",title:"Decision evidence",description:"Assess information for decisions"},
    {id:"second",title:"Decision evidence",description:"Document a decision and its reasoning"},
  ];
  design.outcomes = [{id:"outcome",statement:"Explain how evidence supports a workplace decision.",skill:"Reasoning",assessmentMethod:"Scenario"}];
  return {title:"Existing decisions course",code:"UCC-EXISTING",description:"A saved course for workplace decisions.",discipline:"Business",design,
    materials:[{id:"old-first",title:"First original lesson",kind:"Read",source:"Author",sectionId:"first",plainText:"Original first lesson."},{id:"old-second",title:"Second original lesson",kind:"Read",source:"Author",sectionId:"second",plainText:"Existing decision record teaching text."}],
    activities:[{id:"existing-activity",kind:"inline",title:"Original activity",instructions:"Complete it.",materialId:"old-second",required:true,passMark:70,attemptsAllowed:2}],
    assessmentModes:["Approved assessment"],assessmentConfig:{passMark:80,attempts:"3",questions:[{id:"approved",approved:true,correctAnswer:"private answer"}],questionFiles:[{key:"assessment-private"}]},gateRequired:true,questionLimit:5,certificateEnabled:true};
}

test("Redesign uses only the selected teaching material and keeps sensitive settings out of the request", () => {
  const course=existingCourse(), original=structuredClone(course);
  const request=prepareCourseRedesign(course,["second"],["outcome"]);
  const combined=JSON.stringify(request);
  assert.match(combined,/Existing decision record teaching text/);
  assert.doesNotMatch(combined,/Original first lesson|private answer|assessment-private|Private unit/);
  assert.ok(!("priceGhs" in request.approvedOutline.design));
  assert.deepEqual(request.approvedOutline.design.sections.map(section=>section.id),["second"]);
  assert.ok(request.sourceSpans.every(span=>request.sourceText.slice(span.start,span.end).length > 0));
  assert.deepEqual(course,original);
  assert.throws(()=>prepareCourseRedesign(course,[],["outcome"]),/Select between 1 and 12/);
  assert.throws(()=>prepareCourseRedesign(course,["second"],[]),/Select between 1 and 8/);
  assert.doesNotThrow(()=>assertRedesignTarget("ucc-existing","UCC-EXISTING"));
  assert.throws(()=>assertRedesignTarget("UCC-EXISTING","OTHER"),/Open that course/);
});

test("A saved-course redesign generates one selected section and preserves the original course", async () => {
  const course=existingCourse(), before=structuredClone(course), prepared=prepareCourseRedesign(course,["second"],["outcome"]);
  const input: GenerateInput={mode:"improve",provider:"openai",stage:"lessons",generationStrategy:"sectioned",sectionCount:1,targetCourseCode:course.code,preferredTitle:course.title,sourceText:prepared.sourceText,sourceSpans:prepared.sourceSpans,approvedOutline:JSON.stringify(prepared.approvedOutline),resourceOptions:{videos:true,readings:false}};
  assert.equal(approvedCourseOutline(input).design.outcomes.length,1);
  const originalFetch=globalThis.fetch,oldKey=process.env.OPENAI_API_KEY,oldYoutube=process.env.YOUTUBE_API_KEY;
  process.env.OPENAI_API_KEY="isolated-redesign-test";delete process.env.YOUTUBE_API_KEY;
  let calls=0;
  globalThis.fetch=async (target,init)=>{
    if(String(target).includes("api.openai.com")) {
      calls++;const body=JSON.parse(String(init?.body));assert.match(body.input,/Existing decision record teaching text/);assert.doesNotMatch(body.input,/private answer/);
      return Response.json({output_text:JSON.stringify({title:course.title,outcomes:course.design.outcomes,sections:[{title:"Decision evidence",description:"Document a decision",lessonHtml:"<p>Teaching introduction.</p>",conceptsHtml:`<p>${"Evidence must be evaluated before decisions are documented. ".repeat(10)}</p>`,exampleHtml:`<p>${"A decision record explains the evidence and reasoning. ".repeat(4)}</p>`,outcomeIndexes:[0],alignmentReason:"Explains the evidence used in a decision.",sourceExcerpt:"Existing decision record teaching text.",activityTitle:"Practice decision records",activityInstructions:"Explain a decision.",videoSearchQuery:"decision evidence",openResourceQuery:"decision evidence",interactive:{kind:"flashcards",items:["Evidence","Source","Date","Record","Decision"].map((prompt,i)=>({id:String(i),prompt,choices:[],answer:"Verified "+prompt,explanation:"Check the source."})),order:[]}}],assessmentQuestions:[{type:"Short answer",prompt:"Explain how evidence supports a decision.",correctAnswer:"Use verifiable evidence",outcomeIndexes:[0]}]}),usage:{input_tokens:10,output_tokens:20}});
    }
    if(String(target).includes("archive.org")) return Response.json({response:{docs:[{identifier:"decision-evidence",title:"Decision evidence for workplace decisions",collection:["mit_ocw"],licenseurl:"https://creativecommons.org/licenses/by/4.0/"}]}});
    throw new Error(`Unexpected request ${String(target)}`);
  };
  try {
    const id=queueCourseAi("redesign@example.test",input);await processWholeCourseAiJob(id);
    const row=await getRawDb().prepare("SELECT status,proposal_json,request_units FROM course_ai_jobs WHERE id=?").bind(id).first<{status:string;proposal_json:string;request_units:number}>();
    assert.equal(row?.status,"completed");assert.equal(row?.request_units,1);assert.equal(calls,1);
    const proposal=JSON.parse(row!.proposal_json) as CourseAiProposal;
    assert.equal(proposal.targetCourseCode,course.code);assert.deepEqual(proposal.draft.design.sections.map(section=>section.id),["second"]);
    assert.doesNotThrow(()=>assertRedesignOutline(proposal.draft.design,course.design));
    const changed=structuredClone(course.design);changed.sections[1].title="A different section";
    assert.throws(()=>assertRedesignOutline(proposal.draft.design,changed),/changed since this request/);
    assert.equal(proposal.sectionSuggestions[0].resources?.video,"found");
    assert.ok(proposal.draft.materials.some(material=>material.kind==="Watch"));
    const updated=mergeAiDraft(course,proposal.draft,{overview:false,materials:true,activities:true,questions:true});
    assert.deepEqual(course,before);assert.equal(updated.code,course.code);assert.equal(updated.design.priceGhs,275);assert.equal(updated.design.certificateFeeGhs,95);
    assert.deepEqual(updated.activities[0],course.activities[0]);assert.deepEqual(updated.assessmentConfig.questions[0],course.assessmentConfig.questions[0]);
    assert.ok(updated.materials.slice(2).every(material=>material.sectionId==="second"));
    assert.ok(updated.activities.slice(1).every(activity=>activity.sectionId==="second"));
  } finally {
    globalThis.fetch=originalFetch;
    if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;
    if(oldYoutube===undefined)delete process.env.YOUTUBE_API_KEY;else process.env.YOUTUBE_API_KEY=oldYoutube;
  }
});
