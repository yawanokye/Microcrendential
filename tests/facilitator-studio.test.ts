import assert from "node:assert/strict";
import test from "node:test";
import { normalizePlan,type RawPlan } from "../src/lib/course-ai";
import { matchingStudioLessons,mergeAiDraft,type StudioAiSnapshot } from "../src/lib/ai-draft-merge";
import { defaultCourseDesign,evaluateCourseQuality } from "../src/lib/course-design";
import { gradeInteractive,interactiveIssues,learnerInteractive,type InteractiveActivity } from "../src/lib/interactive-activities";
import { ensureStructuredLearningActivities } from "../src/lib/structured-learning-activities";
import { prepareProposalMarking, proposedActivityMarkingIssue, proposedQuestionMarkingIssue } from "../src/lib/marking-review";
import { learnerSafeAssessmentConfig, type AssessmentQuestionRecord } from "../src/lib/assessment-policy";
const plan:RawPlan={title:"Responsible procurement decisions",discipline:"Business",description:"A practical course for procurement officers to examine evidence and make responsible procurement decisions.",intendedAudience:"Ghanaian procurement officers",prerequisites:"Basic procurement experience",accessibilityStatement:"Readable text and keyboard controls",category:"professional",deliveryPattern:"asynchronous",level:"applied",language:"English",expectedHours:8,objectives:["Evaluate evidence","Apply procurement principles"],skills:["Evidence appraisal"],outcomes:[{statement:"Evaluate procurement evidence.",skill:"Appraisal",assessmentMethod:"Case analysis"},{statement:"Apply procurement rules.",skill:"Application",assessmentMethod:"Quiz"}],sections:[{title:"Evidence",description:"Review evidence",lessonHtml:"<h2>Evidence</h2><p>Verify the source before deciding.</p>",estimatedMinutes:10,activityTitle:"Evidence check",activityInstructions:"Complete this check",videoSearchQuery:"procurement evidence",openResourceQuery:"procurement evidence",outcomeIndexes:[1,999,-1],alignmentReason:"The lesson demonstrates how procurement rules guide evidence verification.",sourceExcerpt:"Verify the source before deciding."},{title:"Rules",description:"Apply the rules",lessonHtml:"<p>Apply the published criteria.</p>",estimatedMinutes:10,activityTitle:"Rule check",activityInstructions:"Compare decisions",videoSearchQuery:"rules",openResourceQuery:"rules"}],assessmentQuestions:[{type:"Multiple choice",prompt:"Which action comes first?",options:["Verify evidence","Guess","Copy","Ignore"],correctAnswer:"Invalid answer",points:1,scheme:"One mark for correct response",feedbackCorrect:"Check reliable evidence",feedbackIncorrect:"Review evidence",learnerAdvice:"Verify the source",outcomeIndexes:[-1,42]}],warnings:[]};
const proposal=()=>normalizePlan({plan:structuredClone(plan),provider:"openai",model:"test",usage:{inputTokens:10,outputTokens:20}},{mode:"idea",provider:"openai",sourceText:"Verify the source before deciding.",sectionCount:2});
test("Invalid AI answer and unsupported outcome links remain unresolved for facilitator correction",()=>{const p=proposal();assert.equal(p.draft.assessmentConfig.questions[0].correctAnswer,"");assert.deepEqual(p.draft.assessmentConfig.questions[0].outcomeIds,[]);assert.deepEqual(p.draft.materials[0].outcomeIds,["ai-outcome-2"]);assert.deepEqual(p.draft.materials.find(material=>material.sectionId===p.draft.design.sections[1].id)?.outcomeIds,[]);assert.equal(p.draft.materials[0].alignmentConfirmed,false);assert.ok(p.warnings.some(w=>w.includes("did not match")));});
test("Source support is shown only for an exact verified excerpt",()=>{const p=proposal();assert.equal(p.draft.materials[0].sourceExcerpt,"Verify the source before deciding.");assert.equal(p.draft.materials[0].source,"AI-assisted draft");const raw=structuredClone(plan);raw.sections[0].sourceExcerpt="Invented source claim";const result=normalizePlan({plan:raw,provider:"openai",model:"test",usage:{inputTokens:0,outputTokens:0}},{mode:"idea",provider:"openai",sourceText:"Real source",sectionCount:2});assert.equal(result.draft.materials[0].sourceExcerpt,undefined);});
test("Outline and unconfirmed AI content prevent publication",()=>{const p=normalizePlan({plan:structuredClone(plan),provider:"openai",model:"test",usage:{inputTokens:0,outputTokens:0}},{mode:"idea",stage:"outline",provider:"openai",sourceText:"Real source",sectionCount:2});assert.ok(p.draft.materials.every(m=>m.developmentPending));const q=evaluateCourseQuality({title:p.draft.title,description:p.draft.description,design:p.draft.design,materials:p.draft.materials,questionCount:1});assert.equal(q.checks.find(c=>c.id==="ai-review")?.passed,false);});
test("An undeveloped AI lesson and missing practice are clearly flagged",()=>{const raw=structuredClone(plan);raw.sections[0].lessonHtml="<p>Short placeholder.</p>";raw.sections[0].interactive=undefined;const p=normalizePlan({plan:raw,provider:"openai",model:"test",usage:{inputTokens:0,outputTokens:0}},{mode:"idea",stage:"lessons",provider:"openai",sourceText:"A course synopsis",sectionCount:2});assert.equal(p.draft.materials[0].developmentPending,true);assert.match(p.warnings.join(" "),/lesson is too short or missing/i);assert.match(p.warnings.join(" "),/interactive practice needs attention/i);});
test("Written AI activities and essays retain task-specific rubrics without adding them to learner materials",()=>{
  const raw=structuredClone(plan);
  const activityRubric="Choose an appropriate procurement criterion: 40 marks. Support the decision with evidence: 60 marks.";
  const essayRubric="Identify the relevant rule: 4 marks. Explain its effect on the decision: 6 marks.";
  raw.sections[0].activityRubric=activityRubric;
  raw.assessmentQuestions=[{...raw.assessmentQuestions[0],type:"Essay",options:[],points:10,prompt:"How should the committee check the evidence before deciding?",scheme:essayRubric,correctAnswer:"Check the original source and apply the published criteria.",outcomeIndexes:[0]}];
  const p=normalizePlan({plan:raw,provider:"openai",model:"test",usage:{inputTokens:0,outputTokens:0}},{mode:"idea",stage:"lessons",provider:"openai",sourceText:"Course synopsis",sectionCount:2});
  const activity=p.draft.activities.find(item=>item.rubric===activityRubric)!;
  assert.equal(activity.materialId,"ai-lesson-1");
  assert.equal(activity.sectionId,p.draft.materials[0].sectionId);
  assert.deepEqual(p.draft.materials.map(material=>material.kind),["Read","Read"]);
  assert.equal(proposedActivityMarkingIssue(activity),"");
  assert.ok(p.draft.materials.every(material=>!material.readableHtml?.includes(activityRubric)));
  const question=p.draft.assessmentConfig.questions[0] as AssessmentQuestionRecord;
  assert.equal(question.scheme,essayRubric);
  assert.equal(question.responseEntryMode,"type");
  assert.equal(proposedQuestionMarkingIssue(question),"");
  const learner=learnerSafeAssessmentConfig({questions:[{...question,approved:true,previewed:true}]});
  assert.equal(learner.questions.length,1);
  assert.ok(!JSON.stringify(learner).includes(essayRubric));
  assert.match(proposedQuestionMarkingIssue({...question,scheme:"Award marks for accurate explanation, application and evidence."}),/marking rubric/i);
  const oldBlock={...p.draft.materials[0],id:"ai-activity-1",title:activity.title,plainText:activity.instructions,kind:"Activity",source:"AI-assisted activity draft"};
  const oldProposal={...p,draft:{...p.draft,materials:[...p.draft.materials,oldBlock],activities:[]}};
  const legacy=prepareProposalMarking(oldProposal);
  assert.equal(legacy.draft.activities.length,1);
  assert.match(proposedActivityMarkingIssue(legacy.draft.activities[0]),/marking rubric/i);
  const previous={...activity,id:"legacy-task",materialId:"missing-old-block"};
  const recovered=prepareProposalMarking({...oldProposal,draft:{...oldProposal.draft,activities:[previous]}});
  assert.deepEqual(recovered.draft.activities,[{...previous,materialId:"ai-activity-1"}]);
});
test("Selective AI improvement preserves course fees, governance, certificate, identity and previous approvals",()=>{const d=defaultCourseDesign();d.priceGhs=200;d.certificateFeeGhs=80;d.originatingUnit="CoDE";const current:StudioAiSnapshot={title:"Current title",code:"UCC-EXISTING",description:"Current description",discipline:"Education",design:d,materials:[{id:"existing",title:"Original",kind:"Read",source:"Author",sectionId:d.sections[0].id,outcomeIds:[d.outcomes[0].id]}],activities:[{id:"original-activity",kind:"inline",title:"Original",instructions:"Do the work",materialId:"existing",required:true,passMark:70,attemptsAllowed:4}],assessmentModes:["Human final"],assessmentConfig:{passMark:80,attempts:"5",questionFiles:[{key:"original"}],questions:[{id:"approved-original",approved:true,previewed:true}]},gateRequired:false,questionLimit:10,certificateEnabled:false};const before=structuredClone(current);const result=mergeAiDraft(current,proposal().draft,{overview:false,materials:true,activities:true,questions:true});assert.deepEqual(current,before);assert.equal(result.code,current.code);assert.equal(result.title,current.title);assert.equal(result.design.priceGhs,200);assert.equal(result.design.certificateFeeGhs,80);assert.deepEqual(result.design.certificate,current.design.certificate);assert.equal(result.design.originatingUnit,"CoDE");assert.deepEqual(result.activities[0],current.activities[0]);assert.deepEqual(result.assessmentConfig.questions[0],current.assessmentConfig.questions[0]);assert.equal(result.assessmentConfig.questions[1].approved,false);assert.equal(result.assessmentConfig.passMark,80);assert.equal(result.assessmentConfig.attempts,"5");assert.deepEqual(result.assessmentConfig.questionFiles,current.assessmentConfig.questionFiles);assert.equal(result.gateRequired,false);assert.equal(result.certificateEnabled,false);assert.ok(result.materials.slice(1).every(m=>result.design.sections.some(s=>s.id===m.sectionId)));});
const quiz:InteractiveActivity={kind:"knowledge_check",items:[{id:"a",prompt:"What supports decisions?",choices:["Evidence","Guesswork"],answer:"Evidence",explanation:"Use verifiable evidence."},{id:"b",prompt:"What is the next step?",choices:["Review","Ignore"],answer:"Review",explanation:"Review the relevant criteria."}]};
test("Knowledge checks and decision scenarios grade against retained keys, ignoring client mark fields",()=>{for(const kind of ["knowledge_check","scenario"] as const){const a={...quiz,kind};assert.deepEqual(interactiveIssues(a),[]);const grade=gradeInteractive(a,{selections:{a:"Evidence",b:"Ignore"},mark:100,passed:true},100);assert.equal(grade.mark,50);assert.ok(grade.feedback);const safe=learnerInteractive(a);assert.ok(safe.items.every(i=>!i.answer&&!i.explanation));assert.equal(safe.order,undefined);}});
test("Matching, sequencing and flashcards use explicit server completion evidence",()=>{const pairs:InteractiveActivity={kind:"matching",items:quiz.items.map(i=>({...i,choices:[]}))};assert.equal(gradeInteractive(pairs,{selections:{a:"Evidence",b:"Review"}},100).mark,100);assert.deepEqual(learnerInteractive(pairs).items[0].choices,["Evidence","Review"]);const sequence:InteractiveActivity={kind:"sequencing",items:quiz.items,order:["b","a"]};assert.equal(gradeInteractive(sequence,{order:["b","a"]},100).mark,100);assert.equal(gradeInteractive(sequence,{order:["b","b"]},100).mark,0);assert.equal(learnerInteractive(sequence).order,undefined);const cards:InteractiveActivity={kind:"flashcards",items:quiz.items};assert.equal(gradeInteractive(cards,{reviewed:["a","a"]},100).mark,50);assert.equal(gradeInteractive(cards,{reviewed:["a","b"]},100).mark,100);assert.equal(learnerInteractive(cards).items[0].answer,"Evidence");});
test("Invalid interactive keys block publication and cannot consume a learner attempt",()=>{const invalid={...quiz,items:quiz.items.map(i=>({...i,answer:"Not an option"}))};assert.ok(interactiveIssues(invalid).length);assert.throws(()=>gradeInteractive(invalid,{selections:{}},100));const activity=ensureStructuredLearningActivities([],[{id:"a",kind:"inline",interactive:quiz,gradingMode:"ai_auto",required:false}])[0];assert.equal(activity.gradingMode,"rule");assert.deepEqual(activity.interactive,quiz);});

