import { FINAL_ASSESSMENT_PASS_MARK, REQUIRED_ACTIVITY_POLICY } from "@/lib/learner-progression-policy";
import { courseDiscoverySql, audienceAllowed, audienceCompatibilityNative } from "@/lib/catalogue-access";
import { currentBillingNative, learnerBillingNative, learnerFinance } from "@/lib/learning-billing";
import { notifyTeachers } from "@/lib/delivery-notifications";
import { coursePermission, enrolledCourse } from "@/lib/course-access";
import { learnerCourseRecord } from "@/lib/delivery-reports";
import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { evaluateCourseQuality, normalizeCourseDesign, type CourseMaterialRecord } from "@/lib/course-design";
import { plainTextFromHtml, sanitizeReadableHtml } from "@/lib/document-content";
import { assessmentQuestionLimit, learnerSafeAssessmentConfig, questionsForAssessment, type AssessmentConfigRecord } from "@/lib/assessment-policy";
import { rejectCrossSiteMutation } from "@/lib/request-security";
import { recordAudit } from "@/lib/audit";
import { wholeCourseSourceIssue } from "@/lib/whole-course-assessment-source";
import { canDeleteCourseDraft, deleteStudioDraftRequest } from "@/lib/studio-draft-deletion";
import { getLtiTool, validateToolTarget } from "@/lib/lti-platform";
import { learnerInteractive } from "@/lib/interactive-activities";
import { applyRequiredActivityPolicy, ensureStructuredLearningActivities } from "@/lib/structured-learning-activities";

type CourseRow = {
  id: number; code: string; title: string; discipline: string; description: string; materials_json: string; activities_json: string; assessment_modes_json: string;
  assessment_config_json: string; design_json: string; gate_required: number; question_limit: number; certificate_enabled: number; certificate_preapproved: number; status: string;
  approval_authority: string | null; approval_meeting_date: string | null; approval_reference: string | null; approval_decision: string | null; approval_conditions: string | null; approval_conditions_satisfied: number; approval_effective_date: string | null; approval_review_date: string | null; approval_document_reference: string | null; approval_recorded_by_email: string | null; approval_recorded_at: string | null;
  created_by_email: string; facilitator_name: string | null; activated_at: string | null; submitted_at: string | null; review_comment: string | null; reviewed_by_email: string | null; reviewed_at: string | null; version_number: number; updated_at: string | null; created_at: string;
};

const parseJson = <T>(value: string, fallback: T) => { try { return JSON.parse(value || "") as T; } catch { return fallback; } };

function normalizeUrl(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return undefined;
  try { const url = new URL(raw); return ["http:", "https:"].includes(url.protocol) ? url.toString().slice(0, 3000) : undefined; } catch { return undefined; }
}

function normalizeMaterials(value: unknown): CourseMaterialRecord[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 250).map((entry, index) => {
    const item = entry && typeof entry === "object" ? entry as Partial<CourseMaterialRecord> : {};
    const readableHtml = sanitizeReadableHtml(String(item.readableHtml ?? ""));
    const plainText = plainTextFromHtml(readableHtml) || String(item.plainText ?? "").trim().slice(0, 300_000);
    const outcomeIds = Array.isArray(item.outcomeIds) ? item.outcomeIds.map((outcome) => String(outcome).slice(0, 80)).filter(Boolean).slice(0, 20) : [];
    const fileKey = /^course-materials\/[a-zA-Z0-9/_\-.]+$/.test(String(item.fileKey ?? "")) ? String(item.fileKey) : undefined;
    const inlineAssetKeys = Array.isArray(item.inlineAssetKeys)
      ? item.inlineAssetKeys.map(String).filter((key) => /^course-materials\/[a-zA-Z0-9/_\-.]+$/.test(key)).slice(0, 40)
      : [];
    const url = normalizeUrl(item.url);
    const hasOriginalFile = Boolean(fileKey || item.fileName || item.mimeType);
    return {
      id: String(item.id || `material-${index + 1}`).slice(0, 80), title: String(item.title || "Untitled learning block").trim().slice(0, 240),
      kind: String(item.kind || "Read").trim().slice(0, 50), source: String(item.source || "Course author").trim().slice(0, 240),
      url, externalUrl: normalizeUrl(item.externalUrl), fileKey, inlineAssetKeys: inlineAssetKeys.length ? inlineAssetKeys : undefined,
      fileName: hasOriginalFile ? String(item.fileName || "course-material").slice(0, 240) : undefined,
      mimeType: hasOriginalFile ? String(item.mimeType || "application/octet-stream").slice(0, 120) : undefined,
      readableHtml: readableHtml || undefined, plainText: plainText || undefined,
      sectionId: String(item.sectionId || "").slice(0, 80) || undefined, sectionTitle: String(item.sectionTitle || "").trim().slice(0, 200) || undefined,
      unitTitle: String(item.unitTitle || "").trim().slice(0, 200) || undefined,
      estimatedMinutes: Math.min(600, Math.max(1, Number(item.estimatedMinutes) || Math.ceil((plainText.split(/\s+/).filter(Boolean).length || 200) / 200))),
      outcomeIds, accessibilityChecked: Boolean(item.accessibilityChecked), license: String(item.license || "").trim().slice(0, 200) || undefined,
      transcript: String(item.transcript || "").slice(0, 300_000) || undefined,
      transcriptLanguage: String(item.transcriptLanguage || "").slice(0, 80) || undefined,
      transcriptSource: String(item.transcriptSource || "").slice(0, 240) || undefined, transcriptPublished: Boolean(item.transcriptPublished),
      displayMode: item.displayMode === "new_tab" ? "new_tab" : "in_frame",
      linkedVideoUrl: normalizeUrl(item.linkedVideoUrl), linkedVideoDisplay: item.linkedVideoDisplay === "new_tab" ? "new_tab" : "in_frame",
      suppressEmbeddedActivity: item.suppressEmbeddedActivity === true, required: item.required !== false, developmentPending: Boolean(item.developmentPending), alignmentReason: String(item.alignmentReason || "").slice(0, 1200) || undefined, alignmentConfirmed: item.alignmentConfirmed === false ? false : item.alignmentConfirmed === true ? true : undefined, sourceExcerpt: String(item.sourceExcerpt || "").slice(0, 2000) || undefined, sourceReferences: Array.isArray(item.sourceReferences) ? item.sourceReferences.slice(0, 5).map(r => ({ label: String(r.label || "").slice(0, 240), page: Number.isInteger(r.page) && Number(r.page)>0 ? r.page : undefined, timestampSeconds: Number.isFinite(r.timestampSeconds) && Number(r.timestampSeconds)>=0 ? r.timestampSeconds : undefined })) : undefined,
    };
  });
}

