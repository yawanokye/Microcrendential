import { activityProgress } from "./course-activity-progress";
import { feeState, feeStateNative } from "./learning-billing";
import { assuranceCompletion } from "./assessment-assurance";
import { getRawDb } from "@/db/raw";
import { normalizeCourseDesign } from "@/lib/course-design";
import { issueBroaderCredentialsIfEligible } from "@/lib/credential-stack";
import { ensureStructuredLearningActivities } from "@/lib/structured-learning-activities";
import type { CourseMaterialRecord } from "@/lib/course-design";
import type { DatabaseSync } from "node:sqlite";
import { certificateIssuerName, isCpdAward, requiresPartnerSignatory, requiresUccSignatory, type CertificateConfiguration } from "@/lib/certificate-policy";
import { officialCredentialsEnabled } from "@/lib/platform-mode";
import { enrolledCourse, parseRecord } from "./course-access";
import { assessmentRequired } from "./delivery-policy";

export type CompletionRequirement = {
  id: string;
  type: "identity" | "assessment" | "content" | "learning_activity" | "virtual_lab" | "colab" | "attendance" | "assurance";
  label: string;
  complete: boolean;
  evidence?: string;
};

export type CompletionEvaluation = {
  courseCode: string;
  courseTitle: string;
  certificateEnabled: boolean;
  certificateFeeGhs: number;
  certificatePaymentRequired: boolean;
  certificatePreauthorised: boolean;
  certificateAuthorizationReference: string | null;
  certificateAuthorizationAuthority: string | null;
  creditValue: number;
  learningMode: string;
  certificateConfiguration: CertificateConfiguration;
  complete: boolean;
  requirements: CompletionRequirement[];
};

export type IssuedCertificate = {
  certificate_code: string;
  learner_name: string;
  course_code: string;
  course_title: string;
  issuer_name: string;
  requirements_json: string;
  credential_type: string;
  status: string;
  issued_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  credit_value: number;
  learning_mode: string;
  award_type: string; issuance_model: string; partner_name:string|null; partner_logo_key:string|null;
  partner_signatory_name:string|null; partner_signatory_title:string|null; partner_signature_key:string|null;
  cpd_hours:number; cpd_points:number; professional_approval_body:string|null; professional_approval_reference:string|null; show_academic_lead:number;
  facilitator_name:string|null; facilitator_title:string|null; facilitator_signature_key:string|null;
  provost_name:string|null; provost_title:string|null; provost_signature_key:string|null;
};

const parseJson = <T,>(value: string, fallback: T) => { try { return JSON.parse(value || "") as T; } catch { return fallback; } };
const parseActivities = (materialsJson: string, activitiesJson: string) => ensureStructuredLearningActivities(
  parseJson<CourseMaterialRecord[]>(materialsJson, []),
  parseJson<unknown[]>(activitiesJson, []),
);

// Completion evidence can change between the initial evaluation and a write.
// Recheck these mutable requirements while holding the SQLite write transaction.
function currentEvidenceProblem(native: DatabaseSync, evaluation: CompletionEvaluation, userEmail: string, courseCode: string) {
  const learner = native.prepare("SELECT status,identity_status FROM users WHERE email=? AND role='learner'").get(userEmail) as { status: string; identity_status: string } | undefined;
  if (learner?.status !== "active" || learner.identity_status !== "verified") return "Learner identity must be verified before completion.";
  for (const requirement of evaluation.requirements) {
    if (requirement.type === "assessment" && !native.prepare("SELECT 1 FROM assessment_attempts WHERE user_email=? AND course_code=? AND passed=1").get(userEmail, courseCode)) return "A passing assessment result is required before completion.";
    if (requirement.type === "content" && requirement.id.startsWith("content-") && !native.prepare("SELECT 1 FROM learning_progress WHERE user_email=? AND course_code=? AND material_id=? AND completed=1").get(userEmail, courseCode, requirement.id.slice(8))) return "A required lesson is no longer recorded as complete.";
    if (requirement.type === "learning_activity" && !native.prepare("SELECT 1 FROM material_activity_submissions WHERE user_email=? AND course_code=? AND activity_id=? AND passed=1 AND length(trim(feedback))>0 LIMIT 1").get(userEmail, courseCode, requirement.id)) return "A required learning activity is no longer recorded as passed.";
  }
  return "";
}