test("Learner sequencing data does not expose the correct authoring array order",()=>{
  const activity:InteractiveActivity={kind:"sequencing",items:[{id:"x",prompt:"Verify evidence",choices:[]},{id:"y",prompt:"Apply criteria",choices:[]}],order:["x","y"]};
  const redacted=learnerInteractive(activity);
  assert.deepEqual(redacted.items.map(i=>i.id),["y","x"]);
  assert.equal(redacted.order,undefined);
  assert.deepEqual(activity.items.map(i=>i.id),["x","y"]);
  assert.equal(gradeInteractive(activity,{order:["x","y"]},100).mark,100);
});

test("Reapplying a saved AI proposal keeps one copy of each lesson and preserves approved work", () => {
  const draft=proposal().draft;
  const selected={overview:false,materials:true,activities:true,questions:true};
  const current:StudioAiSnapshot={...draft,materials:[],activities:[],assessmentConfig:{...draft.assessmentConfig,questions:[]}};
  const saved=mergeAiDraft(current,draft,selected);
  const original=saved.materials[0];
  original.accessibilityChecked=true;
  original.plainText="The facilitator added a local teaching example.";
  const activity={id:"kept-activity",kind:"inline" as const,materialId:original.id,sectionId:original.sectionId,
    title:"Submit a reflection",instructions:"Explain how you checked your conclusion",required:true,passMark:70,attemptsAllowed:2};
  saved.activities=[...saved.activities.filter(item=>item.materialId!==original.id),activity];
  saved.assessmentConfig.questions[0].approved=true;
  for(let attempt=0;attempt<4;attempt++) {
    const repeated=mergeAiDraft(saved,draft,selected);
    assert.deepEqual(repeated,saved);
  }
  const renamedId=structuredClone(draft);
  const lesson=renamedId.materials[0];
  const intendedSection=renamedId.design.sections.find(s=>s.id===lesson.sectionId)!;
  const priorSectionId=intendedSection.id;
  intendedSection.id="regenerated-section-id";
  intendedSection.title=intendedSection.title.toUpperCase();
  for(const material of renamedId.materials) if(material.sectionId===priorSectionId) material.sectionId=intendedSection.id;
  lesson.title=`  ${lesson.title.toUpperCase()}  `;
  assert.equal(matchingStudioLessons(saved,renamedId).get(lesson.id!)?.[0].id,original.id);
  const result=mergeAiDraft(saved,renamedId,{...selected,activities:false});
  assert.equal(result.materials.length,saved.materials.length);
  assert.deepEqual(result.materials[0],original);
});

