import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHmac } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

const project=resolve(process.env.TEST_PRODUCTION_PROJECT||'.');
const directory=mkdtempSync(join(tmpdir(),'ucc-browser-test-agent-'));
const port=Number(process.env.TEST_PORT||3115),origin=`http://127.0.0.1:${port}`,secret='isolated-course-agent-test';
const preload=join(directory,'mock-provider.mjs'),capture=join(directory,'provider-request.json');
writeFileSync(preload, `import { writeFileSync } from 'node:fs';
const original=globalThis.fetch;
let failedOnce=false;
globalThis.fetch=async (url,options)=>{
  if(String(url)==='https://api.openai.com/v1/responses'){
    writeFileSync(process.env.AGENT_TEST_CAPTURE,String(options.body));
    const invalid=String(options.body).includes('invalid-format-request')&&!failedOnce;
    if(invalid)failedOnce=true;
    const request=JSON.parse(String(options.body));
    const question=(prompt,correctAnswer)=>({type:'Multiple choice',prompt,options:['Check the original record','Rely on an assumption'],correctAnswer,points:2,scheme:'Award two marks for the verified source.',feedbackCorrect:'The original record can be checked.',feedbackIncorrect:'Check independent evidence.',learnerAdvice:'Compare the provenance of both sources.',outcomeIndexes:[0]});
    const output=request.text.format.name==='assessment_questions'?{assessmentQuestions:[question('Which is the original question?','Check the original record'),question('Which source should a procurement officer verify first?','Check the original record'),question('What should support the selection of a supplier?','A missing option')],warnings:[]}:request.input.includes('SOURCE-BASED READING')?{title:'Evidence decisions',outcomes:[{statement:'Evaluate evidence for procurement decisions.',skill:'Appraisal',assessmentMethod:'Case'}],sections:[{title:'Evidence',description:'Evaluate the source of evidence.',lessonHtml:'<p>Review the reliability of evidence before deciding.</p>',activityTitle:'Practice',activityInstructions:'Review evidence.',videoSearchQuery:'evidence',openResourceQuery:'evidence',outcomeIndexes:[0],alignmentReason:'Evidence review supports the outcome.',sourceExcerpt:'Document evidence supports transparent decisions.'}],assessmentQuestions:[]}:{reply:'What skills should the participants demonstrate?',title:'Ghana procurement practice',idea:'Practical procurement for officers in Ghana.',audience:'Procurement officers',goals:'Evaluate evidence',level:'applied',durationHours:invalid?'twenty-four':24,deliveryMode:'asynchronous',awardType:'CPD',sectionCount:4,recommendations:Array.from({length:12},(_,index)=>\`Suggestion \${index+1}\`)};
    return Response.json({output_text:JSON.stringify(output),usage:{input_tokens:20,output_tokens:30}});
  }
  return original(url,options);
};`);
const env={...process.env,DATA_DIR:directory,SQLITE_PATH:join(directory,'test.sqlite'),AUTH_SECRET:secret,NODE_ENV:'production',DEMONSTRATION_FULL_FUNCTIONALITY:'true',NEXT_PUBLIC_APP_URL:origin,AUTO_BACKUP_ENABLED:'false',PORT:String(port),HOSTNAME:'127.0.0.1'};
for(const key of Object.keys(env))if(/^(OPENAI_|GOOGLE_|RESEND_|GMAIL_|SMTP_)/.test(key)||key==='SUPPORT_EMAIL')delete env[key];
execFileSync(process.execPath,['--import','tsx','scripts/seed-native-test.ts'],{env,stdio:'pipe'});
env.OPENAI_API_KEY='isolated-mock-only';env.AGENT_TEST_CAPTURE=capture;env.NODE_OPTIONS=`--import=${pathToFileURL(preload).href}`;
cpSync(join(project,'public'),join(project,'.next/standalone/public'),{recursive:true});
cpSync(join(project,'.next/static'),join(project,'.next/standalone/.next/static'),{recursive:true});
const server=spawn(process.execPath,[join(project,'.next/standalone/server.js')],{env,stdio:['ignore','pipe','pipe']});
let logs='';server.stdout.on('data',data=>logs+=data);server.stderr.on('data',data=>logs+=data);
const cookie=name=>{const body=Buffer.from(JSON.stringify({email:`${name}@example.test`,fullName:`Test ${name}`,expiresAt:Date.now()+3600000,version:3,sessionVersion:1})).toString('base64url');return `${body}.${createHmac('sha256',secret).update(body).digest('base64url')}`;};
async function api(name,path,body,method='POST',requestOrigin=origin){const response=await fetch(origin+path,{method:body?method:'GET',headers:{cookie:`ucc_render_session=${cookie(name)}`,origin:requestOrigin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {response,data:await response.json()};}
const checks=[];
const summary={title:'Procurement course',description:'Practical decision-making',audience:'Officers',outcomes:['Evaluate evidence'],sections:[{title:'Evidence',description:'Assess sources',learningBlocks:2}],activityCount:1,assessmentQuestionCount:1};
const request={provider:'auto',messages:[{role:'user',content:'Help me plan a CPD course for procurement officers in Ghana.'}],summary};
try {
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/api/health/live')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(ready,'production server starts');
  let result=await api('learner','/api/course-ai/agent',request);assert.equal(result.response.status,403);
  result=await api('owner','/api/course-ai/agent',request,'POST','https://example.invalid');assert.equal(result.response.status,403);
  result=await api('owner','/api/course-ai/agent',{...request,summary:{...summary,learnerEmail:'private@example.test'}});assert.equal(result.response.status,400);
  checks.push('Agent requests enforce facilitator access, origin checks and the summary privacy boundary');
  const before=(await api('owner','/api/courses?code=E2E-NATIVE')).data;
  result=await api('owner','/api/courses',{code:'E2E-NATIVE',title:'Another course',discipline:'Education'});assert.equal(result.response.status,409);assert.equal(result.data.errorCode,'COURSE_CODE_IN_USE');
  assert.deepEqual((await api('owner','/api/courses?code=E2E-NATIVE')).data,before);
  checks.push('A duplicate course code returns a specific conflict without changing the saved course');
  result=await api('owner','/api/course-ai/jobs');assert.equal(result.data.dailyLimit,null);assert.equal(result.data.institutionDailyLimit,null);
  result=await api('owner','/api/course-ai/jobs',{dailyLimit:null},'PATCH');assert.equal(result.response.status,403);
  result=await api('admin','/api/course-ai/jobs',{dailyLimit:0},'PATCH');assert.equal(result.response.status,400);
  result=await api('admin','/api/course-ai/jobs',{institutionDailyLimit:100},'PATCH');assert.equal(result.response.status,200);assert.equal(result.data.dailyLimit,null);
  result=await api('admin','/api/course-ai/jobs',{dailyLimit:3},'PATCH');assert.equal(result.response.status,200);assert.equal(result.data.institutionDailyLimit,100);
  result=await api('owner','/api/course-ai/agent',request);assert.equal(result.response.status,202,JSON.stringify(result.data));const id=result.data.job.id;
  let job;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');job=list.data.jobs.find(item=>item.id===id);if(job?.status==='completed'||job?.status==='failed')break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(job?.status,'completed',job?.error);assert.equal(job.proposal.reply.awardType,'CPD');assert.equal(job.proposal.reply.recommendations.length,12);assert.equal(job.agentMessages[0].content,request.messages[0].content);
  const providerRequest=JSON.parse(readFileSync(capture,'utf8'));assert.equal(providerRequest.text.format.name,'course_agent');assert.match(providerRequest.input,/procurement officers/i);
  checks.push('A saved conversation accepts and retains all 12 suggestions from a simulated provider');
  const conversations=await api('owner','/api/course-ai/jobs?view=agent');assert.ok(conversations.data.jobs.some(item=>item.id===id));assert.ok(conversations.data.jobs.every(item=>item.mode==='agent'));
  const privateConversations=await api('outsider','/api/course-ai/jobs?view=agent');assert.ok(!privateConversations.data.jobs.some(item=>item.id===id));
  result=await api('outsider','/api/course-ai/jobs');assert.ok(!result.data.jobs.some(item=>item.id===id));
  const proposals=await api('owner','/api/course-ai/jobs?view=course-proposals');
  assert.ok(proposals.data.jobs.some(item=>item.id==='simulated-outline'));
  assert.ok(proposals.data.jobs.some(item=>item.id==='simulated-lessons'));
  assert.ok(!proposals.data.jobs.some(item=>item.mode==='agent'));
  const otherProposals=await api('outsider','/api/course-ai/jobs?view=course-proposals');
  assert.ok(!otherProposals.data.jobs.some(item=>item.id==='simulated-lessons'));
  checks.push('The studio lists the owner’s saved course proposals separately from conversations');
  const invalidRequest={...request,messages:[{role:'user',content:'invalid-format-request'}]};result=await api('owner','/api/course-ai/agent',invalidRequest);assert.equal(result.response.status,202);const invalidId=result.data.job.id;
  let invalidJob;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');invalidJob=list.data.jobs.find(item=>item.id===invalidId);if(invalidJob?.status==='completed'||invalidJob?.status==='failed')break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(invalidJob?.status,'failed');assert.match(invalidJob.error,/request is saved.*Retry/i);assert.doesNotMatch(invalidJob.error,/origin|too_big|\"path\"/);
  result=await api('owner','/api/course-ai/jobs',{id:invalidId});assert.equal(result.response.status,202);const retryId=result.data.job.id;
  let retryJob;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');retryJob=list.data.jobs.find(item=>item.id===retryId);if(retryJob?.status==='completed'||retryJob?.status==='failed')break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(retryJob?.status,'completed',retryJob?.error);assert.equal(retryJob.proposal.reply.recommendations.length,12);
  checks.push('A malformed provider response shows a helpful error and its saved request can be retried');
  result=await api('owner','/api/course-ai/agent',request);assert.equal(result.response.status,429);
  result=await api('admin','/api/course-ai/jobs',{dailyLimit:null,institutionDailyLimit:null},'PATCH');assert.equal(result.response.status,200);assert.equal(result.data.dailyLimit,null);assert.equal(result.data.institutionDailyLimit,null);
  result=await api('owner','/api/course-ai/agent',request);assert.equal(result.response.status,202,JSON.stringify(result.data));
  const finalAgent=result.data.job.id;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs?view=agent');if(['completed','failed'].includes(list.data.jobs.find(item=>item.id===finalAgent)?.status))break;await new Promise(r=>setTimeout(r,100));}
  const approved=proposals.data.jobs.find(item=>item.id==='simulated-outline').proposal.draft;
  result=await api('owner','/api/course-ai/jobs',{id:'simulated-outline',action:'develop',approvedOutline:JSON.stringify({title:approved.title,description:approved.description,discipline:approved.discipline,design:approved.design})});assert.equal(result.response.status,202,JSON.stringify(result.data));
  const developedId=result.data.job.id;const tracked=await api('owner','/api/course-ai/jobs?view=course-proposals');assert.equal(tracked.data.jobs.find(item=>item.id===developedId)?.outlineApproved,true);
  for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');if(['completed','failed'].includes(list.data.jobs.find(item=>item.id===developedId)?.status))break;await new Promise(r=>setTimeout(r,100));}
  checks.push('Only administrators can set or remove daily limits, and removing them permits new requests');
  const form=new FormData();form.append('payload',JSON.stringify(request));form.append('file',new File(['Document evidence supports transparent decisions. '.repeat(30)],'course-notes.txt',{type:'text/plain'}));
  let response=await fetch(origin+'/api/course-ai/agent',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('owner')}`,origin},body:form});let payload=await response.json();assert.equal(response.status,202,JSON.stringify(payload));const sourceJob=payload.job.id;
  let uploaded;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs?view=agent');uploaded=list.data.jobs.find(item=>item.id===sourceJob);if(['completed','failed'].includes(uploaded?.status))break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(uploaded?.status,'completed',uploaded?.error);assert.equal(uploaded.agentSourceName,'course-notes.txt');assert.match(JSON.parse(readFileSync(capture,'utf8')).input,/Document evidence supports transparent decisions/);
  const reuse=new FormData();reuse.append('mode','manual');reuse.append('stage','outline');reuse.append('sectionCount','2');reuse.append('sourceJobId',sourceJob);
  response=await fetch(origin+'/api/course-ai/design',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('outsider')}`,origin},body:reuse});assert.equal(response.status,404);
  response=await fetch(origin+'/api/course-ai/design',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('owner')}`,origin},body:reuse});payload=await response.json();assert.equal(response.status,202,JSON.stringify(payload));
  const reuseId=payload.job.id;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');if(['completed','failed'].includes(list.data.jobs.find(item=>item.id===reuseId)?.status))break;await new Promise(r=>setTimeout(r,100));}
  checks.push('An uploaded agent document is analysed and can be reused only by its owner for an outline');
  const reading=new FormData();reading.append('mode','lesson');reading.append('sectionCount','1');reading.append('sourceText','Document evidence supports transparent decisions. '.repeat(5));reading.append('readingSource',JSON.stringify({title:'Open evidence text',url:'https://example.org/open',source:'Open collection',authors:['Author'],license:'CC BY',type:'book'}));
  response=await fetch(origin+'/api/course-ai/design',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('owner')}`,origin},body:reading});assert.equal(response.status,400);
  reading.append('sourceReuseConfirmed','true');response=await fetch(origin+'/api/course-ai/design',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('owner')}`,origin},body:reading});payload=await response.json();assert.equal(response.status,202,JSON.stringify(payload));
  let readingJob;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs');readingJob=list.data.jobs.find(item=>item.id===payload.job.id);if(['completed','failed'].includes(readingJob?.status))break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(readingJob?.status,'completed',readingJob?.error);assert.equal(readingJob.proposal.readingSource.url,'https://example.org/open');assert.match(readingJob.proposal.draft.materials[0].readableHtml,/Source and attribution/);
  checks.push('Source-based readings require a reuse review and retain attribution in the saved proposal');
  const redesign=new FormData(), existingText='Existing decision evidence lesson for the selected section.';
  const existingOutline={title:approved.title,description:approved.description,discipline:approved.discipline,design:{...approved.design,sections:approved.design.sections.slice(0,1),outcomes:approved.design.outcomes.slice(0,1)}};
  redesign.append('mode','improve');redesign.append('stage','lessons');redesign.append('sectionedRedesign','true');redesign.append('targetCourseCode','E2E-NATIVE');
  redesign.append('sourceText',existingText);redesign.append('sourceSpans',JSON.stringify([{label:'Existing section',start:0,end:existingText.length}]));redesign.append('approvedOutline',JSON.stringify(existingOutline));
  redesign.append('findVideos','false');redesign.append('findReadings','false');redesign.append('file',new File(['Updated uploaded notes explain evidence for decisions. '.repeat(30)],'updated-notes.txt',{type:'text/plain'}));
  response=await fetch(origin+'/api/course-ai/design',{method:'POST',headers:{cookie:`ucc_render_session=${cookie('owner')}`,origin},body:redesign});payload=await response.json();assert.equal(response.status,202,JSON.stringify(payload));
  let redesignJob;for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs?view=course-proposals');redesignJob=list.data.jobs.find(item=>item.id===payload.job.id);if(['completed','failed'].includes(redesignJob?.status))break;await new Promise(r=>setTimeout(r,100));}
  assert.equal(redesignJob?.status,'completed',redesignJob?.error);assert.equal(redesignJob.targetCourseCode,'E2E-NATIVE');assert.equal(redesignJob.progress.total,1);
  assert.match(JSON.parse(readFileSync(capture,'utf8')).input,/Updated uploaded notes explain evidence/);assert.match(redesignJob.proposal.sourceCoverage.extractionNote,/updated-notes\.txt/);
  checks.push('Redesign accepts a selected saved section and uploaded notes without changing the course');
  const reviewedMaterials=[{...approved.materials[0],id:'reviewed-reading',accessibilityChecked:true},{...approved.materials[0],id:'reviewed-video',title:'Reviewed video',kind:'Watch',accessibilityChecked:true,transcript:'A reviewed video transcript.',transcriptPublished:true}];
  const draftPayload={...approved,code:'UCC-ACCESS-PERSIST-TEST',materials:reviewedMaterials,activities:[],submissionMode:'draft'};
  result=await api('owner','/api/courses',draftPayload);assert.equal(result.response.status,201,JSON.stringify(result.data));
  const savedDraft=result.data.course;
  result=await api('owner','/api/courses?code=UCC-ACCESS-PERSIST-TEST');let saved=result.data.courses.find(course=>course.code==='UCC-ACCESS-PERSIST-TEST');
  assert.ok(saved);assert.equal(saved.materials[0].accessibilityChecked,true);assert.equal(saved.materials[1].transcriptPublished,true);assert.equal(saved.materials[1].transcript,'A reviewed video transcript.');
  result=await api('owner','/api/courses',{...draftPayload,id:savedDraft.id,expectedVersion:savedDraft.versionNumber},'PUT');assert.equal(result.response.status,200,JSON.stringify(result.data));
  result=await api('owner','/api/courses?code=UCC-ACCESS-PERSIST-TEST');saved=result.data.courses.find(course=>course.code==='UCC-ACCESS-PERSIST-TEST');
  assert.equal(saved.materials[0].accessibilityChecked,true);assert.equal(saved.materials[1].accessibilityChecked,true);assert.equal(saved.materials[1].transcriptPublished,true);
  checks.push('A saved course retains accessibility reviews and published transcripts after reload');
  const assessmentRequest={courseCode:'E2E-NATIVE',title:'Evidence decisions',count:2,format:'Multiple choice',outcomes:[{id:'native-outcome',statement:'Evaluate evidence before selecting a supplier.'}],lessonContext:'Independent records support a defensible selection.',previousPrompts:['Which is the original question?']};
  assert.equal((await api('learner','/api/course-ai/assessment',assessmentRequest)).response.status,403);
  assert.equal((await api('outsider','/api/course-ai/assessment',assessmentRequest)).response.status,403);
  assert.equal((await api('owner','/api/course-ai/assessment',{...assessmentRequest,count:9})).response.status,400);
  const assessmentStart=await api('owner','/api/course-ai/assessment',assessmentRequest);assert.equal(assessmentStart.response.status,202,JSON.stringify(assessmentStart.data));
  let questionJob;
  for(let i=0;i<80;i++){const list=await api('owner','/api/course-ai/jobs?view=assessment&code=E2E-NATIVE');questionJob=list.data.jobs?.find(item=>item.id===assessmentStart.data.job.id);if(['completed','failed'].includes(questionJob?.status))break;await new Promise(r=>setTimeout(r,150));}
  assert.equal(questionJob?.status,'completed',questionJob?.error);
  const extra=questionJob.proposal.draft.assessmentConfig.questions;
  assert.equal(extra.length,2);assert.deepEqual(extra[0].outcomeIds,['native-outcome']);
  assert.ok(extra.every(item=>!item.approved&&!item.previewed));
  assert.equal(extra[1].correctAnswer,'');assert.match(questionJob.proposal.warnings.join(' '),/needs its choices/i);
  assert.equal(JSON.parse(readFileSync(capture,'utf8')).text.format.name,'assessment_questions');
  assert.equal((await api('outsider','/api/course-ai/jobs?view=assessment&code=E2E-NATIVE')).data.jobs.length,0);
  assert.equal((await api('owner','/api/course-ai/jobs?view=assessment&code=E2E-OTHER')).data.jobs.length,0);
  checks.push('Additional AI questions use the chosen course outcomes, remove duplicates, flag invalid answers and remain private drafts');
  assert.deepEqual((await api('owner','/api/courses?code=E2E-NATIVE')).data,before);
  checks.push('Saved agent requests are owner-only, share AI usage limits and never modify the course');
  console.log(JSON.stringify({passed:checks.length,checks,liveAi:'No. The provider was simulated.'}));
} catch(error) {console.error(logs.slice(-4000));throw error;}
finally {server.kill('SIGTERM');}