function present(row: CourseRow) {
  return {
    id: row.id, code: row.code, title: row.title, discipline: row.discipline, description: row.description,
    materials: normalizeMaterials(parseJson<CourseMaterialRecord[]>(row.materials_json, [])), activities: ensureStructuredLearningActivities(normalizeMaterials(parseJson<CourseMaterialRecord[]>(row.materials_json, [])), parseJson<unknown[]>(row.activities_json, [])),
    assessmentModes: parseJson<string[]>(row.assessment_modes_json, []), assessmentConfig: parseJson<Record<string, unknown>>(row.assessment_config_json, {}),
    design: normalizeCourseDesign(parseJson(row.design_json, {})), gateRequired: Boolean(row.gate_required), questionLimit: row.question_limit,
    certificateEnabled: Boolean(row.certificate_enabled), certificatePreapproved: Boolean(row.certificate_preapproved), status: row.status, createdByEmail: row.created_by_email,
    approvalRecord: { authorityName: row.approval_authority, meetingDate: row.approval_meeting_date, reference: row.approval_reference, decision: row.approval_decision, conditions: row.approval_conditions, conditionsSatisfied: Boolean(row.approval_conditions_satisfied), effectiveDate: row.approval_effective_date, reviewDate: row.approval_review_date, documentReference: row.approval_document_reference, recordedByEmail: row.approval_recorded_by_email, recordedAt: row.approval_recorded_at, certificatePreapproved: Boolean(row.certificate_preapproved) },
    facilitatorName: row.facilitator_name ?? row.created_by_email, activatedAt: row.activated_at, submittedAt: row.submitted_at,
    reviewComment: row.review_comment, reviewedByEmail: row.reviewed_by_email, reviewedAt: row.reviewed_at,
    versionNumber: row.version_number || 1, updatedAt: row.updated_at ?? row.created_at, createdAt: row.created_at,
  };
}

type PresentedCourse = ReturnType<typeof present>;

function learnerVisibleCourse(course: PresentedCourse) {
  const {
    approvalRecord: _approvalRecord,
    certificatePreapproved: _certificatePreapproved,
    reviewComment: _reviewComment,
    reviewedByEmail: _reviewedByEmail,
    reviewedAt: _reviewedAt,
    submittedAt: _submittedAt,
    activities: internalActivities,
    ...safe
  } = course;

  const activities = internalActivities.map((activity) => ({
    lab: activity.lab,
    interactive: activity.interactive ? learnerInteractive(activity.interactive) : undefined,
    lti: activity.lti,
    id: activity.id,
    kind: activity.kind,
    title: activity.title,
    instructions: activity.instructions,
    required: activity.required,
    passMark: activity.passMark,
    attemptsAllowed: activity.attemptsAllowed,
    maxMark: activity.maxMark,
    dueAt: activity.dueAt,
    practicalId: activity.practicalId,
    discipline: activity.discipline,
    sectionId: activity.sectionId,
    sectionTitle: activity.sectionTitle,
    materialId: activity.materialId,
    uploadForActivityId: activity.uploadForActivityId,
    responseType: activity.responseType,
    responseEntryMode: activity.responseEntryMode,
    gradingMode: activity.gradingMode,
    gradingTiming: activity.gradingTiming,
    promptImageUrl: activity.promptImageUrl,
    promptImageAlt: activity.promptImageAlt,
    promptImagePlacement: activity.promptImagePlacement,
    promptImageSize: activity.promptImageSize,
  }));

  return { ...safe, activities };
}

