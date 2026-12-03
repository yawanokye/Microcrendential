import assert from "node:assert/strict";
import test from "node:test";
import { accessibilityReviewItems, materialAccessibilityIssues } from "../src/lib/course-accessibility";
import { defaultCourseDesign, evaluateCourseQuality, type CourseMaterialRecord } from "../src/lib/course-design";

const reading: CourseMaterialRecord = {id:"read-1",title:"Evidence",kind:"Read",source:"Author",sectionId:"section-1",accessibilityChecked:true};

test("Accessibility notes identify the precise missing review and transcript requirements",()=>{
  assert.deepEqual(materialAccessibilityIssues(reading),[]);
  assert.deepEqual(materialAccessibilityIssues({...reading,accessibilityChecked:false}).map(issue=>issue.code),["review"]);
  assert.deepEqual(materialAccessibilityIssues({...reading,kind:"Watch",transcript:"   ",transcriptPublished:true}).map(issue=>issue.code),["transcript"]);
  assert.deepEqual(materialAccessibilityIssues({...reading,kind:"Watch",transcript:"Reviewed words",transcriptPublished:false}).map(issue=>issue.code),["publish"]);
  assert.deepEqual(materialAccessibilityIssues({...reading,kind:"Watch",transcript:"Reviewed words",transcriptPublished:true}),[]);
});

test("The list identifies duplicate titles and unassigned blocks without hiding any missing item",()=>{
  const sections=defaultCourseDesign().sections;
  const materials=[{...reading,accessibilityChecked:false},{...reading,id:"read-2",accessibilityChecked:false},{...reading,id:"orphan",sectionId:undefined,accessibilityChecked:false}];
  const items=accessibilityReviewItems(materials,sections);
  assert.deepEqual(items.map(item=>item.index),[0,1,2]);
  assert.deepEqual(items.map(item=>[item.position,item.total]),[[1,2],[2,2],[1,1]]);
  assert.equal(items[2].sectionTitle,"Section not assigned");
});

test("The same accessibility requirements determine publication readiness",()=>{
  const design=defaultCourseDesign();
  const video={...reading,id:"video",kind:"Watch",transcript:"Reviewed transcript",transcriptPublished:false};
  const accessible=(materials:CourseMaterialRecord[])=>evaluateCourseQuality({design,materials,questionCount:1}).checks.find(check=>check.id==="accessible")?.passed;
  assert.equal(accessible([reading,video]),false);
  assert.equal(accessible([reading,{...video,transcriptPublished:true}]),true);
  assert.equal(accessible([reading,{...video,transcriptPublished:true,transcript:"  "}]),false);
});
