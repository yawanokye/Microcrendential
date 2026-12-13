import { AssuranceError, assuranceEnabled, consumeAssuranceSession, ownedAssuranceSession, type AssuranceSession } from "@/lib/assessment-assurance";
import { after } from "next/server";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { allowedAttempts, assessmentPassMark, questionsForAssessment, type AssessmentConfigRecord } from "@/lib/assessment-policy";
import { recordAudit } from "@/lib/audit";
import { evaluateCourseCompletion, issueCertificateIfComplete } from "@/lib/course-completion";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { coursePermission, enrolledCourse, learningAccess, parseRecord, recordEngagement } from "@/lib/course-access";
import { normalizeCourseDesign } from "@/lib/course-design";
import { processGradingJobs, recomputeAssessment, releaseAssessmentResults, reviewAffectedCredential, stageAssessmentDecision } from "@/lib/grading-workflow";
import { notify, notifyTeachers } from "@/lib/delivery-notifications";
import { futureAssessmentRelease } from "@/lib/delivery-policy";
import { essayEvidence, MAX_ASSESSMENT_UPLOAD_BYTES, storeEssayFile, validateEssayFile } from "@/lib/assessment-essay-evidence";
import { deleteStoredFile } from "@/lib/render-storage";

type Submission={id:number;user_email:string;course_code:string;status:string;final_score:number|null;passed:number;answers_json:string;auto_feedback_json:string;[key:string]:unknown};
function present(row: Submission, staff = false) {
  const config = staff ? parseRecord<AssessmentConfigRecord>(String(row.assessment_config_json ?? "{}"), {}) : {};
  const answers = Object.fromEntries(Object.entries(parseRecord<Record<string, unknown>>(row.answers_json, {})).map(([id, value]) => {
    const file = essayEvidence(value);
    return [id, file ? { kind: file.kind, name: file.name } : value];
  }));
  const published = staff || ["marked","resubmit"].includes(row.status) && !row.release_at;
  const status = row.release_at ? "awaiting_release" : row.status;
  return {
    ...(staff ? row : {}),
    id: row.id, status, releaseAt: row.release_at, learnerEmail: row.user_email, learnerName: row.learner_name, courseCode: row.course_code,
    courseTitle: row.course_title, attemptNumber: row.attempt_number, autoScore: published ? row.auto_score : null,
    finalScore: published ? row.final_score : null, passed: published && Boolean(row.passed), markerFeedback: published ? row.marker_feedback : "",
    automaticFeedback: published ? parseRecord(row.auto_feedback_json, []) : [], submittedAt: row.submitted_at,
    markedAt: published ? row.marked_at : null, markedByEmail: published ? row.marked_by_email : null, answers,
    ...(staff ? { questions: questionsForAssessment(config, Number(row.assessment_question_limit) || 100), passMark: assessmentPassMark(config) } : {}),
  };
}
export async function GET(request:Request) {
  const account=await requireActiveProfile();if(account.error||!account.profile)return account.error;
  const {ensureAssuranceTables}=await import("@/lib/assessment-assurance");ensureAssuranceTables();
  const db=getRawDb(),params=new URL(request.url).searchParams,code=params.get("courseCode")||"",before=Number(params.get("before"))||Number.MAX_SAFE_INTEGER,id=Number(params.get("id"))||0;
  if (account.profile.role === "learner") await releaseAssessmentResults(account.profile.email, code || undefined);
  const rows=await db.prepare(`SELECT s.*,u.full_name learner_name,c.title course_title,CASE WHEN a.questions_json IS NOT NULL THEN json_set(COALESCE(json_extract(e.course_snapshot_json,'$.assessment_config_json'),c.assessment_config_json),'$.questions',json(a.questions_json)) ELSE COALESCE(json_extract(e.course_snapshot_json,'$.assessment_config_json'),c.assessment_config_json) END assessment_config_json,CASE WHEN a.questions_json IS NOT NULL THEN json_array_length(a.questions_json) ELSE COALESCE(json_extract(e.course_snapshot_json,'$.question_limit'),c.question_limit) END assessment_question_limit,j.state processing_state,j.last_error,q.release_at FROM assessment_submissions s JOIN course_drafts c ON c.code=s.course_code LEFT JOIN users u ON u.email=s.user_email LEFT JOIN enrollments e ON e.user_email=s.user_email AND e.course_code=s.course_code LEFT JOIN grading_jobs j ON j.submission_id=s.id LEFT JOIN assessment_result_queue q ON q.submission_id=s.id LEFT JOIN assessment_assurance_sessions a ON a.submission_id=s.id WHERE (?='' OR s.course_code=?) AND s.id<? AND (?=0 OR s.id=?) ${account.profile.role==="learner"?"AND s.user_email=?":"AND (c.created_by_email=? OR ?='admin' OR EXISTS(SELECT 1 FROM course_team t WHERE t.course_code=c.code AND t.user_email=?))"} ORDER BY s.id DESC LIMIT 101`).bind(code,code,before,id,id,...(account.profile.role==="learner"?[account.profile.email]:[account.profile.email,account.profile.role,account.profile.email])).all<Submission>();
  const passedAssessment=code?await db.prepare("SELECT score,passed,completed_at FROM assessment_attempts WHERE user_email=? AND course_code=? AND passed=1").bind(account.profile.email,code).first():null;
  return Response.json({submissions:rows.results.slice(0,100).map(row=>present(row,account.profile!.role!=="learner")),nextCursor:rows.results.length>100?rows.results[99].id:null,passedAssessment});
}
export async function POST(request:Request) {
  const origin=rejectCrossSiteMutation(request);if(origin)return origin;
  const account=await requireActiveProfile(["learner"]);if(account.error||!account.profile)return account.error;
  type Payload = { courseCode?: string; answers?: Record<string,unknown>; assuranceSessionId?: string };
  let payload: Payload, form: FormData | undefined;
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(request.headers.get("content-length")) > MAX_ASSESSMENT_UPLOAD_BYTES + 512_000) return Response.json({ error: "Essay documents must total 20 MB or less." }, { status: 413 });
      form = await request.formData();
      payload = JSON.parse(String(form.get("assessment") ?? ""));
    } else payload = await request.json();
  } catch { return Response.json({ error: "The assessment response could not be read." }, { status: 400 }); }
  const code = String(payload?.courseCode || ""), access = await learningAccess(account.profile, code);
  if (access.error || !access.course) return access.error;
  const course = access.course, design = normalizeCourseDesign(parseRecord(course.design_json, {})), config = parseRecord<AssessmentConfigRecord>(course.assessment_config_json, {}),
    defaultQuestions = questionsForAssessment(config, course.question_limit || 100), submittedAnswers = payload.answers;
  let assuranceSession:AssuranceSession|null=null;
  if(assuranceEnabled(design.assurance)){try{assuranceSession=await ownedAssuranceSession(account.profile.email,String(payload.assuranceSessionId||""),request.headers.get("x-assessment-key")||"",true);if(assuranceSession.course_code!==code)return Response.json({error:"This assessment session belongs to another course."},{status:403});}catch(error){return Response.json({error:error instanceof Error?error.message:"Start the verified assessment session."},{status:error instanceof AssuranceError?error.status:409});}}
  const questions=assuranceSession?parseRecord<NonNullable<AssessmentConfigRecord["questions"]>>(assuranceSession.questions_json,[]):defaultQuestions;
  if(!submittedAnswers||typeof submittedAnswers!=="object"||Array.isArray(submittedAnswers)||JSON.stringify(submittedAnswers).length>200000)return Response.json({error:"Supply valid assessment answers."},{status:400});
  if(!questions.length)return Response.json({error:"No approved assessment is available."},{status:409});
  if(design.delivery.assessmentDueAt&&Date.parse(design.delivery.assessmentDueAt)<Date.now())return Response.json({error:"The assessment deadline has passed. Ask your facilitator for support."},{status:409});

  const evaluation=await evaluateCourseCompletion(account.profile.email,code);
  if(evaluation?.requirements.some(r=>["content","learning_activity","virtual_lab","colab"].includes(r.type)&&!r.complete))return Response.json({error:"Complete the required learning before submitting."},{status:409});
  const db=getRawDb(),mode=design.delivery.markingMode;
  const answers: Record<string, unknown> = {};
  let fileSize = 0;
  const files: { id: string; file: File; type: string }[] = [];
  for (const [index, question] of questions.entries()) {
    if (question.type === "Essay" && question.essayResponseFormat === "upload") {
      const file = form?.get(`essay-${question.id}`);
      if (!(file instanceof File)) return Response.json({ error: `Upload your essay for question ${index + 1}.` }, { status: 400 });
      fileSize += file.size;
      if (fileSize > MAX_ASSESSMENT_UPLOAD_BYTES) return Response.json({ error: "Essay documents must total 20 MB or less." }, { status: 413 });
      try { files.push({ id: question.id, file, type: await validateEssayFile(file, mode !== "human") }); }
      catch (error) { return Response.json({ error: error instanceof Error ? error.message : "The essay document could not be read." }, { status: 400 }); }
      continue;
    }
    const answer = Object.hasOwn(submittedAnswers, question.id) ? submittedAnswers[question.id] : undefined;
    const matching = ["Matching","Drag and drop","Picture matching"].includes(question.type);
    if (matching ? !answer || typeof answer !== "object" || Array.isArray(answer) || !(question.pairs ?? []).every(pair =>
      Object.hasOwn(answer, pair.left) && typeof (answer as Record<string, unknown>)[pair.left] === "string" && String((answer as Record<string, unknown>)[pair.left]).trim())
      : typeof answer !== "string" || !answer.trim() || answer.length > 80_000) {
      return Response.json({ error: `Complete question ${index + 1} before submitting.` }, { status: 400 });
    }
    Object.defineProperty(answers, question.id, { value: answer, enumerable: true });
  }
  let saved:{id:number;attempt:number}|{error:string};
  const writtenKeys: string[] = [];
  const cleanup = () => Promise.allSettled(writtenKeys.map(deleteStoredFile));
  try {
    for (const entry of files) {
      const file = await storeEssayFile(entry.file, entry.type, account.profile.email);
      writtenKeys.push(file.key);
      Object.defineProperty(answers, entry.id, { value: file, enumerable: true });
    }
  } catch {
    await cleanup();
    return Response.json({ error: "The essay could not be saved. Please retry." }, { status: 503 });
  }
  try{saved=db.transaction(native=>{
    if(native.prepare("SELECT id FROM assessment_attempts WHERE user_email=? AND course_code=? AND passed=1").get(account.profile!.email,code))return {error:"This assessment is already passed."};
    if(native.prepare("SELECT id FROM assessment_submissions WHERE user_email=? AND course_code=? AND status IN ('submitted','awaiting_marking')").get(account.profile!.email,code))return {error:"Your saved submission is awaiting grading."};
    const count=native.prepare("SELECT COALESCE(MAX(attempt_number),0) count FROM assessment_submissions WHERE user_email=? AND course_code=?").get(account.profile!.email,code) as {count:number};
    const attempt=assuranceSession?.attempt_no||count.count+1;if(attempt>allowedAttempts(config))return {error:"The allowed assessment attempts have been used."};
    const result=native.prepare("INSERT INTO assessment_submissions(user_email,course_code,attempt_number,status,answers_json) VALUES(?,?,?,?,?)").run(account.profile!.email,code,attempt,mode==="human"?"awaiting_marking":"submitted",JSON.stringify(answers));
    const id=Number(result.lastInsertRowid);
    if(assuranceSession)consumeAssuranceSession(native,account.profile!.email,code,assuranceSession.id,request.headers.get("x-assessment-key")||"",id);
    if(mode!=="human")native.prepare("INSERT INTO grading_jobs(submission_id,config_json) VALUES(?,?)").run(id,JSON.stringify({...config,questions,markingMode:mode,releaseAt:futureAssessmentRelease(design.delivery)}));
    native.prepare("DELETE FROM learner_workspace WHERE user_email=? AND course_code=? AND item_key='assessment-draft'").run(account.profile!.email,code);
    return {id,attempt};
  });}catch(error){await cleanup();return Response.json({error:error instanceof Error?error.message:"Assessment could not be saved."},{status:error instanceof AssuranceError?error.status:500});}
  if("error" in saved){await cleanup();return Response.json({error:saved.error},{status:409});}
  await recordEngagement(account.profile.email,code,"assessment");
  await notifyTeachers(code,`submitted-${saved.id}`,"Assessment submitted",`Submission ${saved.id} is saved. ${mode==="human"?"Human marking is required.":"Processing is queued."}`);
  await recordAudit(account.profile.email,"assessment.submitted",{submissionId:saved.id,courseCode:code,mode});
  if(mode!=="human")after(()=>processGradingJobs().then(()=>{}));
  return Response.json({submissionId:saved.id,attemptNumber:saved.attempt,attemptsAllowed:allowedAttempts(config),status:mode==="human"?"awaiting_marking":"submitted",awaitingMarking:true,receipt:`UGP-AS-${saved.id}`,releaseAt:futureAssessmentRelease(design.delivery)||undefined,completion:evaluation},{status:202});
}
export async function PATCH(request:Request) {
  const origin=rejectCrossSiteMutation(request);if(origin)return origin;
  const account=await requireActiveProfile(["facilitator","admin"]);if(account.error||!account.profile)return account.error;
  const p=await request.json() as {id?:number;decision?:string;finalScore?:number;feedback?:string},db=getRawDb(),id=Number(p.id),row=await db.prepare("SELECT * FROM assessment_submissions WHERE id=?").bind(id).first<Submission>();
  if(!row)return Response.json({error:"Submission not found."},{status:404});
  if(!await coursePermission(account.profile,row.course_code,"mark"))return Response.json({error:"You are not assigned to mark this course."},{status:403});
  const feedback=String(p.feedback||"").trim().slice(0,10000),score=Number(p.finalScore);
  if(!["marked","resubmit"].includes(p.decision||"")||feedback.length<10||(p.decision==="marked"&&(!Number.isFinite(score)||score<0||score>100)))return Response.json({error:"Record a valid decision, score and feedback explaining the decision."},{status:400});
  const course=await enrolledCourse(row.user_email,row.course_code),config=parseRecord<AssessmentConfigRecord>(course?.assessment_config_json,{}),passed=p.decision==="marked"&&score>=assessmentPassMark(config);
  const releaseAt = futureAssessmentRelease(normalizeCourseDesign(parseRecord(course?.design_json, {})).delivery);
  db.transaction(native=>{
    native.prepare("INSERT INTO grade_history(submission_id,actor_email,previous_score,new_score,previous_status,new_status,reason) VALUES(?,?,?,?,?,?,?)").run(id,account.profile!.email,row.final_score,p.decision==="marked"?score:null,row.status,p.decision!,feedback);
    native.prepare("UPDATE grading_jobs SET state='cancelled' WHERE submission_id=? AND state<>'completed'").run(id);
    if (releaseAt) {
      const prior = native.prepare("SELECT result_json FROM assessment_result_queue WHERE submission_id=?").get(id) as { result_json: string } | undefined;
      const automatic = parseRecord<{ automaticScore?: number; automaticFeedback?: unknown[] }>(prior?.result_json, {});
      stageAssessmentDecision(native,id,releaseAt,{status:p.decision as "marked"|"resubmit",score:p.decision==="marked"?score:null,passed,feedback,marker:account.profile!.email,
        automaticScore:automatic.automaticScore ?? (typeof row.auto_score === "number" ? row.auto_score : undefined),
        automaticFeedback:automatic.automaticFeedback ?? parseRecord<unknown[]>(row.auto_feedback_json, [])});
      return;
    }
    native.prepare("DELETE FROM assessment_result_queue WHERE submission_id=?").run(id);
    native.prepare("UPDATE assessment_submissions SET status=?,final_score=?,passed=?,marker_feedback=?,marked_by_email=?,marked_at=CURRENT_TIMESTAMP WHERE id=?").run(p.decision!,p.decision==="marked"?score:null,passed?1:0,feedback,account.profile!.email,id);
    recomputeAssessment(native,row.user_email,row.course_code);
  });
  if (releaseAt) {
    await recordAudit(account.profile.email,"assessment.release_scheduled",{submissionId:id,decision:p.decision,releaseAt});
    return Response.json({ saved: true, releaseAt });
  }
  await reviewAffectedCredential(row.user_email,row.course_code,`Assessment ${id} corrected: ${feedback}`);
  const completion=await issueCertificateIfComplete(row.user_email,row.course_code);
  await recordAudit(account.profile.email,"assessment.marked",{submissionId:id,score,decision:p.decision,passed});
  await notify(row.user_email,`decision-${id}-${Date.now()}`,"assessment","Assessment decision recorded",feedback,"/?view=assessments");
  return Response.json({saved:true,passed,...completion});
}