type LearnerPresentedCourse = ReturnType<typeof learnerVisibleCourse>;


function catalogueOnly(course: LearnerPresentedCourse) {
  return {
    ...course,
    enrolled: false,
    materials: course.materials.map((m) => ({
      id: m.id,
      title: m.title,
      kind: m.kind,
      source: m.source,
      sectionId: m.sectionId,
      sectionTitle: m.sectionTitle,
      unitTitle: m.unitTitle,
      estimatedMinutes: m.estimatedMinutes,
      outcomeIds: m.outcomeIds,
      required: m.required,
    })),
    activities: course.activities.map((activity) => ({
      id: activity.id,
      kind: activity.kind,
      title: activity.title,
      required: activity.required,
      passMark: activity.passMark,
    })),
    assessmentConfig: {
      passMark: Number((course.assessmentConfig as { passMark?: number }).passMark) || 70,
      attempts: String((course.assessmentConfig as { attempts?: string }).attempts || "1"),
      questionCount: questionsForAssessment(course.assessmentConfig as AssessmentConfigRecord, course.questionLimit).length,
    },
  };
}


function attachBroaderCredentialLinks(courses: PresentedCourse[]) {
  const broader = courses.filter((course) => course.status === "active" && course.design.credentialStructure === "broader" && course.design.componentCredentialCodes.length >= 2);
  return courses.map((course) => {
    if (course.design.credentialStructure === "broader") return course;
    const parent = broader.find((item) => item.design.componentCredentialCodes.includes(course.code.toUpperCase()));
    if (!parent) return course;
    return { ...course, design: { ...course.design, broaderCredentialCode: parent.code, broaderCredentialTitle: parent.title, broaderCredentialRequiredCodes: parent.design.componentCredentialCodes } };
  });
}

async function validateBroaderComponentsForReview(design: ReturnType<typeof normalizeCourseDesign>, courseCode: string) {
  if (design.credentialStructure !== "broader") return "";
  const accessError=getRawDb().read(db=>audienceCompatibilityNative(db,"course",courseCode,design.componentCredentialCodes));if(accessError)return accessError;
  const codes = [...new Set(design.componentCredentialCodes.map((item) => item.trim().toUpperCase()).filter(Boolean))];
  if (codes.length < 2) return "Select at least two existing active component microcredentials for the broader credential.";
  if (codes.includes(courseCode.trim().toUpperCase())) return "A broader credential cannot include itself as a component.";
  const db = getRawDb();
  const placeholders = codes.map(() => "?").join(",");
  const rows = await db.prepare(`SELECT code,title,status,design_json FROM course_drafts WHERE code IN (${placeholders})`).bind(...codes).all<{ code:string; title:string; status:string; design_json:string }>();
  const byCode = new Map(rows.results.map((row) => [row.code.toUpperCase(), row]));
  const missing = codes.filter((code) => !byCode.has(code));
  if (missing.length) return `Build the component credential${missing.length === 1 ? "" : "s"} first: ${missing.join(", ")}.`;
  const inactive = codes.filter((code) => byCode.get(code)?.status !== "active");
  if (inactive.length) return `These component credentials must be approved and active before the broader credential can be submitted: ${inactive.join(", ")}.`;
  const nested = codes.filter((code) => {
    const row = byCode.get(code); if (!row) return false;
    try { return normalizeCourseDesign(JSON.parse(row.design_json || "{}")).credentialStructure === "broader"; } catch { return false; }
  });
  if (nested.length) return `Select individual/component microcredentials rather than another broader credential: ${nested.join(", ")}.`;
  const selected = new Set(codes);
  const componentDesigns = new Map(rows.results.map((row) => {
    try { return [row.code.toUpperCase(), normalizeCourseDesign(JSON.parse(row.design_json || "{}"))] as const; } catch { return [row.code.toUpperCase(), normalizeCourseDesign({})] as const; }
  }));
  for (const mapping of design.componentOutcomeMappings) {
    if (!selected.has(mapping.componentCourseCode)) return `Outcome mapping refers to an unselected component: ${mapping.componentCourseCode}.`;
    const component = componentDesigns.get(mapping.componentCourseCode);
    const available = new Set(component?.outcomes.map((outcome) => outcome.id) ?? []);
    if (mapping.componentOutcomeIds.some((id) => !available.has(id))) return `Outcome mapping for ${mapping.componentCourseCode} refers to an outcome that is no longer available. Review the mapping.`;
  }
  return "";
}