export async function evaluateCourseCompletion(userEmail: string, courseCode: string): Promise<CompletionEvaluation | null> {
  const db = getRawDb();
  const course = await enrolledCourse(userEmail, courseCode);
  if (!course) return null;
  const design = normalizeCourseDesign(parseRecord(course.design_json, {}));

  const user = await db.prepare("SELECT full_name, status, identity_status FROM users WHERE email = ? AND role = 'learner' LIMIT 1")
    .bind(userEmail).first<{ full_name: string; status: string; identity_status: string }>();
  const assessment = await db.prepare("SELECT score, passed, completed_at FROM assessment_attempts WHERE user_email = ? AND course_code = ? LIMIT 1")
    .bind(userEmail, course.code).first<{ score: number; passed: number; completed_at: string }>();

  const requirements: CompletionRequirement[] = [
    {
      id: "verified-identity",
      type: "identity" as const,
      label: "Verified learner identity",
      complete: user?.status === "active" && user.identity_status === "verified",
      evidence: user?.identity_status ?? "not_submitted",
    },
    ...(assessmentRequired(design.certificate.awardType) ? [{
      id: "course-assessment",
      type: "assessment" as const,
      label: "Course assessment passed",
      complete: Boolean(assessment?.passed),
      evidence: assessment ? `${assessment.score}% · ${assessment.completed_at}` : "No passing attempt recorded",
    }] : []),
  ];
  if (!assessmentRequired(design.certificate.awardType) && design.delivery.attendancePercent > 0) {
    const attendance = await db.prepare(`SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN a.attended=1 AND datetime(s.ends_at)<=datetime('now') THEN 1 ELSE 0 END),0) attended FROM delivery_sessions s LEFT JOIN session_attendance a ON a.session_id=s.id AND a.user_email=? WHERE s.course_code=? AND s.attendance_required=1 AND s.cancelled=0`).bind(userEmail,courseCode).first<{total:number;attended:number}>();
    const total=attendance?.total??0,attended=attendance?.attended??0,percent=total?100*attended/total:0;
    requirements.push({id:"course-attendance",type:"attendance",label:`Attendance at least ${design.delivery.attendancePercent}%`,complete:total>0 && percent>=design.delivery.attendancePercent,evidence:`${attended}/${total} required sessions recorded by the teaching team`});
  }

  let materials:{id?:string;title?:string;required?:boolean}[]=[];try{materials=JSON.parse(course.materials_json||"[]");}catch{}
  for(const [index,material] of materials.map((item,index)=>({...item,resolvedId:String(item.id??`material-${index+1}`)})).filter(item=>item.required!==false).entries()){
    const progress=await db.prepare("SELECT completed,completed_at FROM learning_progress WHERE user_email=? AND course_code=? AND material_id=?").bind(userEmail,course.code,material.resolvedId).first<{completed:number;completed_at:string|null}>();
    requirements.push({id:`content-${material.resolvedId}`,type:"content",label:material.title?.trim()||`Required lesson ${index+1}`,complete:Boolean(progress?.completed),evidence:progress?.completed?`Completed ${progress.completed_at??"during this enrolment"}`:"Open the lesson and select Continue"});
  }

  for (const activity of parseActivities(course.materials_json, course.activities_json).filter(item => item.required || design.delivery.requiredPracticalIds.includes(item.id))) {
    const status = await activityProgress(userEmail, course.code, activity);
    requirements.push({
      id: activity.id,
      type: activity.kind === "inline" ? "learning_activity" : activity.kind,
      label: activity.title,
      complete: status.passed,
      evidence: status.mark === null ? `Pass this activity at ${status.passMark}% and receive feedback.`
        : `${status.mark}/${status.maximum} · pass mark ${status.passMark}% · ${status.passed ? "feedback recorded" : "pass required"}`,
    });
  }

  requirements.push(...await assuranceCompletion(userEmail,course.code,design.assurance));
  const certificateFinance = feeState("course",courseCode,"certificate",userEmail);
  return {
    courseCode: course.code,
    courseTitle: course.title,
    certificateEnabled: Boolean(course.certificate_enabled),
    certificateFeeGhs: certificateFinance.amountGhs,
    certificatePaymentRequired: !certificateFinance.satisfied,
    certificatePreauthorised: Boolean(course.certificate_preapproved),
    certificateAuthorizationReference: course.approval_reference,
    certificateAuthorizationAuthority: course.approval_authority,
    creditValue: design.creditValue,
    learningMode: design.deliveryPattern,
    certificateConfiguration: {
      ...design.certificate,
      cpdHours: isCpdAward(design.certificate.awardType) && design.certificate.cpdHours <= 0 ? design.expectedHours : design.certificate.cpdHours,
    },
    complete: requirements.every((requirement) => requirement.complete),
    requirements,
  };
}