test("An explicit lesson update keeps its ID and linked evidence; repeated saved copies stay untouched", () => {
  const draft=proposal().draft;
  const lesson=draft.materials[0];
  const previouslySaved={...lesson,id:"saved-lesson",readableHtml:"<p>Original teaching.</p>",inlineAssetKeys:["figure"],fileKey:"supporting-notes",accessibilityChecked:true};
  const existingActivity={id:"saved-upload",kind:"inline" as const,materialId:previouslySaved.id,sectionId:lesson.sectionId,
    title:"Upload worked example",instructions:"Upload your example",required:true,passMark:70,attemptsAllowed:3};
  const current:StudioAiSnapshot={...draft,design:structuredClone(draft.design),materials:[previouslySaved],activities:[existingActivity]};
  const fresh={...draft,materials:[{...lesson,readableHtml:"<p>Revised teaching with an example.</p>",plainText:"Revised teaching with an example.",developmentPending:false,alignmentConfirmed:true}]};
  const changes={overview:false,materials:true,activities:true,questions:false};
  const option={replaceLessons:{[lesson.id!]:previouslySaved.id}};
  const revised=mergeAiDraft(current,fresh,changes,option);
  assert.equal(revised.materials.length,1);
  assert.equal(revised.materials[0].id,"saved-lesson");
  assert.equal(revised.materials[0].plainText,"Revised teaching with an example.");
  assert.deepEqual(revised.materials[0].inlineAssetKeys,["figure"]);
  assert.equal(revised.materials[0].fileKey,"supporting-notes");
  assert.equal(revised.materials[0].accessibilityChecked,false);
  assert.deepEqual(revised.activities,[existingActivity]);
  assert.deepEqual(mergeAiDraft(current,fresh,changes),current);
  const duplicates={...current,materials:[previouslySaved,{...previouslySaved,id:"another-copy"}]};
  assert.deepEqual(mergeAiDraft(duplicates,fresh,changes,option),duplicates);
  const otherSection=draft.design.sections.find(section=>section.id!==lesson.sectionId)!;
  const second={...fresh,materials:[{...fresh.materials[0],sectionId:otherSection.id}]};
  const added=mergeAiDraft(current,second,{...changes,activities:false});
  assert.equal(added.materials.length,2);
  assert.equal(added.materials[1].sectionId,otherSection.id);
});