function normalizedPayload(payload: Record<string, unknown>) {
  const title = String(payload.title ?? "").trim().slice(0, 240); const code = String(payload.code ?? "").trim().toUpperCase().slice(0, 80);
  const discipline = String(payload.discipline ?? "").trim().slice(0, 160); const description = String(payload.description ?? "").trim().slice(0, 5000);
  const design = normalizeCourseDesign(payload.design); const submittedMaterials = normalizeMaterials(payload.materials);
  const submittedActivities = Array.isArray(payload.activities) ? payload.activities.slice(0, 100) : [];
  const submittedAssessmentModes = Array.isArray(payload.assessmentModes) ? payload.assessmentModes.map(String).slice(0, 20) : [];
  const submittedAssessmentConfig = payload.assessmentConfig && typeof payload.assessmentConfig === "object" ? payload.assessmentConfig as Record<string, unknown> : {};
  // A broader credential is a consolidation record. Component learning content, activities and assessment remain owned by the approved component credentials.
  const materials = design.credentialStructure === "broader" ? [] : submittedMaterials;
  const activities = design.credentialStructure === "broader" ? [] : applyRequiredActivityPolicy(materials, submittedActivities);
  const assessmentModes = design.credentialStructure === "broader" ? [] : submittedAssessmentModes;
  const assessmentConfig = { ...submittedAssessmentConfig, passMark: FINAL_ASSESSMENT_PASS_MARK, progressionPolicy: REQUIRED_ACTIVITY_POLICY, ...(design.credentialStructure === "broader" ? { questions: [], questionFiles: [], wholeCourse: undefined } : {}) };
  const questions = Array.isArray(assessmentConfig.questions) ? assessmentConfig.questions : [];
  const questionLimit = assessmentQuestionLimit(payload.questionLimit, 10);
  const quality = evaluateCourseQuality({ title, description, design, materials, questionCount: questions.slice(0, questionLimit).length, assessmentConfig: assessmentConfig as AssessmentConfigRecord, activities: activities as Parameters<typeof evaluateCourseQuality>[0]["activities"] });
  return { title, code, discipline, description, design, materials, activities, assessmentModes, assessmentConfig, questionLimit, quality };
}

async function validateExternalActivities(materials: CourseMaterialRecord[], activities: unknown[]) {
  for (const activity of ensureStructuredLearningActivities(materials,activities).filter(a=>a.lti)) {
    try { const tool = await getLtiTool(activity.lti!.toolId); validateToolTarget(tool,activity.lti!.launchUrl); }
    catch (e) { return Response.json({error:e instanceof Error?e.message:"Invalid external activity."},{status:400}); }
  }
  return null;
}

function validateForReview(course: ReturnType<typeof normalizedPayload>) {
  if (!course.title || !course.code || !course.discipline) return "Course title, code and discipline are required.";
  const sourceIssue = wholeCourseSourceIssue(course.design, course.materials, course.assessmentConfig as AssessmentConfigRecord);
  if (sourceIssue) return sourceIssue;
  if (!course.quality.ready) {
    const missing = course.quality.checks.filter((check) => !check.passed).map((check) => check.label).join(", ");
    return `Complete the publish-readiness checks before review: ${missing}.`;
  }
  return "";
}