export async function issueCertificateIfComplete(userEmail: string, courseCode: string) {
  const evaluation = await evaluateCourseCompletion(userEmail, courseCode);
  if (!evaluation) return { evaluation: null, certificate: null };
  await (await import("./programme-credentials")).synchroniseProgrammeCredentialsForCourse(userEmail, courseCode);
  if (!evaluation.complete) return { evaluation, certificate: null };

  const db = getRawDb();
  const completionProblem = db.transaction(native => {
    if (!native.prepare("SELECT 1 FROM enrollments WHERE user_email=? AND course_code=? AND status IN ('active','completed')").get(userEmail, courseCode)) return "An active enrolment is required.";
    const problem = currentEvidenceProblem(native, evaluation, userEmail, courseCode);
    if (problem) return problem;
    native.prepare("UPDATE enrollments SET status='completed' WHERE user_email=? AND course_code=? AND status IN ('active','completed')").run(userEmail, courseCode);
    return "";
  });
  if (completionProblem) return { evaluation: await evaluateCourseCompletion(userEmail, courseCode), certificate: null, issuanceProblem: completionProblem };
  if (!await officialCredentialsEnabled()) return { evaluation, certificate: null };
  if (!evaluation.certificateEnabled || !evaluation.certificatePreauthorised || evaluation.certificatePaymentRequired) return { evaluation, certificate: null };

  const configuration = evaluation.certificateConfiguration;
  const requirementsJson = JSON.stringify({ evaluatedAt: new Date().toISOString(), requirements: evaluation.requirements, certificateConfiguration: configuration, certificateAuthorization: { preauthorised: evaluation.certificatePreauthorised, authority: evaluation.certificateAuthorizationAuthority, approvalReference: evaluation.certificateAuthorizationReference } });
  const certificateCode = `UCC-${new Date().getUTCFullYear()}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
  const includeUcc = requiresUccSignatory(configuration.issuanceModel);
  const includeAcademicLead = configuration.showAcademicLead && !["jointly_issued", "partner_issued"].includes(configuration.issuanceModel);
  const issuanceProblem = db.transaction(native=>{
    // Recheck the critical mutable evidence and signatories in the same write
    // transaction as issuance. Already-issued credentials are left untouched.
    if(native.prepare("SELECT id FROM certificates WHERE user_email=? AND course_code=? LIMIT 1").get(userEmail,courseCode))return "";
    const learner=native.prepare("SELECT full_name,status,identity_status FROM users WHERE email=? AND role='learner'").get(userEmail) as {full_name:string;status:string;identity_status:string}|undefined;
    if(learner?.status!=="active"||learner.identity_status!=="verified"){
      native.prepare("UPDATE enrollments SET status='active' WHERE user_email=? AND course_code=? AND status='completed'").run(userEmail,courseCode);
      return "Learner identity must be verified before this certificate can be issued.";
    }
    const course=native.prepare("SELECT created_by_email FROM course_drafts WHERE code=? AND status='active'").get(courseCode) as {created_by_email:string}|undefined;
    if(!course||!native.prepare("SELECT id FROM enrollments WHERE user_email=? AND course_code=? AND status IN ('active','completed')").get(userEmail,courseCode))return "The approved course and an active enrolment are required.";
    if(!feeStateNative(native,"course",courseCode,"certificate",userEmail).satisfied)return "Certificate funding must be confirmed before issuance.";
    const evidenceProblem=currentEvidenceProblem(native,evaluation,userEmail,courseCode);
    if(evidenceProblem){
      native.prepare("UPDATE enrollments SET status='active' WHERE user_email=? AND course_code=? AND status='completed'").run(userEmail,courseCode);
      return evidenceProblem;
    }
    type Signatory={signatory_name:string;signatory_title:string;file_key:string};
    const provost=native.prepare("SELECT signatory_name,signatory_title,file_key FROM certificate_signatures WHERE signature_key='provost'").get() as Signatory|undefined;
    const facilitator=native.prepare("SELECT signatory_name,signatory_title,file_key FROM certificate_signatures WHERE signature_key=?").get(`facilitator:${course.created_by_email}`) as Signatory|undefined;
    if(includeUcc&&(!provost?.signatory_name||!provost.signatory_title||!provost.file_key))return "An authorised UCC signatory must be configured before this certificate can be issued.";
    if(includeAcademicLead&&(!facilitator?.signatory_name||!facilitator.signatory_title||!facilitator.file_key))return "The selected academic lead's signature must be configured before this certificate can be issued.";
    if(requiresPartnerSignatory(configuration.issuanceModel)&&(!configuration.partnerSignatoryName||!configuration.partnerSignatoryTitle||!configuration.partnerSignatureKey))return "The authorised partner signature must be configured before this certificate can be issued.";
    native.prepare(`INSERT OR IGNORE INTO certificates(
    certificate_code,user_email,learner_name,course_code,course_title,issuer_name,
    award_type,issuance_model,partner_name,partner_logo_key,partner_signatory_name,partner_signatory_title,partner_signature_key,
    cpd_hours,cpd_points,professional_approval_body,professional_approval_reference,show_academic_lead,
    requirements_json,credit_value,learning_mode,facilitator_name,facilitator_title,facilitator_signature_key,provost_name,provost_title,provost_signature_key
  ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      certificateCode,userEmail,learner.full_name,evaluation.courseCode,evaluation.courseTitle,certificateIssuerName(configuration),
      configuration.awardType,configuration.issuanceModel,configuration.partnerName||null,configuration.partnerLogoKey||null,configuration.partnerSignatoryName||null,configuration.partnerSignatoryTitle||null,configuration.partnerSignatureKey||null,
      configuration.cpdHours,configuration.cpdPoints,configuration.approvalBody||null,configuration.approvalReference||null,includeAcademicLead?1:0,
      requirementsJson,evaluation.creditValue,evaluation.learningMode,
      includeAcademicLead?(facilitator?.signatory_name??null):null,includeAcademicLead?(facilitator?.signatory_title??null):null,includeAcademicLead?(facilitator?.file_key??null):null,
      includeUcc?(provost?.signatory_name??null):null,includeUcc?(provost?.signatory_title??null):null,includeUcc?(provost?.file_key??null):null,
    );
    return "";
  });
  if(issuanceProblem)return {evaluation:await evaluateCourseCompletion(userEmail,courseCode),certificate:null,issuanceProblem};
  const certificate = await db.prepare("SELECT certificate_code,learner_name,course_code,course_title,issuer_name,requirements_json,credential_type,status,issued_at,expires_at,revoked_at,revocation_reason,credit_value,learning_mode,award_type,issuance_model,partner_name,partner_logo_key,partner_signatory_name,partner_signatory_title,partner_signature_key,cpd_hours,cpd_points,professional_approval_body,professional_approval_reference,show_academic_lead,facilitator_name,facilitator_title,facilitator_signature_key,provost_name,provost_title,provost_signature_key FROM certificates WHERE user_email = ? AND course_code = ? LIMIT 1")
    .bind(userEmail, courseCode).first<IssuedCertificate>();
  await issueBroaderCredentialsIfEligible(userEmail);
  return { evaluation, certificate };
}
