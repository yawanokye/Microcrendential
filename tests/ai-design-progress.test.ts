import assert from "node:assert/strict";
import test from "node:test";
import { aiJourneyView, readAiJourney, type AiJourneyJob } from "../src/lib/ai-design-progress";

const outline: AiJourneyJob = {id:"outline",mode:"idea",status:"completed",proposal:{stage:"outline",draft:{title:"Evidence"}}};
const lessons: AiJourneyJob = {id:"lessons",mode:"idea",status:"completed",outlineApproved:true,progress:{total:5,completed:5},proposal:{stage:"lessons",draft:{title:"Evidence"}}};

test("Progress follows saved AI results and never treats an outline as approved before development",()=>{
  const first=aiJourneyView({phase:"outline",jobId:"outline"},outline,true);
  assert.equal(first.next,"review");assert.equal(first.steps[1].status,"current");assert.equal(first.steps[2].status,"upcoming");
  const waiting=aiJourneyView({phase:"lessons",jobId:"lessons",outlineApproved:true},{...lessons,status:"running",progress:{total:5,completed:2}},true);
  assert.equal(waiting.steps[1].status,"complete");assert.equal(waiting.steps[2].status,"waiting");assert.match(waiting.message,/2 of 5/);
  const ready=aiJourneyView({phase:"lessons",jobId:"lessons",outlineApproved:true},lessons,true);
  assert.equal(ready.steps[2].status,"complete");assert.equal(ready.steps[3].status,"current");assert.equal(ready.next,"review");
  const legacy=aiJourneyView({phase:"lessons",jobId:"lessons"},{...lessons,outlineApproved:false},true);
  assert.equal(legacy.steps[1].status,"unrecorded");
});

test("Next actions distinguish retry, unsaved work, saved drafts and submitted courses",()=>{
  assert.equal(aiJourneyView({phase:"outline",jobId:"outline"},{...outline,status:"failed"},true).next,"requests");
  assert.equal(aiJourneyView({phase:"applied",jobId:"lessons"},lessons,true).next,"save");
  assert.equal(aiJourneyView({phase:"applied",jobId:"lessons"},lessons,false).next,"restore");
  assert.equal(aiJourneyView({phase:"saved",courseId:42},undefined,false).next,"open_course");
  assert.equal(aiJourneyView({phase:"saved",courseId:42},undefined,true).next,"course_review");
  const submitted=aiJourneyView({phase:"submitted",courseId:42,outlineApproved:true},undefined,true);
  assert.equal(submitted.steps[5].status,"complete");assert.match(submitted.message,/not the same as approval/i);
});

test("Improving a draft does not invent an outline approval, and invalid saved progress is ignored",()=>{
  const improvement=aiJourneyView({phase:"lessons",mode:"improve"},{...lessons,mode:"improve",outlineApproved:false},true);
  assert.equal(improvement.steps[1].status,"skipped");
  assert.equal(readAiJourney({phase:"unknown"}),null);
  assert.deepEqual(readAiJourney({phase:"saved",courseId:"other account"}),{phase:"saved",jobId:undefined,agentId:undefined,mode:undefined,title:undefined,outlineApproved:false,separate:false,courseId:null,revisionId:null});
});