export async function GET(request: Request) {
  const account = await requireActiveProfile();
  if (account.error || !account.profile) return account.error;
  const select = "SELECT c.*, u.full_name AS facilitator_name FROM course_drafts c LEFT JOIN users u ON u.email = c.created_by_email";
  const params = new URL(request.url).searchParams;
  const code = (params.get("code") || "").trim().toUpperCase().slice(0, 80);
  const offset = Math.max(0, Math.floor(Number(params.get("offset")) || 0));
  const limit = Math.min(250, Math.max(1, Math.floor(Number(params.get("limit")) || 100)));
  const filter = code ? " AND c.code = ?" : "";
  const codeValues = code ? [code] : [];
  const db = getRawDb(); let rows;
  const audience=courseDiscoverySql("c.code",account.profile);
  if (account.profile.role === "learner") rows = await db.prepare(`${select} WHERE c.status = 'active' AND ${audience.sql}${filter} ORDER BY c.activated_at DESC, c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`).bind(...audience.values, ...codeValues, limit + 1, offset).all<CourseRow>();
  else if (account.profile.role === "facilitator") rows = await db.prepare(`${select} WHERE ${audience.sql} AND (c.created_by_email = ? OR c.status = 'active' OR EXISTS (SELECT 1 FROM course_team t WHERE t.course_code=c.code AND t.user_email=?))${filter} ORDER BY c.updated_at DESC, c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`).bind(...audience.values,account.profile.email, account.profile.email, ...codeValues, limit + 1, offset).all<CourseRow>();
  else rows = await db.prepare(`${select} WHERE 1=1${filter} ORDER BY CASE c.status WHEN 'pending_review' THEN 0 WHEN 'active' THEN 1 WHEN 'draft' THEN 2 ELSE 3 END, c.updated_at DESC, c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`).bind(...audience.values, ...codeValues, limit + 1, offset).all<CourseRow>();
  const nextOffset = rows.results.length > limit ? offset + limit : null;
  rows.results = rows.results.slice(0, limit);
  if(account.profile.role==="learner") { for(const row of rows.results) {const enrolled=await enrolledCourse(account.profile.email,row.code);if(enrolled)Object.assign(row,enrolled);} }
  const presented = attachBroaderCredentialLinks(rows.results.map(present)).map(course => {
    const terms=getRawDb().read(db=>account.profile!.role==="learner"?learnerBillingNative(db,"course",course.code,account.profile!.email):currentBillingNative(db,"course",course.code));
    const parent=course.design.broaderCredentialCode;
    return {...course, billing: terms, ...(account.profile!.role==="learner"?{finance:learnerFinance("course",course.code,account.profile!.email)}:{}), design:{...course.design,priceGhs:terms.enrollmentPesewas/100,certificateFeeGhs:terms.certificatePesewas/100,...(parent&&!audienceAllowed("course",parent,account.profile)?{broaderCredentialCode:"",broaderCredentialTitle:"",broaderCredentialRequiredCodes:[]}: {})}};
  });
  if(account.profile.role==="learner") { const courses=[];for(const course of presented.filter(c=>c.design.credentialStructure!=="broader")){const enrolled=await enrolledCourse(account.profile.email,course.code);const safe=learnerVisibleCourse(course);if(enrolled){const record=await learnerCourseRecord(account.profile.email,course.code);const design=course.design;if(design.delivery.identityRequired==="before_learning"&&account.profile.identity_status!=="verified"){courses.push({...catalogueOnly(safe),enrolled:true,identityRequired:true});}else courses.push({...safe,enrolled:true,progress:record?.progress??0,resumeUrl:record?.resumeUrl,lastActivityAt:record?.lastActivityAt,assessmentConfig:learnerSafeAssessmentConfig(course.assessmentConfig as AssessmentConfigRecord,course.questionLimit)});}else courses.push(catalogueOnly(safe));}return Response.json({courses,nextOffset});}
  const canDelete = db.read(native => new Set(rows.results.filter(row => canDeleteCourseDraft(native, row, account.profile!.email)).map(row => row.id)));
  const staffCourses=[];
  for(const course of presented) {
    const canView=await coursePermission(account.profile,course.code,"view");
    const canEdit=await coursePermission(account.profile,course.code,"teach");
    staffCourses.push(canView?{...course,canEdit,canDelete:canDelete.has(course.id),canView:true}:{...catalogueOnly(learnerVisibleCourse(course)),canEdit:false,canView:false});
  }
  return Response.json({ courses: staffCourses, nextOffset });
}

export async function POST(request: Request) {
  const originError=rejectCrossSiteMutation(request);if(originError)return originError;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const payload = await request.json() as Record<string, unknown>; const course = normalizedPayload(payload);
  if(account.profile.role!=="admin"){course.design.priceGhs=0;course.design.certificateFeeGhs=0;}
  const externalError = await validateExternalActivities(course.materials,course.activities); if(externalError)return externalError;
  if (!course.title || !course.code || !course.discipline) return Response.json({ error: "Course title, code and discipline are required." }, { status: 400 });
  const submissionMode = payload.submissionMode === "review" ? "review" : "draft";
  if (submissionMode === "review") { const error = validateForReview(course); if (error) return Response.json({ error, quality: course.quality }, { status: 400 }); const componentError = await validateBroaderComponentsForReview(course.design, course.code); if (componentError) return Response.json({ error: componentError, quality: course.quality }, { status: 400 }); }
  const status = submissionMode === "review" ? "pending_review" : "draft";
  const actor = account.profile;
  const id = getRawDb().transaction(db => {
    if (db.prepare("SELECT id FROM course_drafts WHERE code = ? LIMIT 1").get(course.code)) return null;
    const result = db.prepare("INSERT INTO course_drafts (code, title, discipline, description, materials_json, activities_json, assessment_modes_json, assessment_config_json, design_json, gate_required, question_limit, certificate_enabled, status, created_by_email, submitted_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'pending_review' THEN CURRENT_TIMESTAMP ELSE NULL END, CURRENT_TIMESTAMP)")
      .run(course.code, course.title, course.discipline, course.description, JSON.stringify(course.materials), JSON.stringify(course.activities), JSON.stringify(course.assessmentModes), JSON.stringify(course.assessmentConfig), JSON.stringify(course.design), payload.gateRequired === false ? 0 : 1, course.questionLimit, payload.certificateEnabled === false ? 0 : 1, status, actor.email, status);
    if (course.design.initialAudience === "private") {
      db.prepare("INSERT INTO offering_access(offering_kind,offering_code,visibility,updated_by) VALUES('course',?,'private',?)").run(course.code, actor.email);
    }
    return Number(result.lastInsertRowid);
  });
  if (id === null) return Response.json({ error: "That course code is already in use. Choose a different code for this new course, or open the existing course.", errorCode: "COURSE_CODE_IN_USE" }, { status: 409 });
  await recordAudit(actor.email,"course.created",{courseCode:course.code,status});
  return Response.json({ course: { id, code: course.code, title: course.title, discipline: course.discipline, status, versionNumber: 1 }, quality: course.quality }, { status: 201 });
}

export async function PUT(request: Request) {
  const originError=rejectCrossSiteMutation(request);if(originError)return originError;
  const account = await requireActiveProfile(["facilitator", "admin"]);
  if (account.error || !account.profile) return account.error;
  const payload = await request.json() as Record<string, unknown>; const id = Number(payload.id); const expectedVersion = Number(payload.expectedVersion);
  if (!Number.isInteger(id) || id < 1 || !Number.isInteger(expectedVersion) || expectedVersion < 1) return Response.json({ error: "A valid draft and version are required." }, { status: 400 });
  const db = getRawDb();
  const existing = await db.prepare("SELECT created_by_email, status, version_number FROM course_drafts WHERE id = ? LIMIT 1").bind(id).first<{ created_by_email: string; status: string; version_number: number }>();
  if (!existing) return Response.json({ error: "Course draft was not found." }, { status: 404 });
  if (!await coursePermission(account.profile, (await db.prepare("SELECT code FROM course_drafts WHERE id=?").bind(id).first<{code:string}>())?.code||"", "teach")) return Response.json({ error: "You can edit only your own course drafts." }, { status: 403 });
  if (!["draft", "rejected"].includes(existing.status)) return Response.json({ error: "Only an editable course draft can be saved. Published work requires a controlled revision or an administrator decision." }, { status: 409 });
  if (existing.version_number !== expectedVersion) return Response.json({ error: "This draft changed in another session. Reload the latest version before saving." }, { status: 409 });
  const course = normalizedPayload(payload);
  const prior = await db.prepare("SELECT code,design_json FROM course_drafts WHERE id=?").bind(id).first<{code:string;design_json:string}>();
  if(prior && prior.code!==course.code) return Response.json({error:"The saved offering code is permanent. Duplicate the course to create a different offering."},{status:409});
  if(account.profile.role!=="admin" && prior){const fees=normalizeCourseDesign(parseJson(prior.design_json,{}));course.design.priceGhs=fees.priceGhs;course.design.certificateFeeGhs=fees.certificateFeeGhs;}
  const externalError = await validateExternalActivities(course.materials,course.activities); if(externalError)return externalError;
  if (!course.title || !course.code || !course.discipline) return Response.json({ error: "Course title, code and discipline are required." }, { status: 400 });
  const duplicate = await db.prepare("SELECT id FROM course_drafts WHERE code = ? AND id <> ? LIMIT 1").bind(course.code, id).first();
  if (duplicate) return Response.json({ error: "That course code belongs to another course." }, { status: 409 });
  const submissionMode = payload.submissionMode === "review" ? "review" : "draft";
  if (submissionMode === "review") { const error = validateForReview(course); if (error) return Response.json({ error, quality: course.quality }, { status: 400 }); const componentError = await validateBroaderComponentsForReview(course.design, course.code); if (componentError) return Response.json({ error: componentError, quality: course.quality }, { status: 400 }); }
  const status = submissionMode === "review" ? "pending_review" : "draft";
  const result = await db.prepare("UPDATE course_drafts SET code = ?, title = ?, discipline = ?, description = ?, materials_json = ?, activities_json = ?, assessment_modes_json = ?, assessment_config_json = ?, design_json = ?, gate_required = ?, question_limit = ?, certificate_enabled = ?, status = ?, version_number = version_number + 1, submitted_at = CASE WHEN ? = 'pending_review' THEN CURRENT_TIMESTAMP ELSE submitted_at END, review_comment = CASE WHEN ? = 'pending_review' THEN NULL ELSE review_comment END, reviewed_by_email = CASE WHEN ? = 'pending_review' THEN NULL ELSE reviewed_by_email END, reviewed_at = CASE WHEN ? = 'pending_review' THEN NULL ELSE reviewed_at END, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND version_number = ? AND status = ?")
    .bind(course.code, course.title, course.discipline, course.description, JSON.stringify(course.materials), JSON.stringify(course.activities), JSON.stringify(course.assessmentModes), JSON.stringify(course.assessmentConfig), JSON.stringify(course.design), payload.gateRequired === false ? 0 : 1, course.questionLimit, payload.certificateEnabled === false ? 0 : 1, status, status, status, status, status, id, expectedVersion, existing.status).run();
  if (!result.meta.changes) return Response.json({ error: "The draft version changed before it could be saved." }, { status: 409 });
  await recordAudit(account.profile.email,"course.saved",{courseId:id,courseCode:course.code,status,version:expectedVersion+1});
  return Response.json({ course: { id, code: course.code, title: course.title, status, versionNumber: expectedVersion + 1 }, quality: course.quality });
}

export async function PATCH(request: Request) {
  const originError=rejectCrossSiteMutation(request);if(originError)return originError;
  const account = await requireActiveProfile(["admin"]);
  if (account.error || !account.profile) return account.error;
  const payload = await request.json() as {
    id?: number;
    expectedVersion?: number;
    status?: "active" | "rejected";
    comment?: string;
    approvalRecord?: {
      authorityName?: string; meetingDate?: string; reference?: string; decision?: "approved" | "approved_with_conditions";
      conditions?: string; conditionsSatisfied?: boolean; effectiveDate?: string; reviewDate?: string; documentReference?: string; certificatePreapproved?: boolean;
    };
  };
  if (!payload.id || !["active", "rejected"].includes(payload.status ?? "")) return Response.json({ error: "Choose a course and valid review decision." }, { status: 400 });
  const reviewComment = String(payload.comment ?? "").trim().slice(0, 4000);
  if (payload.status === "rejected" && !reviewComment) return Response.json({ error: "Add a review comment explaining what the facilitator must change before returning the course." }, { status: 400 });
  const active = payload.status === "active"; const db = getRawDb();
  const course = await db.prepare("SELECT code, title, description, design_json, materials_json, activities_json, assessment_config_json, certificate_enabled, created_by_email, status, version_number, question_limit FROM course_drafts WHERE id = ? LIMIT 1").bind(payload.id).first<Pick<CourseRow, "code" | "title" | "description" | "design_json" | "materials_json" | "activities_json" | "assessment_config_json" | "certificate_enabled" | "created_by_email" | "status" | "version_number" | "question_limit">>();
  if (!course) return Response.json({ error: "Course was not found." }, { status: 404 });
  if (course.status !== "pending_review" || (payload.expectedVersion !== undefined && payload.expectedVersion !== course.version_number)) {
    return Response.json({ error: "The submission has changed or is no longer awaiting review. Close this review and refresh the queue." }, { status: 409 });
  }
  if (active) {
    const design = normalizeCourseDesign(parseJson(course.design_json, {})); const materials = normalizeMaterials(parseJson(course.materials_json, []));
    const audienceError=await validateBroaderComponentsForReview(design,course.code);if(audienceError)return Response.json({error:audienceError},{status:409});
    const assessment = parseJson<AssessmentConfigRecord>(course.assessment_config_json, {});
    const sourceIssue = wholeCourseSourceIssue(design, materials, assessment);
    if (sourceIssue) return Response.json({ error: sourceIssue }, { status: 409 });
    const activities=parseJson<Parameters<typeof evaluateCourseQuality>[0]["activities"]>(course.activities_json,[]);
    const externalError = await validateExternalActivities(materials,activities || []); if(externalError)return externalError;
    const quality = evaluateCourseQuality({ title: course.title, description: course.description, design, materials, questionCount: Math.min(course.question_limit || 10, assessment.questions?.length ?? 0), assessmentConfig:assessment,activities });
    if(!quality.ready)return Response.json({error:"Publishing is blocked until every readiness check passes.",quality},{status:409});
    const approval = payload.approvalRecord ?? {};
    const authorityName = String(approval.authorityName ?? "").trim().slice(0, 300);
    const meetingDate = String(approval.meetingDate ?? "").trim().slice(0, 40);
    const reference = String(approval.reference ?? "").trim().slice(0, 240);
    const decision = approval.decision;
    const conditions = String(approval.conditions ?? "").trim().slice(0, 4000);
    if (!authorityName || !meetingDate || !reference || !["approved", "approved_with_conditions"].includes(decision ?? "")) return Response.json({ error: "Record the committee/authority, meeting date, decision and minute/reference number before activation." }, { status: 400 });
    if (decision === "approved_with_conditions" && !conditions) return Response.json({ error: "Record the conditions attached to the committee decision." }, { status: 400 });
    if (decision === "approved_with_conditions" && !approval.conditionsSatisfied) return Response.json({ error: "Confirm that all approval conditions are satisfied before activation." }, { status: 409 });
    if (course.certificate_enabled && !approval.certificatePreapproved) return Response.json({ error: "Confirm that certificate issuance is pre-authorised for this approved programme before activation." }, { status: 409 });
  }
  const decisionComment = reviewComment || (active ? "Academic approval recorded and course published." : null);
  const approval = payload.approvalRecord ?? {};
  const result = active
    ? await db.prepare("UPDATE course_drafts SET status = ?, activated_by_email = ?, activated_at = CURRENT_TIMESTAMP, review_comment = ?, reviewed_by_email = ?, reviewed_at = CURRENT_TIMESTAMP, certificate_preapproved = ?, approval_authority = ?, approval_meeting_date = ?, approval_reference = ?, approval_decision = ?, approval_conditions = ?, approval_conditions_satisfied = ?, approval_effective_date = ?, approval_review_date = ?, approval_document_reference = ?, approval_recorded_by_email = ?, approval_recorded_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending_review' AND version_number = ?")
      .bind(payload.status, account.profile.email, decisionComment, account.profile.email, approval.certificatePreapproved ? 1 : 0, String(approval.authorityName ?? "").trim().slice(0, 300), String(approval.meetingDate ?? "").trim().slice(0, 40), String(approval.reference ?? "").trim().slice(0, 240), approval.decision ?? null, String(approval.conditions ?? "").trim().slice(0, 4000) || null, approval.conditionsSatisfied ? 1 : 0, String(approval.effectiveDate ?? "").trim().slice(0, 40) || null, String(approval.reviewDate ?? "").trim().slice(0, 40) || null, String(approval.documentReference ?? "").trim().slice(0, 500) || null, account.profile.email, payload.id, course.version_number).run()
    : await db.prepare("UPDATE course_drafts SET status = ?, activated_by_email = NULL, activated_at = NULL, review_comment = ?, reviewed_by_email = ?, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending_review' AND version_number = ?")
      .bind(payload.status, decisionComment, account.profile.email, payload.id, course.version_number).run();
  if (!result.meta.changes) return Response.json({ error: "Another reviewer has already decided on this submission. Refresh the queue." }, { status: 409 });
  await recordAudit(account.profile.email,active?"course.activated_from_committee_record":"course.returned",{courseId:payload.id,courseCode:course.code,comment:decisionComment,approvalReference:active?payload.approvalRecord?.reference:null,approvalAuthority:active?payload.approvalRecord?.authorityName:null});
  if (active) {
    let activities: { id?: string; kind?: string; title?: string; instructions?: string; notebookKey?: string; notebookFileName?: string; templateUrl?: string; rubric?: string; maxMark?: number; passMark?: number; attemptsAllowed?: number; dueAt?: string; sectionId?: string; gradingMode?: string }[] = [];
    try { activities = JSON.parse(course.activities_json || "[]") as typeof activities; } catch { activities = []; }
    for (const activity of activities.filter((item) => item.kind === "colab" && item.notebookKey && item.notebookFileName)) {
      const title = activity.title ?? "Colab coding activity";
      const values = [activity.instructions ?? "Complete the notebook in free Google Colab and submit your evidence.", activity.notebookKey, activity.notebookFileName, activity.templateUrl || null, activity.rubric ?? "Assess correctness, interpretation and reproducibility.", Math.min(1000, Math.max(1, Number(activity.maxMark) || 100)), Math.min(100, Math.max(1, Number(activity.passMark) || 60)), Math.min(10, Math.max(1, Number(activity.attemptsAllowed) || 2)), activity.dueAt || null, activity.sectionId || null, activity.gradingMode || "ai_auto"] as const;
      const exists = await db.prepare("SELECT id FROM colab_assignments WHERE course_code = ? AND title = ? LIMIT 1").bind(course.code, title).first<{ id: number }>();
      if (exists) {
        await db.prepare("UPDATE colab_assignments SET instructions=?,template_file_key=?,template_file_name=?,template_url=?,rubric=?,max_mark=?,pass_mark=?,attempts_allowed=?,due_at=?,section_id=?,grading_mode=?,status='active' WHERE id=?")
          .bind(...values, exists.id).run();
      } else {
        await db.prepare("INSERT INTO colab_assignments (course_code, title, instructions, template_file_key, template_file_name, template_url, rubric, max_mark, pass_mark, attempts_allowed, due_at, section_id, grading_mode, status, created_by_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)")
          .bind(course.code, title, ...values, course.created_by_email).run();
      }
    }
  }
  await notifyTeachers(course.code,`course-decision-${payload.id}-${Date.now()}`,"Course governance decision",`The course status is ${payload.status}. Open the course studio to review the recorded decision.`);
  return Response.json({ updated: true, status: payload.status });
}

export function DELETE(request: Request) { return deleteStudioDraftRequest(request, "course"); }
