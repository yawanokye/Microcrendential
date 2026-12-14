"use client";

import { AiCourseDesigner, type AiAgentResumeRequest, type AiStudioReviewRequest, type CourseAiMeta } from "@/components/ai-course-designer";
import { assertRedesignOutline, assertRedesignTarget } from "@/lib/course-redesign";
import { AiStudioHome, type SavedCourseAiJob } from "@/components/ai-studio-home";
import { readAiJourney, type AiJourney, type AiJourneyEvent, type AiNext } from "@/lib/ai-design-progress";
import { CorporateAssessmentSettings } from "@/components/corporate-assessment-settings";
import { CorporateAssessmentReview } from "@/components/corporate-assessment-review";
import { CorporateAssessmentLearner, type AssuranceClientSession } from "@/components/corporate-assessment-learner";
import { assuranceEnabled } from "@/lib/assessment-assurance-policy";
import { LearningDiscoveryHeader } from "@/components/learning-discovery";
import { CourseLearningNavigation, type CourseWorkspaceView } from "@/components/course-learning-navigation";
import { LearnerCourseGrades } from "@/components/learner-course-grades";
import { LearnerAccountMenu, LearnerResourceCentre } from "@/components/learner-account-menu";
import { LearnerNotes } from "@/components/learner-notes";
import { activitySectionIndex, materialKey, materialSectionIndex, nextRequiredCourseStep } from "@/lib/course-outline";
import { discoveryLink } from "@/lib/learning-discovery";
import { CatalogueManagement } from "@/components/catalogue-management";
import { ProgrammeWorkspace } from "@/components/programme-workspace";
import { calendarEventTime } from "@/lib/learner-calendar";
import { LearnerCalendar, UpcomingCalendarEvents } from "@/components/learner-calendar";
import { StudioQuestionBank, StudioAssessmentSettings } from "@/components/studio-assessment-builder";
import { StudioAssessmentAi } from "@/components/studio-assessment-ai";
import { StudioEssayRubric } from "@/components/studio-essay-rubric";
import { StudioMarkingReview } from "@/components/studio-marking-review";
import type { ActivityUploadDraft } from "@/components/studio-activity-upload";
import { learnerActivityInstructions, requestsPracticalEvidence } from "@/lib/learner-activity-instructions";
import { reviewedRubric } from "@/lib/rubric-text";
import { ActivityMarkingGuide, QuestionMarkingGuide } from "@/components/staff-marking-guide";
import { StudioWholeAssessment } from "@/components/studio-whole-assessment";
import type { WholeCourseAssessment, AssessmentSourceRef } from "@/lib/whole-course-assessment";
import { VideoQuestionGate } from "@/components/assessment-video-question";
import { DeleteStudioDraft } from "@/components/delete-studio-draft";
import { CourseDevelopmentReview } from "@/components/course-development-review";
import { studioIssueAction, type StudioIssueAction } from "@/lib/studio-issue-navigation";
import { accessibilityReviewItems } from "@/lib/course-accessibility";
import { AccessibilityReviewDialog, AccessibilityReviewList } from "@/components/studio-accessibility-review";
import { CourseApprovalPanel, CourseSubmissionDetails, type CourseReviewRecord } from "@/components/course-approval-panel";
import { PilotScopeSettings } from "@/components/pilot-scope-settings";
import { LearningLabAuthor } from "@/components/learning-lab-author";
import { LearningLabPlayer } from "@/components/learning-lab-player";
import { labSubmissionIssues } from "@/lib/learning-labs";
import { LessonStudioTools } from "@/components/lesson-studio-tools";
import { LessonActivityReviewDialog } from "@/components/lesson-activity-review-dialog";
import { linkActivityToLesson, suggestActivityLessonLinks } from "@/lib/activity-lesson-links";
import { lessonActivityReviewItems, type LessonActivityReviewItem } from "@/lib/lesson-activity-review";
import { ExternalActivityPlayer } from "@/components/external-activity-player";
import { AiAuthoringAdministration } from "@/components/ai-authoring-administration";
import { LiveAiVerification } from "@/components/live-ai-verification";
import { LtiAdministration } from "@/components/lti-administration";
import { InteractivePlayer } from "@/components/interactive-player";
import { gradeInteractive, interactiveLabels, learnerInteractive } from "@/lib/interactive-activities";
import { hasExistingStudioWork, lessonTitleKey, mergeAiDraft, type StudioAiSnapshot } from "@/lib/ai-draft-merge";
import { courseAuthorSource } from "@/lib/course-ai-display";
import { activityGradingLabel, applyRequiredActivityPolicy, type StructuredLearningActivity } from "@/lib/structured-learning-activities";
import { ACTIVITY_PASS_MARK, FINAL_ASSESSMENT_PASS_MARK, REQUIRED_ACTIVITY_POLICY } from "@/lib/learner-progression-policy";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  Activity, AlertTriangle, ArrowLeft, Award, Beaker, Bell, BookOpen, CalendarDays, CheckCircle2, ChevronDown, ChevronRight, CirclePlay, ClipboardCheck, Clock3,
  Code2, Download, Eye, FileCheck2, FileText, FlaskConical, Gauge, GraduationCap, GripVertical, HeartPulse, Layers3, LayoutDashboard, Menu,
  MessageSquareText, Microscope, Pencil, QrCode, RotateCcw, Search, Settings, ShieldCheck, Sigma, Sparkles, Stethoscope, Undo2, Upload, Users, Video, Wrench, X,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Toaster } from "@/components/ui/sonner";
import { UccBrandLockup, UccGrowthWordmark } from "@/components/ucc-brand";
import { toast } from "sonner";
import { DeliveryWorkspace, SupportWorkspace, DeliveryCourseSettings, StudioRecovery, LearnerCourseTools, saveWorkspace } from "@/components/delivery-workspaces";
import { fetchCourseCatalogue } from "@/lib/course-client";
import { assessmentReleaseIssue, assessmentRequired } from "@/lib/delivery-policy";
import { MAX_ASSESSMENT_BANK_SIZE, questionsForAssessment, validateAssessmentForPublication, type AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { assessmentPromptKey } from "@/lib/assessment-question-ai";
import { defaultCourseDesign, courseDesignForPurpose, type CourseAuthoringPurpose, evaluateCourseQuality, type CourseDesign, type CourseMaterialRecord } from "@/lib/course-design";
import type { CourseAiProposal } from "@/lib/course-ai";
import { buildIllustrativeCourseTemplate, type IllustrativeTemplateAssets } from "@/lib/illustrative-course";
import { labDisciplines, virtualPracticals, type LabDiscipline, type VirtualPractical } from "@/lib/virtual-labs";
import {
  certificateAchievementStatement, certificateAwardOptions, certificateConfigurationFromSnapshot, certificateEyebrow,
  certificateIssuanceOptions, certificatePartnershipStatement, certificateTitle, isCpdAward, requiresPartner,
  requiresPartnerSignatory, safeCertificateFilename, validateCertificateConfiguration,
} from "@/lib/certificate-policy";

type PairItem = { left: string; right: string; image?: string };
type AssessmentQuestion = { essayResponseFormat?: "typed" | "upload"; id: string; type: string; prompt: string; options: string[]; correctAnswer?: string; points: number; scheme?: string; feedbackCorrect?: string; feedbackIncorrect?: string; learnerAdvice?: string; outcomeIds?: string[]; pairs?: PairItem[]; pairOptions?: string[]; videoUrl?: string; videoMode?: "whole" | "part" | "pause"; videoStart?: number; videoEnd?: number; videoTranscript?: string; assessmentSources?: AssessmentSourceRef[]; whiteboardEnabled?: boolean; previewed?: boolean; approved?: boolean; gradingMode?: "rule" | "ai_auto" | "ai_luna" | "ai_terra"; responseEntryMode?: "type" | "paste" | "either" };
type AssessmentSourceFile = { name: string; size: string; type: string; key?: string; url?: string };
type CourseMaterial = CourseMaterialRecord;
type CourseActivity = StructuredLearningActivity;
type LearnerActivityStatus = { passed:boolean; status:string; mark:number|null; feedback:string; assessedAt:string|null; attemptNumber?:number|null; maximum?:number; passMark?:number; criteria?: { criterion:string; score:number; maximum:number; feedback:string }[]; model?:string|null };
export type Course = { finance?: {enrollment:{amountGhs:number;payer:string;fundedByOrganisation:boolean;requiresOrganisation:boolean;satisfied:boolean};certificate:{amountGhs:number;payer:string;requiresOrganisation:boolean;satisfied:boolean}}; resumeUrl?:string;lastActivityAt?:string;code: string; title: string; school: string; progress: number; modules: string; accent: string; next: string; enrolled?: boolean; discipline?: string; published?: boolean; description?: string; materials?: CourseMaterial[]; activities?: CourseActivity[]; assessmentConfig?: { passMark?: number; attempts?: string; questions?: AssessmentQuestion[]; questionCount?: number; progressionPolicy?: typeof REQUIRED_ACTIVITY_POLICY }; design?: CourseDesign; facilitatorName?: string; createdByEmail?: string; certificateEnabled?: boolean; status?: string; id?: number; versionNumber?: number; updatedAt?: string };
type CredentialPathway = { code: string; title: string; requiredCodes: string[]; components: { code: string; title: string; completed: boolean }[]; completedCodes: string[]; completedCount: number; totalCount: number; progress: number; complete: boolean };
type ColabAssignment = { id: number; courseCode: string; courseTitle: string; title: string; instructions: string; templateFileName: string; templateUrl?: string | null; openUrl: string; directOpen: boolean; rubric: string; maxMark: number; passMark: number; attemptsAllowed: number; dueAt?: string | null; sectionId?: string | null; gradingMode: "facilitator" | "ai_auto" | "ai_luna" | "ai_terra"; status: string; createdByEmail: string; createdAt: string; latestSubmission?: { id: number; status: string; mark?: number | null; passed: boolean; attemptNumber: number; feedback: string } | null };
type ColabSubmission = { id: number; assignmentId: number; assignmentTitle: string; courseCode: string; courseTitle: string; learnerEmail: string; learnerName: string; attemptNumber: number; submissionType: "file" | "link"; notebookFileName?: string | null; notebookUrl?: string | null; status: string; mark?: number | null; passed: boolean; feedback: string; maxMark: number; passMark: number; submittedAt: string; assessedAt?: string | null };
type VirtualLabSubmission = { id: number; practicalId: string; discipline: string; practicalTitle: string; learnerEmail: string; learnerName: string; attemptNumber: number; observations: { trial?: string; input?: number; result?: number; note?: string }[]; answers: Record<string, unknown>; report: string; evidenceFileName?: string | null; status: string; mark?: number | null; passed: boolean; feedback: string; competencyNote: string; submittedAt: string; assessedAt?: string | null };
type LabObservation = { trial: string; input: number; result: number; note: string };
type PortalRole = "learner" | "facilitator" | "admin";
type PlatformMode = "demonstration" | "official_pilot";
type PilotReadinessResponse = {
  status: "pilot_ready" | "action_required";
  checks: Record<string, boolean>;
  metrics: { activeCourses: number; learners: number; openSupportRequests: number };
  lastBackup: { createdAt: string; sizeBytes: number; checksum: string } | null;
};
type StudioStepId = "details" | "outcomes" | "content" | "activities" | "assessment" | "review";

const disciplines = ["Education", "Humanities & Social Sciences", "Business & Management", "Science", "Technology & Engineering", "Health Sciences", "Agriculture & Natural Resources", "Creative Arts & Design", "Interdisciplinary"];

const outcomeCapabilityOptions = [
  "Conceptual understanding",
  "Applied problem-solving",
  "Critical thinking",
  "Data literacy",
  "Digital capability",
  "Professional communication",
  "Research and inquiry",
  "Ethical decision-making",
  "Collaboration and leadership",
];

const outcomeAssessmentOptions = [
  "Objective knowledge check",
  "Applied assignment or practical evidence",
  "Case analysis",
  "Portfolio evidence",
  "Project or capstone",
  "Presentation or demonstration",
  "Reflective journal",
  "Observed practical assessment",
  "Oral assessment",
];

const recommendedSkillTags = [
  { name: "Critical thinking", detail: "Evaluate evidence and reach defensible conclusions." },
  { name: "Digital literacy", detail: "Use digital tools safely, effectively and responsibly." },
  { name: "Evidence-based decision-making", detail: "Apply credible evidence to practical choices." },
  { name: "Applied problem-solving", detail: "Resolve authentic professional or community problems." },
  { name: "Communication", detail: "Present ideas and evidence clearly for an audience." },
  { name: "Collaboration", detail: "Work productively with others toward shared outcomes." },
  { name: "Data literacy", detail: "Interpret, question and communicate with data." },
  { name: "Research and inquiry", detail: "Frame questions and investigate them systematically." },
];

const courses: Course[] = [
  { code: "UCC-MC 204", title: "Digital Pedagogy for Flexible Learning", school: "College of Education Studies", discipline: "Education", progress: 68, modules: "8 of 12 modules", accent: "gold", next: "Complete Module 9" },
  { code: "UCC-MC 118", title: "Data Analytics for Public Decisions", school: "College of Humanities & Legal Studies", discipline: "Business & Management", progress: 42, modules: "5 of 12 modules", accent: "teal", next: "Continue data lab" },
  { code: "UCC-MC 310", title: "Coastal Resilience & Community Practice", school: "School of Biological Sciences", discipline: "Science", progress: 83, modules: "10 of 12 modules", accent: "blue", next: "Submit field reflection" },
  { code: "DEMO 101", title: "Mixed-Media Learning Sandbox", school: "Platform Testing Unit", discipline: "Interdisciplinary", progress: 25, modules: "1 of 4 test activities", accent: "gold", next: "Test watch, read & code" },
  { code: "DEMO 202", title: "Synchronous Facilitation Lab", school: "Platform Testing Unit", discipline: "Education", progress: 50, modules: "2 of 4 test activities", accent: "teal", next: "Test live classroom" },
  { code: "DEMO 303", title: "Assessment & Progression Gate", school: "Platform Testing Unit", discipline: "Science", progress: 75, modules: "3 of 4 test activities", accent: "blue", next: "Test assessment gate" },
];

const liveSessions = [
  { day: "27", month: "AUG", title: "Designing authentic online assessment", course: "Digital Pedagogy", time: "10:00–11:30 GMT", host: "Dr. E. A. Mensah", status: "Tomorrow" },
  { day: "29", month: "AUG", title: "Applied data clinic", course: "Data Analytics", time: "14:00–15:00 GMT", host: "Prof. K. O. Arthur", status: "In 3 days" },
  { day: "02", month: "SEP", title: "Community evidence review", course: "Coastal Resilience", time: "09:00–10:30 GMT", host: "Dr. Aba Quansah", status: "Next week" },
];

type PortalNavItem = { href?: string; id: string; label: string; icon: typeof LayoutDashboard };
type PortalNavGroup = { label: string; items: PortalNavItem[] };

const roleNavigation: Record<PortalRole, PortalNavGroup[]> = {
  learner: [
    { label: "My journey", items: [
      { id: "overview", label: "Learning home", icon: LayoutDashboard },
      { id: "library", label: "Open Access Library", icon: BookOpen, href: "/library" },
      { id: "explore", label: "Explore offerings", icon: GraduationCap, href: "/explore" },
      { id: "learning", label: "My courses", icon: BookOpen },
      { id: "calendar", label: "Calendar", icon: CalendarDays },
      { id: "programmes", label: "My programmes", icon: Layers3 },
      { id: "passport", label: "Skills passport", icon: ShieldCheck },
      { id: "notes", label: "My notes", icon: FileText },
      { id: "resources", label: "Student resources", icon: BookOpen },
      { id: "assessments", label: "Assessments", icon: FileCheck2 },
      { id: "certificates", label: "Credential wallet", icon: Award },
      { id: "payments", label: "Payments and receipts", icon: FileText },
    ] },
    { label: "Learning activities", items: [
      { id: "live", label: "Live sessions", icon: Video },
      { id: "colab", label: "Colab activities", icon: Code2 },
      { id: "virtual_labs", label: "Protocol practice", icon: FlaskConical },
      { id: "discussions", label: "Learning community", icon: MessageSquareText },
    ] },
  ],
  facilitator: [
    { label: "Teaching", items: [
      { id: "overview", label: "Teaching home", icon: LayoutDashboard },
      { id: "facilitator", label: "Course studio", icon: BookOpen },
      { id: "library", label: "Open Access Library", icon: BookOpen, href: "/library" },
      { id: "programmes", label: "Programme studio", icon: Layers3 },
      { id:"catalogue_management",label:"Catalogue audience",icon:Users },
      { id: "colab", label: "Colab assessment", icon: Code2 },
      { id: "virtual_labs", label: "Practical assessment", icon: FlaskConical },
      { id: "live", label: "Live facilitation", icon: Video },
      { id: "discussions", label: "Learner community", icon: MessageSquareText },
      { id: "cohorts", label: "Intakes and cohorts", icon: Activity },
      { id: "delivery", label: "Gradebook and team", icon: Users },
    ] },
    { label: "Quality duties", items: [
      { id: "marking", label: "Assessment marking", icon: ClipboardCheck },
      { id: "certificate_signatures", label: "Certificate signature", icon: Award },
      { id: "verification", label: "Assigned ID reviews", icon: ShieldCheck },
      { id: "testing", label: "Course testing", icon: Settings },
    ] },
  ],
  admin: [
    { label: "Governance", items: [
      { id: "overview", label: "Operations home", icon: LayoutDashboard },
      { id: "admin", label: "Users & access", icon: Users },
      { id: "library", label: "Open Access Library", icon: BookOpen, href: "/library" },
      { id: "course_admin", label: "Course review & publishing", icon: CheckCircle2 },
      { id: "programmes", label: "Full programmes", icon: Layers3 },
      { id:"catalogue_management",label:"Organisations and fees",icon:Users },
      { id: "marking", label: "Assessment marking", icon: ClipboardCheck },
      { id: "certificate_signatures", label: "Certificate signatures", icon: Award },
      { id: "verification", label: "Identity governance", icon: ShieldCheck },
      { id: "credential_registry", label: "Credential registry", icon: Award },
    ] },
    { label: "Quality oversight", items: [
      { id: "colab", label: "Assessment oversight", icon: Code2 },
      { id: "virtual_labs", label: "Practical oversight", icon: FlaskConical },
      { id: "delivery", label: "Course delivery", icon: Users },
      { id: "usage", label: "Usage reconciliation", icon: Activity },
      { id: "payments", label: "Payment records", icon: FileText },
      { id: "analytics", label: "Platform analytics", icon: Activity },
      { id: "testing", label: "Platform assurance", icon: Settings },
    ] },
  ],
};

type LearningResource = { type: "Watch" | "Read" | "Code"; title: string; source: string; license: string; url: string; externalUrl: string; transcript?: string; transcriptLanguage?: string };
type AccountProfile = { email: string; fullName: string; role: PortalRole; status: string; identityStatus?: string; dateOfBirth?: string; gender?: string; nationality?: string; phone?: string; address?: string; idType?: string; idLast4?: string; studentNumber?: string; educationLevel?: string; occupation?: string; organisation?: string; interests?: string[]; preferredLanguage?: string; accessibilityNeeds?: string };
type AccountSession = { authenticated: boolean; identity?: { email: string; fullName: string }; profile?: AccountProfile | null; enrollments?: string[] };
type DashboardSummary = { role: PortalRole; metrics: Record<string, number> };

function downloadCalendar() {
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//UCC//Microcredentials//EN\nBEGIN:VEVENT\nUID:ucc-mc-live-1\nDTSTART:20260827T100000Z\nDTEND:20260827T113000Z\nSUMMARY:Designing authentic online assessment\nEND:VEVENT\nEND:VCALENDAR`;
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url; link.download = "ucc-microcredential-calendar.ics"; link.click(); URL.revokeObjectURL(url);
  toast.success("Calendar feed downloaded");
}

async function beginPaystackPayment(courseCode: string, purpose: "enrollment" | "certificate") {
  const response = await fetch("/api/payments/initialize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ courseCode, purpose }) });
  const result = await response.json() as { authorizationUrl?: string; error?: string };
  if (!response.ok || !result.authorizationUrl) throw new Error(result.error ?? "Payment could not be started.");
  window.location.assign(result.authorizationUrl);
}

export default function Home() {
  const [account, setAccount] = useState<AccountSession | undefined>(undefined);
  const [inviteToken, setInviteToken] = useState("");
  const [requestedPortal, setRequestedPortal] = useState<PortalRole | null>(null);
  const [dedicatedStudio, setDedicatedStudio] = useState(false);
  const [showPublicHome, setShowPublicHome] = useState(false);
  const [active, setActive] = useState("overview");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [publishedCourses, setPublishedCourses] = useState<Course[]>([]);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(null);
  const [selectedSession, setSelectedSession] = useState<(typeof liveSessions)[number] | null>(null);
  const [resourceQuery, setResourceQuery] = useState("");
  const [lessonStage, setLessonStage] = useState<"content" | "check" | "complete">("content");
  const [answer, setAnswer] = useState("");
  const [answerState, setAnswerState] = useState<"idle" | "correct" | "incorrect">("idle");
  const [activityMode, setActivityMode] = useState<"watch" | "read" | "code">("watch");
  const [utility, setUtility] = useState<"notifications" | "support" | "preferences" | "profile" | "assessment" | null>(null);
  const [platformMode, setPlatformMode] = useState<PlatformMode>("demonstration");
  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    const isDedicatedStudio = window.location.pathname === "/facilitator-studio";
    setDedicatedStudio(isDedicatedStudio);
    setShowPublicHome(parameters.get("public") === "1");
    setInviteToken(parameters.get("invite") ?? "");
    const portal = parameters.get("portal");
    setRequestedPortal(isDedicatedStudio ? "facilitator" : portal === "learner" || portal === "facilitator" || portal === "admin" ? portal : null);
    fetch("/api/auth/session").then((response) => response.json()).then((data: AccountSession) => setAccount(data)).catch(() => setAccount({ authenticated: false }));
    fetch("/api/platform-mode", { cache: "no-store" }).then((response) => response.json()).then((data: { mode?: PlatformMode }) => setPlatformMode(data.mode ?? "demonstration")).catch(() => setPlatformMode("demonstration"));
  }, []);
  useEffect(() => {
    if (!account?.profile || account.profile.role !== "learner") return;
    const parameters = new URLSearchParams(window.location.search);
    if (parameters.get("payment") !== "verify") return;
    const reference = parameters.get("reference") || parameters.get("trxref") || "";
    if (!reference) return;
    fetch("/api/payments/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference }) })
      .then(async (response) => ({ response, result: await response.json() as { verified?: boolean; fulfilled?:boolean; fulfilmentMessage?:string; kind?:string; programmeEnrolmentId?:number; courseCode?: string; purpose?: "enrollment" | "certificate"; error?: string } }))
      .then(({ response, result }) => {
        if (!response.ok || !result.verified) throw new Error(result.error ?? "Payment could not be verified.");
        if (result.fulfilled === false) { toast.warning(result.fulfilmentMessage || "Payment received. Enrolment needs support."); setActive("payments"); window.history.replaceState({}, "", window.location.pathname); return; }
        if (result.kind!=="programme" && result.purpose === "enrollment" && result.courseCode) setAccount((current) => current ? ({ ...current, enrollments: [...new Set([...(current.enrollments ?? []), result.courseCode!])] }) : current);
        if(result.kind==="programme")setActive("programmes");
        toast.success(result.kind==="programme"?"Programme payment confirmed":result.purpose === "certificate" ? "Certificate payment confirmed" : "Payment confirmed and enrolment completed");
        window.history.replaceState({}, "", window.location.pathname);
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Payment could not be verified."));
  }, [account?.profile?.email, account?.profile?.role]);
  const role: PortalRole = account?.profile?.role ?? "learner";
  useEffect(() => { const params = new URLSearchParams(window.location.search); setActive(window.location.pathname === "/programmes" ? "programmes" : params.get("view") || "overview"); if (params.get("account") === "profile") setUtility("profile"); }, [role]);
  useEffect(() => {
    if (account?.profile?.status !== "active") return;
    fetchCourseCatalogue().then((response) => response.json()).then((result: { courses?: { finance?:Course["finance"]; id: number; code: string; title: string; discipline: string; description: string; enrolled?: boolean; materials: Course["materials"]; activities: Course["activities"]; assessmentConfig: Course["assessmentConfig"]; design: CourseDesign; questionLimit: number; certificateEnabled: boolean; status: string; facilitatorName: string; createdByEmail: string; versionNumber: number; updatedAt: string }[] }) => setPublishedCourses((result.courses ?? []).filter((course) => course.status === "active").map((course, index) => ({ finance:course.finance, id: course.id, code: course.code, title: course.title, discipline: course.discipline, description: course.description, enrolled: course.enrolled, materials: course.materials, activities: course.activities, assessmentConfig: course.assessmentConfig, design: course.design, certificateEnabled: course.certificateEnabled, status: course.status, facilitatorName: course.facilitatorName, createdByEmail: course.createdByEmail, versionNumber: course.versionNumber, updatedAt: course.updatedAt, resumeUrl:(course as typeof course & {resumeUrl?:string}).resumeUrl,lastActivityAt:(course as typeof course & {lastActivityAt?:string}).lastActivityAt,school: `Facilitator: ${course.facilitatorName}`, progress: Number((course as typeof course & {progress?:number}).progress)||0, modules: `${(course.materials?.length ?? 0) + (course.activities?.length ?? 0)} learning activities`, accent: ["teal", "blue", "gold"][index % 3], next: "Open active course", published: true })))).catch(() => setPublishedCourses([]));
    fetch("/api/dashboard/summary").then((response) => response.json()).then((result: DashboardSummary) => setDashboardSummary(result)).catch(() => setDashboardSummary(null));
  }, [account?.profile?.email, account?.profile?.status, account?.enrollments?.length]);
  const enrolledCodes = account?.enrollments ?? [];
  // Production learners see only administrator-approved database courses.
  // Static demonstration courses remain isolated inside the staff testing area.
  const allCourses = publishedCourses;
  const visibleCourses = role === "learner" ? allCourses.filter((course) => enrolledCodes.includes(course.code)).sort((a,b)=>(Date.parse(b.lastActivityAt||"")||0)-(Date.parse(a.lastActivityAt||"")||0)) : allCourses;
  const filteredCourses = visibleCourses.filter((course) => `${course.title} ${course.code}`.toLowerCase().includes(query.toLowerCase()));
  const selectView = (id: string) => {
    if (role === "facilitator" && id === "facilitator") {
      window.location.assign("/facilitator-studio");
      return;
    }
    setActive(id); setMobileOpen(false); window.history.pushState({}, "", `/?portal=${role}&view=${encodeURIComponent(id)}`);
  };
  const openCourse = (course: Course) => { if (role === "learner" && course.published && enrolledCodes.includes(course.code)) window.location.assign(course.resumeUrl||`/learn/${encodeURIComponent(course.code)}`); else setSelectedCourse(course); };
  const enrolCourse = async (courseCode: string) => {
    const response = await fetch("/api/enrollments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ courseCode }) });
    const result = await response.json() as { error?: string; paymentRequired?: boolean };
    if (!response.ok && result.paymentRequired) {
      try { await beginPaystackPayment(courseCode, "enrollment"); }
      catch (error) { toast.error(error instanceof Error ? error.message : "Payment could not be started."); }
      return;
    }
    if (!response.ok) return toast.error(result.error ?? "Enrolment could not be completed.");
    setAccount((current) => current ? ({ ...current, enrollments: [...new Set([...(current.enrollments ?? []), courseCode])] }) : current);
    toast.success("Enrolment confirmed", { description: `${courseCode} is now in your learning portal.` });
  };

  if (!account) return <PortalLoading />;
  if (showPublicHome && !dedicatedStudio && !inviteToken) return <PublicLanding inviteToken="" account={account} />;
  if (!account.authenticated) return dedicatedStudio ? <FacilitatorStudioAccessRequired /> : <PublicLanding inviteToken={inviteToken} account={account} />;
  if (!account.profile && requestedPortal === "admin") return <PortalRoleMismatch requestedRole="admin" email={account.identity?.email ?? ""} />;
  if (!account.profile && requestedPortal === "facilitator" && !inviteToken) return <PortalRoleMismatch requestedRole="facilitator" email={account.identity?.email ?? ""} />;
  if (!account.profile) return <StudentRegistrationHandoff email={account.identity?.email ?? ""} />;
  if (account.profile.role === "facilitator" && account.profile.status === "pending_setup") return <IdentityRegistration role="facilitator" initialName={account.profile.fullName} email={account.profile.email} inviteToken={inviteToken} onComplete={(profile) => setAccount((current) => ({ authenticated: true, identity: current?.identity, profile, enrollments: [] }))} />;
  if (requestedPortal === "admin" && account.profile.role !== "admin") return <PortalRoleMismatch requestedRole="admin" email={account.profile.email} />;
  if (requestedPortal === "facilitator" && account.profile.role !== "facilitator" && account.profile.role !== "admin") return <PortalRoleMismatch requestedRole="facilitator" email={account.profile.email} />;
  if (dedicatedStudio && account.profile.role !== "facilitator") return <PortalRoleMismatch requestedRole="facilitator" email={account.profile.email} />;
  if (account.profile.status === "pending_verification") return <VerificationPending role={account.profile.role} email={account.profile.email} />;
  if (account.profile.status !== "active") return <SuspendedAccess email={account.profile.email} status={account.profile.status} />;
  const displayName = account.profile.fullName;
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  if (dedicatedStudio) return <DedicatedFacilitatorStudio profile={account.profile} query={resourceQuery} setQuery={setResourceQuery} initials={initials} />;
  const navigationGroups = roleNavigation[role];
  const demoContentEnabled = platformMode === "demonstration" || process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTENT === "true";
  const allowedNav = navigationGroups.flatMap((group) => group.items).filter((item) => (item.id !== "testing" || demoContentEnabled) && (role!=="learner" || !["colab","virtual_labs"].includes(item.id) || visibleCourses.some(c=>c.activities?.some(a=>a.kind===(item.id==="colab"?"colab":"virtual_lab")))));
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const roleLabel = role === "admin" ? "System administrator" : role === "facilitator" ? "Facilitator" : "Learner";
  const roleMessage = role === "learner"
    ? "Build your skills passport, continue an active microcredential, or discover your next career-relevant course."
    : role === "facilitator"
      ? "Design quality-assured learning, guide participants, and assess authentic evidence."
      : "Govern access, approve academic offerings, and monitor institutional quality.";
  const primaryDestination = role === "learner" ? "learning" : role === "facilitator" ? "facilitator" : "admin";

  return (
    <main className="portal-shell"><a className="skip-main" href="#main-workspace">Skip to main content</a>
      <header className="topbar">
        <a className="brand portal-brand-home" href="/?public=1" aria-label="UCC Growth+ home"><UccBrandLockup compact subtitle={`${roleLabel} Portal · Learn · Demonstrate · Progress`} /></a>
        <div className="top-actions">
          <a className="portal-home-link" href="/?public=1">Website home</a>
          {role !== "admin" && <label className="searchbox"><Search size={18} /><input value={role === "facilitator" ? resourceQuery : query} onChange={(event) => role === "facilitator" ? setResourceQuery(event.target.value) : setQuery(event.target.value)} placeholder={role === "facilitator" ? "Search teaching resources" : "Search your learning"} aria-label={role === "facilitator" ? "Search teaching resources" : "Search your learning"} /></label>}
          <button className="icon-button" aria-label="Notifications" onClick={() => setUtility("notifications")}><Bell size={19} /><i /></button>
          <span className={`account-role ${role}`}><ShieldCheck /> {roleLabel}</span>
          {role === "learner" ? <LearnerAccountMenu name={displayName} initials={initials} onProfile={() => setUtility("profile")}/> : <button className="profile-chip" onClick={() => setUtility("profile")}><span>{initials || "UC"}</span><b>{displayName}</b></button>}
          <a className="signout-link" href="/signout-with-chatgpt?return_to=%2F">Sign out</a>
          <button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Open navigation" aria-expanded={mobileOpen} aria-controls="portal-navigation">{mobileOpen ? <X /> : <Menu />}</button>
        </div>
      </header>

      <aside id="portal-navigation" className={`side-nav ${mobileOpen ? "open" : ""}`}>
        {navigationGroups.map((group, index) => <div className="nav-group" key={group.label}>{index > 0 && <div className="nav-divider" />}<p className="nav-label">{group.label}</p><nav aria-label={`${group.label} navigation`}>{group.items.filter((item) => (item.id !== "testing" || demoContentEnabled) && (role!=="learner" || !["colab","virtual_labs"].includes(item.id) || visibleCourses.some(c=>c.activities?.some(a=>a.kind===(item.id==="colab"?"colab":"virtual_lab"))))).map((item) => { const Icon = item.icon; return item.href ? <a key={item.id} href={item.href} className="portal-explore-link"><Icon size={19} /><span>{item.label}</span></a> : <button key={item.id} onClick={() => selectView(item.id)} className={active === item.id ? "active" : ""}><Icon size={19} /><span>{item.label}</span></button>; })}</nav></div>)}
        <div className="nav-divider" /><p className="nav-label">Help & account</p>
        <nav><a className="portal-explore-link" href="/?public=1"><BookOpen size={19}/><span>UCC Growth+ home</span></a><button onClick={() => setUtility("support")}><Users size={19} /><span>{role === "learner" ? "Learner support" : role === "facilitator" ? "Teaching support" : "Platform support"}</span></button><button onClick={() => setUtility("preferences")}><Settings size={19} /><span>Preferences</span></button></nav>
        <button className="qa-card" onClick={() => toast.success("Quality controls active", { description: role === "learner" ? "Your assessed learning and credential records are protected." : "Role permissions, evidence controls and governance records are enabled." })}><FileCheck2 size={20} /><div><b>{role === "learner" ? "Verified achievement" : role === "facilitator" ? "Assessment integrity" : "Governance controls"}</b><span>{role === "learner" ? "Verified learning records" : "UCC quality assurance active"}</span></div></button>
      </aside>

      <section className="workspace" id="main-workspace" tabIndex={-1}>
        <div className={`welcome-row role-welcome ${role}`}><div><p className="eyebrow">{roleLabel.toUpperCase()} PORTAL · {todayLabel.toUpperCase()}</p><h1>Welcome back, {displayName.split(" ")[0]}</h1><p>{roleMessage}</p></div><button className="primary-action" onClick={() => role === "learner" && visibleCourses.length ? window.location.assign(visibleCourses[0].resumeUrl||`/learn/${encodeURIComponent(visibleCourses[0].code)}`) : selectView(primaryDestination)}><CirclePlay size={18} /> {role === "learner" ? "Resume learning" : role === "facilitator" ? "Open course studio" : "Open administration"}</button></div>

        <Tabs value={active} onValueChange={setActive} className="content-tabs">
          <TabsList variant="line" className="mobile-tabs" aria-label="Dashboard sections">{allowedNav.slice(0, role === "learner" ? 5 : 4).map((item) => <TabsTrigger key={item.id} value={item.id} onClick={item.href ? () => window.location.assign(item.href!) : undefined}>{item.label}</TabsTrigger>)}</TabsList>
          <TabsContent value="overview"><DeliveryWorkspace area="overview" role={role} compact/>{role !== "learner" && <DeliveryWorkspace area="sessions" role={role} compact/>}<RoleOverview role={role} summary={dashboardSummary} courses={filteredCourses} onNavigate={selectView} onCourse={openCourse} onSession={setSelectedSession} showDemoContent={false} /></TabsContent>
          {role === "learner" && <TabsContent value="learning"><div className="learning-stack"><CredentialPathwaysPanel /><div className="page-panel"><div className="page-title"><div><p className="eyebrow">ASYNCHRONOUS LEARNING</p><h2>My courses</h2><p>Work through course materials, activities and assessments at your pace.</p></div><label className="inline-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a course" /></label></div><div className="course-card-grid">{filteredCourses.map((course) => <CourseCard key={course.code} course={course} onOpen={() => openCourse(course)} />)}{filteredCourses.length === 0 && <div className="empty-state wide">You have not enrolled in an active microcredential yet. Choose an open course below.</div>}</div></div><OpenCourseCatalog courses={allCourses} enrolledCodes={enrolledCodes} query={query} onEnrol={enrolCourse} onOpen={openCourse} /></div></TabsContent>}
          {role === "learner" && <TabsContent value="passport"><SkillsPassport /></TabsContent>}
          {role === "learner" && <TabsContent value="certificates"><CertificateWallet /></TabsContent>}
          <TabsContent value="catalogue_management">{active === "catalogue_management" && role !== "learner" && <CatalogueManagement role={role} />}</TabsContent>
          <TabsContent value="programmes">{active === "programmes" && <ProgrammeWorkspace role={role} />}</TabsContent>
          {role === "learner" && <TabsContent value="calendar">{active === "calendar" && <LearnerCalendar />}</TabsContent>}
          <TabsContent value="live"><DeliveryWorkspace area="sessions" role={role} initialCourse={typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("courseCode") ?? "" : ""} /></TabsContent>
          {role === "learner" && <TabsContent value="notes"><LearnerNotes /></TabsContent>}
          {role === "learner" && <TabsContent value="resources"><LearnerResourceCentre /></TabsContent>}
          {role === "learner" && <TabsContent value="assessments"><DeliveryWorkspace area="assessments" role={role}/></TabsContent>}
          <TabsContent value="colab"><ColabWorkspace role={role} email={account.profile.email} /></TabsContent>
          <TabsContent value="virtual_labs"><VirtualLabsWorkspace role={role} /></TabsContent>
          {(role === "learner" || role === "facilitator") && <TabsContent value="discussions"><DeliveryWorkspace area="posts" role={role} initialCourse={typeof window!=="undefined"?new URLSearchParams(window.location.search).get("courseCode")||"":""}/></TabsContent>}
          {role === "facilitator" && <TabsContent value="facilitator"><FacilitatorStudioLauncher /></TabsContent>}
          {role === "facilitator" && <TabsContent value="cohorts"><DeliveryWorkspace area="cohorts" role={role}/></TabsContent>}
          {(role === "facilitator" || role === "admin") && <TabsContent value="marking"><DeliveryWorkspace area="gradebook" role={role}/><AssessmentMarkingPanel /><CorporateAssessmentReview /></TabsContent>}
          {(role === "facilitator" || role === "admin") && <TabsContent value="certificate_signatures"><CertificateSignatureManager role={role} email={account.profile.email} /></TabsContent>}
          {(role === "facilitator" || role === "admin") && <TabsContent value="verification"><IdentityRegister /></TabsContent>}
          <TabsContent value="delivery"><div className="delivery-stack"><DeliveryWorkspace area="gradebook" role={role} initialCourse={typeof window!=="undefined"?new URLSearchParams(window.location.search).get("courseCode")||"":""}/><DeliveryWorkspace area="teams" role={role}/><DeliveryWorkspace area="cohorts" role={role}/></div></TabsContent>
          <TabsContent value="payments"><DeliveryWorkspace area="payments" role={role}/></TabsContent>
          <TabsContent value="support"><SupportWorkspace role={role}/></TabsContent>
          {role === "admin" && <TabsContent value="usage"><DeliveryWorkspace area="usage" role={role}/><DeliveryWorkspace area="credential-reviews" role={role}/></TabsContent>}
          {role === "admin" && <TabsContent value="admin"><AdminPortal onOpenRegister={() => selectView("verification")} /></TabsContent>}
          {role === "admin" && <TabsContent value="course_admin"><CourseApprovalPanel /><RevisionApprovalPanel /><AiAuthoringAdministration /><LiveAiVerification /><LtiAdministration /></TabsContent>}
          {role === "admin" && <TabsContent value="credential_registry"><CredentialRegistry /></TabsContent>}
          {role === "admin" && <TabsContent value="analytics"><CohortAnalytics role="admin" /></TabsContent>}
          {role !== "learner" && demoContentEnabled && <TabsContent value="testing"><TestingSandbox onCourse={(course) => { setSelectedCourse(course); setLessonStage("content"); }} onLive={() => liveSessions[0] ? setSelectedSession(liveSessions[0]) : toast.info("No demonstration session is configured")} onAssessment={() => role === "facilitator" ? setUtility("assessment") : selectView("course_admin")} onFacilitator={() => selectView(role === "facilitator" ? "facilitator" : "course_admin")} /></TabsContent>}
        </Tabs>

        <Dialog open={Boolean(selectedCourse)} onOpenChange={(open) => !open && setSelectedCourse(null)}>
          <DialogContent className={`learning-dialog ${selectedCourse?.published ? "learner-course-dialog" : ""}`}>
            <DialogHeader><p className="eyebrow">{selectedCourse?.code}</p><DialogTitle>{selectedCourse?.title}</DialogTitle><DialogDescription>{selectedCourse?.school}</DialogDescription></DialogHeader>
            {selectedCourse?.published ? <PublishedCourseExperience course={selectedCourse} onExit={() => setSelectedCourse(null)} onOpenActivity={(activity) => { if (activity.kind === "virtual_lab" && activity.practicalId) sessionStorage.setItem("ucc-open-practical", activity.practicalId); setSelectedCourse(null); selectView(activity.kind === "colab" ? "colab" : "virtual_labs"); }} /> : <>
            <div className="module-progress"><div><span>Course progress</span><b>{selectedCourse?.progress}%</b></div><Progress value={selectedCourse?.progress ?? 0} /></div>
            {lessonStage === "content" && <><div className="lesson-tabs"><button className={activityMode === "watch" ? "active" : ""} onClick={() => setActivityMode("watch")}><Video /> Watch</button><button className={activityMode === "read" ? "active" : ""} onClick={() => setActivityMode("read")}><FileText /> Read</button><button className={activityMode === "code" ? "active" : ""} onClick={() => setActivityMode("code")}><Code2 /> Code</button></div>{activityMode === "watch" && <div className="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/aircAruvnKk" title="Open learning video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>}{activityMode === "read" && <article className="reading-frame"><p className="eyebrow">OPEN READING</p><h3>Assessment-led certification</h3><p>A credible microcredential certifies demonstrated learning rather than attendance. Learning outcomes, authentic assessment and recorded decisions provide the evidence needed for recognition and progression.</p></article>}{activityMode === "code" && <div className="code-frame"><span>practice.js</span><textarea defaultValue={'const credential = {\n  outcomes: true,\n  assessed: true,\n  stackable: true\n};\n\nconsole.log(credential);'} aria-label="Practice code editor" /></div>}<p className="activity-note">Pause, replay and take notes as needed. The short knowledge check must be passed before the next activity unlocks.</p><button className="dialog-primary" onClick={() => setLessonStage("check")}><FileCheck2 size={17} /> Pause and check understanding</button></>}
            {lessonStage === "check" && <div className="knowledge-check"><span className="check-count">REQUIRED CHECK · 1 OF 1</span><h3>Which feature makes a microcredential academically trustworthy?</h3>{["A short completion time", "Assessed learning outcomes", "A social-media badge", "An unrestricted open link"].map((option) => <label key={option} className={answer === option ? "chosen" : ""}><input type="radio" name="knowledge-check" value={option} checked={answer === option} onChange={(event) => { setAnswer(event.target.value); setAnswerState("idle"); }} />{option}</label>)}{answerState === "incorrect" && <p className="feedback error">Not quite. Review the role of assessment and try again.</p>}{answerState === "correct" && <p className="feedback success">Correct. The next learning activity is now unlocked.</p>}<button className="dialog-primary" disabled={!answer} onClick={() => { if (answer === "Assessed learning outcomes") { setAnswerState("correct"); setLessonStage("complete"); } else setAnswerState("incorrect"); }}><FileCheck2 size={17} /> Submit answer</button><details><summary>Optional essay reflection</summary><textarea placeholder="Explain how authentic assessment could work in your professional context…" /></details></div>}
            {lessonStage === "complete" && <div className="lesson-complete"><CheckCircle2 /><h3>Checkpoint passed</h3><p>Your result has been recorded. You may now continue to the next learning activity.</p><button className="dialog-primary" onClick={() => { setLessonStage("content"); setAnswer(""); setAnswerState("idle"); }}><CirclePlay size={17} /> Continue to next activity</button></div>}</>}
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(selectedSession)} onOpenChange={(open) => !open && setSelectedSession(null)}>
          <DialogContent className="session-dialog">
            <DialogHeader><p className="eyebrow">LIVE LEARNING ROOM</p><DialogTitle>{selectedSession?.title}</DialogTitle><DialogDescription>{selectedSession?.course}</DialogDescription></DialogHeader>
            <div className="session-summary"><CalendarDays /><div><b>{selectedSession?.day} {selectedSession?.month} 2026</b><span>{selectedSession?.time}</span></div></div>
            <div className="session-summary"><Users /><div><b>{selectedSession?.host}</b><span>Session facilitator</span></div></div>
            <p className="room-note">The session room opens 15 minutes before the scheduled start. Attendance is recorded after you join.</p>
            <button className="dialog-primary" onClick={() => toast.success("Live classroom launched", { description: "Attendance tracking is now active." })}><Video size={17} /> Join live classroom</button>
          </DialogContent>
        </Dialog>

        <UtilityDialog value={utility} profile={account.profile} onProfileUpdated={(profile) => setAccount((current) => current ? ({ ...current, profile }) : current)} onClose={() => setUtility(null)} />
        <Toaster position="top-right" richColors />
      </section>
    </main>
  );
}

function FacilitatorStudioAccessRequired() {
  return <main className="studio-access-required">
    <section>
      <span className="studio-access-icon"><ShieldCheck /></span>
      <p className="eyebrow">FACILITATOR-ONLY WORKSPACE</p>
      <h1>Course Studio requires facilitator access</h1>
      <p>Sign in through the dedicated Facilitator Portal. Student and administrator sessions cannot enter this authoring workspace.</p>
      <div><a className="dialog-primary" href="/facilitator-signin">Open facilitator sign in <ChevronRight /></a><a className="secondary-action" href="/"><ArrowLeft /> Return to public website</a></div>
    </section>
  </main>;
}

function DedicatedFacilitatorStudio({ profile, query, setQuery, initials }: { profile: AccountProfile; query: string; setQuery: (value: string) => void; initials: string }) {
  return <main className="dedicated-studio-portal">
    <header className="studio-portal-header">
      <a className="studio-portal-brand" href="/"><UccBrandLockup compact inverse subtitle="Facilitator Course Studio" /></a>
      <nav aria-label="Facilitator studio actions"><a href="/"><ArrowLeft /> Teaching portal</a><a href="/programmes">Programme studio</a><span className="studio-role-lock"><ShieldCheck /> Facilitator only</span><span className="studio-profile"><i>{initials || "UC"}</i><b>{profile.fullName}</b></span><a className="studio-signout" href="/signout-with-chatgpt?return_to=%2Ffacilitator-signin">Sign out</a></nav>
    </header>
    <section className="studio-portal-intro">
      <div><p className="eyebrow">DEDICATED AUTHORING PORTAL</p><h1>Build a quality-assured microcredential</h1><p>Follow the six stages in order. Completion checks update automatically and show exactly what remains before academic submission.</p></div>
      <div className="studio-intro-signals"><span><CheckCircle2 /><b>Automatic checks</b><small>No guessing when a stage is complete</small></span><span><Eye /><b>Learner preview</b><small>Test the experience before review</small></span><span><ShieldCheck /><b>Governed release</b><small>Submit a controlled version to UCC</small></span></div>
    </section>
    <section className="dedicated-studio-body"><FacilitatorStudio email={profile.email} query={query} setQuery={setQuery} /></section>
    <Toaster position="top-right" richColors />
  </main>;
}

function FacilitatorStudioLauncher() {
  return <section className="studio-launcher page-panel">
    <div className="studio-launcher-copy"><span><BookOpen /></span><p className="eyebrow">DEDICATED AUTHORING WORKSPACE</p><h2>Course Studio now opens in a full-page portal</h2><p>The editor has been separated from teaching navigation so you have more room to design. Each stage includes automatic completion checks, focused forms and a learner preview.</p><a className="dialog-primary" href="/facilitator-studio">Open full Course Studio <ChevronRight /></a></div>
    <div className="studio-launcher-journey">{[
      ["1", "Blueprint", "Define the offer and audience"],
      ["2", "Outcomes", "Align purpose, skills and evidence"],
      ["3", "Content", "Build accessible learning blocks"],
      ["4", "Practical tools", "Optional Colab or virtual practice"],
      ["5", "Assessment", "Configure scored evidence"],
      ["6", "Review", "Preview and submit to UCC"],
    ].map(([number, title, detail]) => <article key={number}><span>{number}</span><div><b>{title}</b><p>{detail}</p></div><CheckCircle2 /></article>)}</div>
  </section>;
}

function RoleOverview({ role, summary, courses: activeCourses, onNavigate, onCourse, onSession, showDemoContent }: {
  role: PortalRole;
  summary: DashboardSummary | null;
  courses: Course[];
  onNavigate: (view: string) => void;
  onCourse: (course: Course) => void;
  onSession: (session: (typeof liveSessions)[number]) => void;
  showDemoContent: boolean;
}) {
  const metric = (key: string) => summary ? String(summary.metrics[key] ?? 0) : "—";
  const cards = role === "learner" ? [
    { key: "activeEnrolments", label: "Active microcredentials", detail: "Courses currently in progress", icon: BookOpen, tone: "navy", target: "learning" },
    { key: "completedCourses", label: "Completed courses", detail: "Learning requirements completed", icon: CheckCircle2, tone: "teal", target: "certificates" },
    { key: "certificates", label: "Verified credentials", detail: "Available in your wallet", icon: Award, tone: "gold", target: "certificates" },
    { key: "pendingFeedback", label: "Awaiting feedback", detail: "Submitted practical or coding work", icon: Clock3, tone: "sky", target: "colab" },
  ] : role === "facilitator" ? [
    { key: "activeCourses", label: "Active courses", detail: "Approved learner offerings", icon: BookOpen, tone: "navy", target: "facilitator" },
    { key: "coursesInReview", label: "Awaiting governance record", detail: "Committee decision to be recorded", icon: FileCheck2, tone: "gold", target: "facilitator" },
    { key: "markingQueue", label: "Evidence to assess", detail: "Coding and practical submissions", icon: ClipboardCheck, tone: "teal", target: "colab" },
    { key: "identityReviews", label: "Assigned ID reviews", detail: "Restricted verification cases", icon: ShieldCheck, tone: "sky", target: "verification" },
  ] : [
    { key: "learners", label: "Registered learners", detail: "Across the credential portfolio", icon: GraduationCap, tone: "navy", target: "admin" },
    { key: "facilitators", label: "Facilitators", detail: "Teaching and assessment accounts", icon: Users, tone: "teal", target: "admin" },
    { key: "identityReviews", label: "Identity decisions", detail: "Awaiting assignment or review", icon: ShieldCheck, tone: "gold", target: "verification" },
    { key: "courseApprovals", label: "Course approvals", detail: "Submitted courses to review and publish", icon: FileCheck2, tone: "sky", target: "course_admin" },
  ];

  return <div className={`role-overview ${role}`}>
    <div className="stat-grid role-stats">{cards.map((card) => { const Icon = card.icon; return <button key={card.key} onClick={() => onNavigate(card.target)}><span className={`stat-icon ${card.tone}`}><Icon /></span><div><strong>{metric(card.key)}</strong><span>{card.label}</span></div><small>{card.detail}</small></button>; })}</div>

    {role === "learner" && <div className="main-grid learner-home-grid">
      <section className="panel course-panel"><div className="panel-heading"><div><p className="eyebrow">PERSONALISED LEARNING PATH</p><h2>Continue where you stopped</h2></div><button onClick={() => onNavigate("learning")}>View my learning <ChevronRight size={16} /></button></div><div className="course-list">{activeCourses.slice(0, 3).map((course) => <CourseRow key={course.code} course={course} onOpen={() => onCourse(course)} />)}{activeCourses.length === 0 && <div className="empty-state action-empty"><BookOpen /><b>Your learning space is ready</b><span>Browse approved UCC microcredentials and enrol in the course that matches your goals.</span><button onClick={() => onNavigate("learning")}>Browse open courses</button></div>}</div></section>
      <section className="panel schedule-panel"><div className="panel-heading"><div><p className="eyebrow">NEXT ON YOUR SCHEDULE</p><h2>Upcoming schedule</h2></div><button onClick={() => onNavigate("calendar")}>Full calendar <ChevronRight size={16} /></button></div><div className="session-list">{showDemoContent ? liveSessions.slice(0, 2).map((session) => <button className="session-button" key={session.title} onClick={() => onSession(session)}><SessionRow session={session} /></button>) : <UpcomingCalendarEvents />}</div><button className="learner-focus-card passport" onClick={() => onNavigate("passport")}><ShieldCheck /><div><b>Skills passport</b><span>Track stackable pathways and portable achievement evidence.</span></div><ChevronRight /></button><button className="learner-focus-card" onClick={() => onNavigate("assessments")}><FileCheck2 /><div><b>Assessment centre</b><span>Review requirements, submit work and track feedback.</span></div><ChevronRight /></button></section>
    </div>}

    {role === "facilitator" && <div className="role-priority-grid">
      <section className="page-panel role-command-panel"><div className="page-title"><div><p className="eyebrow">TEACHING OPERATIONS</p><h2>Your priority workspaces</h2><p>Move from course design to facilitation, assessment and feedback without entering learner-only areas.</p></div><span className="access-badge"><ShieldCheck /> Facilitator protected</span></div><div className="role-action-grid">
        <button onClick={() => onNavigate("facilitator")}><span><BookOpen /></span><div><b>Design a microcredential</b><p>Author outcomes, accessible resources, programme activities and assessment gates.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("colab")}><span><Code2 /></span><div><b>Assess coding evidence</b><p>Review notebook submissions, apply rubrics and return actionable feedback.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("virtual_labs")}><span><FlaskConical /></span><div><b>Review practical evidence</b><p>Assess only practicals connected to courses you facilitate.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("cohorts")}><span><Activity /></span><div><b>Monitor cohort progress</b><p>Use completion, scores and evidence queues to target learner support.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("verification")}><span><ShieldCheck /></span><div><b>Complete assigned ID reviews</b><p>Open only the restricted cases assigned by a system administrator.</p></div><ChevronRight /></button>
      </div></section>
      <aside className="page-panel contemporary-panel"><p className="eyebrow">CONTEMPORARY DELIVERY STANDARD</p><h2>Design for completion</h2><ul><li><CheckCircle2 /> Short, outcome-led learning sequences</li><li><CheckCircle2 /> Captions and reviewed transcripts</li><li><CheckCircle2 /> Authentic coding or practical evidence</li><li><CheckCircle2 /> Timely, criterion-based feedback</li><li><CheckCircle2 /> Assessment-backed credentials</li></ul><button onClick={() => onNavigate("testing")}><Settings /> Test the learner experience</button></aside>
    </div>}

    {role === "admin" && <div className="role-priority-grid">
      <section className="page-panel role-command-panel"><div className="page-title"><div><p className="eyebrow">INSTITUTIONAL OPERATIONS</p><h2>Govern the platform by exception</h2><p>Prioritise access, academic activation and evidence integrity. Learner delivery tools remain outside the administrator workspace.</p></div><span className="access-badge"><ShieldCheck /> Administrator only</span></div><div className="role-action-grid">
        <button onClick={() => onNavigate("admin")}><span><Users /></span><div><b>Manage users and access</b><p>Invite facilitators, review account status and assign verification work.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("course_admin")}><span><FileCheck2 /></span><div><b>Review course submissions</b><p>Check academic readiness before learner discovery and enrolment.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("verification")}><span><ShieldCheck /></span><div><b>Govern identity evidence</b><p>Resolve pending decisions with restricted, role-checked access.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("credential_registry")}><span><Award /></span><div><b>Govern issued credentials</b><p>Verify, revoke or restore achievement records in the live register.</p></div><ChevronRight /></button>
        <button onClick={() => onNavigate("analytics")}><span><Activity /></span><div><b>Review platform analytics</b><p>Monitor delivery scale, completions, assessment demand and performance.</p></div><ChevronRight /></button>
      </div></section>
      <aside className="page-panel contemporary-panel admin"><p className="eyebrow">QUALITY SIGNALS</p><h2>Trust by design</h2><ul><li><CheckCircle2 /> Least-privilege role access</li><li><CheckCircle2 /> Verified learner identity</li><li><CheckCircle2 /> Academic course activation</li><li><CheckCircle2 /> Recorded assessment decisions</li><li><CheckCircle2 /> Verifiable credential codes</li></ul><button onClick={() => onNavigate("course_admin")}><CheckCircle2 /> Open approval queue</button></aside>
    </div>}
  </div>;
}

type CertificateRecord = { certificate_code: string; learner_name: string; course_code: string; course_title: string; issuer_name?: string; credential_type?: string; status?: string; issued_at: string; expires_at?: string | null; revoked_at?: string | null; revocation_reason?: string | null; credit_value?: number | null; learning_mode?: string | null; award_type?: string; issuance_model?: string; partner_name?: string | null; partner_logo_key?: string | null; partner_signatory_name?: string | null; partner_signatory_title?: string | null; partner_signature_key?: string | null; cpd_hours?: number; cpd_points?: number; professional_approval_body?: string | null; professional_approval_reference?: string | null; show_academic_lead?: number | boolean; facilitator_name?: string | null; facilitator_title?: string | null; facilitator_signature_key?: string | null; provost_name?: string | null; provost_title?: string | null; provost_signature_key?: string | null; requirements?: { id?: string; type?: string; label?: string; complete?: boolean; evidence?: string }[]; sharePath?: string };

function VerificationQr({ code }: { code: string }) {
  return <Image unoptimized width={150} height={150} className="certificate-qr" src={`/api/certificates/qr?code=${encodeURIComponent(code)}`} alt={`Scan to verify certificate ${code}`} />;
}

const certificateDate = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));

const blobAsDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob);
});

async function embedCertificateImages(root: HTMLElement) {
  const originals = await Promise.all(Array.from(root.querySelectorAll("img")).map(async (image) => {
    const source = image.currentSrc || image.src;
    const original = { image, src: image.getAttribute("src"), srcset: image.getAttribute("srcset") };
    if (source && !source.startsWith("data:")) {
      const response = await fetch(source, { credentials: "same-origin", cache: "force-cache" });
      if (!response.ok) throw new Error(`Image could not be prepared (${response.status}).`);
      image.removeAttribute("srcset"); image.src = await blobAsDataUrl(await response.blob());
    }
    if (!image.complete) await image.decode();
    return original;
  }));
  return () => originals.forEach(({ image, src, srcset }) => {
    if (src === null) image.removeAttribute("src"); else image.setAttribute("src", src);
    if (srcset === null) image.removeAttribute("srcset"); else image.setAttribute("srcset", srcset);
  });
}

function CertificateCard({ certificate }: { certificate: CertificateRecord }) {
  const previewFrameRef = useRef<HTMLDivElement>(null);
  const expandedFrameRef = useRef<HTMLDivElement>(null);
  const [printing, setPrinting] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const active = (certificate.status ?? "active") === "active";
  const verificationPath = certificate.sharePath ?? `/verify-credential?code=${encodeURIComponent(certificate.certificate_code)}`;
  const downloadPath = `/api/certificates/download?code=${encodeURIComponent(certificate.certificate_code)}`;
  const copyVerification = async () => {
    await navigator.clipboard.writeText(new URL(verificationPath, window.location.origin).toString());
    toast.success("Verification link copied");
  };
  const configuration = certificateConfigurationFromSnapshot(certificate);
  const signatureUrl = (key: string) => `/api/certificate-signatures?key=${encodeURIComponent(key)}`;
  const brandingUrl = (key: string) => `/api/certificate-branding?key=${encodeURIComponent(key)}`;
  const printCertificate = async () => {
    const target = expandedFrameRef.current ?? previewFrameRef.current;
    if (!target || printing) return;
    setPrinting(true);
    const oldTitle = document.title;
    let restoreImages = () => {};
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return; cleaned = true;
      document.body.classList.remove("certificate-printing"); target.classList.remove("certificate-print-target");
      document.title = oldTitle; restoreImages(); setPrinting(false);
    };
    try {
      restoreImages = await embedCertificateImages(target);
      document.querySelectorAll(".certificate-print-target").forEach((element) => element.classList.remove("certificate-print-target"));
      target.classList.add("certificate-print-target"); document.body.classList.add("certificate-printing");
      document.title = safeCertificateFilename(certificate.course_code).replace(/\.pdf$/i, "");
      window.addEventListener("afterprint", cleanup, { once: true });
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      window.print(); window.setTimeout(cleanup, 120_000);
    } catch (error) {
      cleanup(); toast.error(error instanceof Error ? error.message : "The certificate could not be prepared for printing.");
    }
  };
  const partnerIsIssuer = configuration.issuanceModel === "partner_issued";
  const showPartnerBrand = Boolean(configuration.partnerLogoKey && configuration.issuanceModel !== "ucc_sponsored");
  const showUccSignatory = !partnerIsIssuer;
  const showAcademicLead = Boolean(certificate.show_academic_lead && !["jointly_issued", "partner_issued"].includes(configuration.issuanceModel));
  const certificateFrame = (ref: React.RefObject<HTMLDivElement | null>) => <div className="certificate-template-frame" ref={ref} data-print-filename={safeCertificateFilename(certificate.course_code)}>
      <header className="certificate-template-header">
        {!partnerIsIssuer && <div className="certificate-institution-lockup"><Image unoptimized width={74} height={74} src="/ucc_crest_approved_2026.png" className="certificate-crest" alt="University of Cape Coast crest" /><div><b>UNIVERSITY OF CAPE COAST</b><span className="certificate-growth-label">UCC GROWTH<sup>+</sup> · LIFELONG LEARNING</span></div></div>}
        {partnerIsIssuer && <div className="certificate-institution-lockup partner-primary">{configuration.partnerLogoKey && <Image unoptimized width={160} height={74} src={brandingUrl(configuration.partnerLogoKey)} className="certificate-partner-logo" alt={`${configuration.partnerName} logo`} />}<div><b>{configuration.partnerName}</b><span>ISSUING INSTITUTION</span></div></div>}
        {showPartnerBrand && !partnerIsIssuer && <div className="certificate-partner-mark"><span>{configuration.issuanceModel === "jointly_issued" ? "JOINTLY ISSUED WITH" : "IN PARTNERSHIP WITH"}</span><Image unoptimized width={150} height={64} src={brandingUrl(configuration.partnerLogoKey)} className="certificate-partner-logo" alt={`${configuration.partnerName} logo`} /></div>}
        {partnerIsIssuer && <div className="certificate-platform-mark"><Image unoptimized width={42} height={42} src="/ucc_crest_approved_2026.png" alt="University of Cape Coast crest" /><span>Delivered through<br /><b className="ucc-growth-wordmark compact">UCC <span>Growth<sup>+</sup></span></b></span></div>}
      </header>
      <div className="certificate-template-content"><p className="eyebrow">{certificateEyebrow(configuration.awardType, certificate.credential_type === "stacked_credential")}</p><h2>{certificateTitle(configuration.awardType)}</h2><i className="certificate-gold-rule" /><p>This certificate is presented to</p><h3>{certificate.learner_name}</h3><p>{certificateAchievementStatement(configuration.awardType)}</p><h4>{certificate.course_title}</h4><small>{certificatePartnershipStatement(configuration)}</small>{configuration.cpdHours > 0 && <div className="certificate-cpd"><b>{configuration.cpdHours} CPD hour{configuration.cpdHours === 1 ? "" : "s"}</b>{configuration.cpdPoints > 0 && <span>{configuration.cpdPoints} approved CPD point{configuration.cpdPoints === 1 ? "" : "s"}</span>}</div>}</div>
      <footer className="certificate-template-footer">
        {showUccSignatory && <div className={`certificate-signature-block ${certificate.provost_signature_key ? "signed" : "signature-line-only"}`}>{certificate.provost_signature_key && <Image unoptimized width={150} height={45} src={signatureUrl(certificate.provost_signature_key)} alt="Authorised UCC signature" />}<b>{certificate.provost_name || "Authorised University Signatory"}</b><i /><span>{certificate.provost_title || "University of Cape Coast"}</span></div>}
        {configuration.partnerSignatoryName && <div className="certificate-signature-block">{configuration.partnerSignatureKey && <Image unoptimized width={150} height={45} src={brandingUrl(configuration.partnerSignatureKey)} alt="Authorised partner signature" />}<b>{configuration.partnerSignatoryName}</b><i /><span>{configuration.partnerSignatoryTitle}</span></div>}
        {showAcademicLead && <div className={`certificate-signature-block ${certificate.facilitator_signature_key ? "signed" : "signature-line-only"}`}>{certificate.facilitator_signature_key && <Image unoptimized width={150} height={45} src={signatureUrl(certificate.facilitator_signature_key)} alt="Academic lead signature" />}<b>{certificate.facilitator_name || "Course Academic Lead"}</b><i /><span>{certificate.facilitator_title || "Academic lead"}</span></div>}
        <div className="certificate-verification-meta"><i /><span><b>Issued:</b> {certificateDate(certificate.issued_at)}</span><span><b>Credential ID:</b> {certificate.certificate_code}</span><a href={verificationPath} target="_blank" rel="noreferrer">Verify this credential online</a></div><div className="certificate-qr-block"><VerificationQr code={certificate.certificate_code} /><span>SCAN TO VERIFY</span></div>
      </footer>
    </div>;
  const requirements = certificate.requirements?.length ? <div className="certificate-requirements">{certificate.requirements.map((requirement) => <span key={requirement.id ?? requirement.label}><CheckCircle2 /> {requirement.label}</span>)}</div> : null;
  return <article className={`certificate-card ${active ? "" : "revoked"}`}>
    <div className="certificate-preview-button">
      <div className="certificate-preview-canvas">{certificateFrame(previewFrameRef)}</div>
      <button className="certificate-preview-open" type="button" onClick={() => setExpanded(true)} aria-label={`Open ${certificate.course_title} certificate`}><span className="certificate-preview-affordance"><Eye /> View full certificate</span></button>
    </div>
    <div className="certificate-card-summary"><div><span>{certificate.course_code}</span><b>{certificate.course_title}</b><small>Issued {certificateDate(certificate.issued_at)}</small></div><span className={`credential-state ${active ? "active" : "revoked"}`}><ShieldCheck /> {active ? "Active" : "Not valid"}</span></div>
    {!active && <div className="credential-revocation"><ShieldCheck /><div><b>This credential is not currently valid</b><span>{certificate.revocation_reason || "Contact the issuing institution for details."}</span></div></div>}
    <div className="certificate-actions"><button className="secondary-action" onClick={() => setExpanded(true)}><Eye /> View details</button>{active ? <a className="secondary-action certificate-download" href={downloadPath} download={safeCertificateFilename(certificate.course_code)}><Download /> Download PDF</a> : <button className="secondary-action" disabled><Download /> Download disabled</button>}<button className="secondary-action certificate-print" disabled={printing || !active} onClick={() => void printCertificate()}><Award /> {printing ? "Preparing print copy…" : "Print certificate"}</button><button className="secondary-action" onClick={copyVerification}><QrCode /> Copy verification link</button></div>
    <Dialog open={expanded} onOpenChange={setExpanded}>
      <DialogContent className="certificate-detail-dialog">
        <DialogHeader><p className="eyebrow">VERIFIED UCC GROWTH+ CREDENTIAL</p><DialogTitle>{certificate.course_title}</DialogTitle><DialogDescription>Review the full certificate and its recorded completion details.</DialogDescription></DialogHeader>
        <div className="certificate-expanded-scroll">{certificateFrame(expandedFrameRef)}</div>
        <div className="certificate-detail-facts"><span><b>Credential ID</b>{certificate.certificate_code}</span><span><b>Course code</b>{certificate.course_code}</span><span><b>Award</b>{certificateTitle(configuration.awardType)}</span><span><b>Issued</b>{certificateDate(certificate.issued_at)}</span>{configuration.cpdHours > 0 && <span><b>CPD hours</b>{configuration.cpdHours}</span>}{configuration.cpdPoints > 0 && <span><b>CPD points</b>{configuration.cpdPoints}</span>}</div>
        {requirements}
        {!active && <div className="credential-revocation"><ShieldCheck /><div><b>This credential is not currently valid</b><span>{certificate.revocation_reason || "Contact the issuing institution for details."}</span></div></div>}
        <div className="certificate-actions expanded-actions">{active ? <a className="secondary-action certificate-download" href={downloadPath} download={safeCertificateFilename(certificate.course_code)}><Download /> Download PDF</a> : <button className="secondary-action" disabled><Download /> Download disabled</button>}<button className="secondary-action certificate-print" disabled={printing || !active} onClick={() => void printCertificate()}><Award /> {printing ? "Preparing print copy…" : "Print certificate"}</button><a className="secondary-action" href={verificationPath} target="_blank" rel="noreferrer"><QrCode /> Verify online</a><button className="secondary-action" onClick={copyVerification}><QrCode /> Copy verification link</button></div>
      </DialogContent>
    </Dialog>
  </article>;
}

function CertificateWallet() {
  const [items, setItems] = useState<CertificateRecord[]>([]); const [loading, setLoading] = useState(true);
  useEffect(() => { fetch("/api/certificates").then((response) => response.json()).then((result: { certificates?: CertificateRecord[] }) => setItems(result.certificates ?? [])).finally(() => setLoading(false)); }, []);
  return <section className="page-panel certificate-wallet"><div className="page-title"><div><p className="eyebrow">VERIFIABLE ACHIEVEMENT</p><h2>My certificates</h2><p>A UCC certificate is generated only after verified identity, the course assessment and every required practical or Colab activity are complete.</p></div><span className="access-badge"><Award /> {items.length} earned</span></div>{loading && <div className="empty-state">Loading certificates…</div>}<div className="certificate-grid">{items.map((certificate) => <CertificateCard key={certificate.certificate_code} certificate={certificate} />)}{!loading && items.length === 0 && <div className="empty-state">No certificates yet. Complete every requirement in an active microcredential to earn one.</div>}</div></section>;
}

type SkillsPassportData = {
  student: { studentNumber?: string | null; fullName: string; email: string; educationLevel?: string | null; occupation?: string | null; organisation?: string | null; interests: string[]; preferredLanguage: string };
  credentials: (CertificateRecord & { discipline?: string | null; description?: string | null })[];
  enrolments: { course_code: string; title: string; discipline: string; status: string; enrolled_at: string }[];
  competencies: { practical_id: string; discipline: string; practical_title: string; mark: number | null; competency_note: string; assessed_at: string | null }[];
  pathways: { code: string; title: string; requiredCodes: string[]; components: { code: string; title: string; completed: boolean; inProgress: boolean }[]; completedCount: number; inProgressCount: number; totalCount: number; progress: number; complete: boolean }[];
  generatedAt: string;
};

function SkillsPassport() {
  const [passport, setPassport] = useState<SkillsPassportData | null>(null); const [loading, setLoading] = useState(true);
  useEffect(() => { fetch("/api/learner/passport").then((response) => response.json()).then((result: SkillsPassportData) => setPassport(result)).finally(() => setLoading(false)); }, []);
  const exportPassport = () => {
    if (!passport) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(passport, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `UCC-skills-passport-${passport.student.studentNumber || "student"}.json`; link.click(); URL.revokeObjectURL(url);
  };
  if (loading) return <section className="page-panel passport-loading"><ShieldCheck /><h2>Building your skills passport…</h2></section>;
  if (!passport) return <section className="page-panel"><div className="empty-state">Your skills passport could not be loaded.</div></section>;
  const activeCredentials = passport.credentials.filter((item) => (item.status ?? "active") === "active");
  return <div className="skills-passport"><section className="passport-hero"><div><p className="eyebrow">PRIVATE LIFELONG LEARNING RECORD</p><h2>{passport.student.fullName}’s Skills Passport</h2><p>Bring together verified credentials, assessed practical competencies and progress towards stackable learning pathways.</p><div className="passport-identity"><span><b>Learner number</b>{passport.student.studentNumber || "Pending"}</span><span><b>Profile</b>{passport.student.educationLevel || "Student"}</span><span><b>Preferred language</b>{passport.student.preferredLanguage}</span></div></div><div className="passport-score"><ShieldCheck /><strong>{activeCredentials.length}</strong><span>verified credential{activeCredentials.length === 1 ? "" : "s"}</span><button onClick={exportPassport}>Export private record</button></div></section><section className="page-panel passport-pathways"><div className="page-title"><div><p className="eyebrow">STACKABLE PATHWAYS</p><h2>Progress towards broader recognition</h2><p>Pathways follow the approved component microcredentials defined for each broader credential; they are not inferred from discipline.</p></div><span className="access-badge"><Award /> {passport.pathways.filter((item) => item.complete).length} achieved</span></div><div className="pathway-grid">{passport.pathways.map((pathway) => <article key={pathway.code}><header><span><BookOpen /></span><div><b>{pathway.title}</b><small>{pathway.completedCount} of {pathway.totalCount} completed · {pathway.inProgressCount} in progress</small></div><em>{pathway.progress}%</em></header><Progress value={pathway.progress} /><p>{pathway.complete ? "All approved component credentials completed." : `${pathway.totalCount - pathway.completedCount} component credential${pathway.totalCount - pathway.completedCount === 1 ? "" : "s"} remaining.`}</p><small>{pathway.components.map((component: { code: string; completed: boolean; inProgress: boolean }) => `${component.completed ? "✓" : component.inProgress ? "•" : "○"} ${component.code}`).join(" · ")}</small></article>)}{passport.pathways.length === 0 && <div className="empty-state">No approved stackable credential pathway is attached to your current microcredentials yet.</div>}</div></section><div className="passport-columns"><section className="page-panel"><div className="page-title"><div><p className="eyebrow">VERIFIED ACHIEVEMENTS</p><h2>Portable credentials</h2></div></div><div className="passport-achievements">{passport.credentials.map((credential) => <article key={credential.certificate_code} className={(credential.status ?? "active") !== "active" ? "revoked" : ""}><Award /><div><b>{credential.course_title}</b><span>{credential.discipline || "Interdisciplinary"} · {new Date(credential.issued_at).toLocaleDateString()}</span><small>{credential.certificate_code}</small></div><a href={credential.sharePath} target="_blank">Verify</a></article>)}{passport.credentials.length === 0 && <div className="empty-state">Passed course credentials will appear here.</div>}</div></section><section className="page-panel"><div className="page-title"><div><p className="eyebrow">ASSESSED COMPETENCIES</p><h2>Practical evidence</h2></div></div><div className="passport-competencies">{passport.competencies.map((item) => <article key={item.practical_id}><span><FlaskConical /></span><div><b>{item.practical_title}</b><small>{item.discipline} · {item.mark ?? 0}%</small><p>{item.competency_note || "Competency evidence accepted by a facilitator."}</p></div></article>)}{passport.competencies.length === 0 && <div className="empty-state">Accepted practical competencies will appear here.</div>}</div></section></div><section className="passport-privacy"><ShieldCheck /><div><b>Your passport is private by default.</b><p>Only individual credential-verification links are public. Personal profile data, identity evidence and practical reports remain protected.</p></div></section></div>;
}

function youtubeEmbed(url: string, start = 0) { const match = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/); return match ? `https://www.youtube-nocookie.com/embed/${match[1]}?start=${Math.max(0, start)}&autoplay=1` : url; }

function PairAnswer({ question, value, onChange }: { question: AssessmentQuestion; value: Record<string, string>; onChange: (value: Record<string, string>) => void }) {
  const choices = question.pairOptions ?? [...new Set((question.pairs ?? []).map(pair=>pair.right).filter(Boolean))].sort();
  if (question.type === "Drag and drop") return <div className="drag-question"><div className="drag-options">{choices.map((choice) => <button key={choice} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", choice)}><GripVertical />{choice}</button>)}</div>{(question.pairs ?? []).map((pair) => <div key={pair.left} className="drop-pair"><b>{pair.left}</b><span onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onChange({ ...value, [pair.left]: event.dataTransfer.getData("text/plain") }); }}>{value[pair.left] || "Drop the matching answer here"}</span><label>Or choose a match for {pair.left}<select value={value[pair.left]||""} onChange={event=>onChange({...value,[pair.left]:event.target.value})}><option value="">Choose match</option>{choices.map(choice=><option key={choice}>{choice}</option>)}</select></label></div>)}</div>;
  return <div className="matching-question">{(question.pairs ?? []).map((pair) => <label key={pair.left}>{question.type === "Picture matching" && pair.image ? <img src={pair.image} alt="Question matching prompt" /> : <b>{pair.left}</b>}<select value={value[pair.left] ?? ""} onChange={(event) => onChange({ ...value, [pair.left]: event.target.value })}><option value="">Choose match</option>{choices.map((choice) => <option key={choice}>{choice}</option>)}</select></label>)}</div>;
}

type WhiteboardPoint = { x: number; y: number; t: number };
type HandwritingStrokeApi = { addPoint: (point: WhiteboardPoint) => void };
type HandwritingDrawingApi = { addStroke: (stroke: HandwritingStrokeApi) => void; getPrediction: () => Promise<{ text: string }[]> };
type HandwritingRecognizerApi = { startDrawing: (hints?: { recognitionType?: "text" }) => HandwritingDrawingApi; finish: () => void };

function MathWhiteboard({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<WhiteboardPoint[][]>([]);
  const activeStrokeRef = useRef<WhiteboardPoint[] | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [recognising, setRecognising] = useState(false);
  const [message, setMessage] = useState("Write your mathematical working with a mouse, finger or stylus.");
  const draw = () => {
    const canvas = canvasRef.current; if (!canvas) return;
    const rectangle = canvas.getBoundingClientRect(); const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(rectangle.width * ratio) || canvas.height !== Math.round(rectangle.height * ratio)) { canvas.width = Math.round(rectangle.width * ratio); canvas.height = Math.round(rectangle.height * ratio); }
    const context = canvas.getContext("2d"); if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, rectangle.width, rectangle.height);
    context.strokeStyle = "#082f44"; context.lineWidth = 2.4; context.lineCap = "round"; context.lineJoin = "round";
    strokesRef.current.forEach((stroke) => { if (stroke.length < 2) return; context.beginPath(); context.moveTo(stroke[0].x, stroke[0].y); stroke.slice(1).forEach((point) => context.lineTo(point.x, point.y)); context.stroke(); });
  };
  useEffect(() => { draw(); const resize = () => draw(); window.addEventListener("resize", resize); return () => window.removeEventListener("resize", resize); }, []);
  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): WhiteboardPoint => { const rectangle = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - rectangle.left, y: event.clientY - rectangle.top, t: performance.now() }; };
  const beginStroke = (event: React.PointerEvent<HTMLCanvasElement>) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); const stroke = [pointFromEvent(event)]; strokesRef.current.push(stroke); activeStrokeRef.current = stroke; draw(); };
  const extendStroke = (event: React.PointerEvent<HTMLCanvasElement>) => { if (!activeStrokeRef.current) return; event.preventDefault(); activeStrokeRef.current.push(pointFromEvent(event)); draw(); };
  const finishStroke = () => { if (!activeStrokeRef.current) return; activeStrokeRef.current = null; setStrokeCount(strokesRef.current.length); };
  const undo = () => { strokesRef.current.pop(); setStrokeCount(strokesRef.current.length); draw(); setMessage("Last stroke removed."); };
  const clear = () => { strokesRef.current = []; activeStrokeRef.current = null; setStrokeCount(0); onChange(""); draw(); setMessage("Whiteboard cleared."); };
  const recognise = async () => {
    if (!strokesRef.current.length) return setMessage("Write on the whiteboard before converting it to text.");
    const handwritingNavigator = navigator as Navigator & { createHandwritingRecognizer?: (constraints: { languages: string[] }) => Promise<HandwritingRecognizerApi> };
    const strokeConstructor = (window as unknown as { HandwritingStroke?: new () => HandwritingStrokeApi }).HandwritingStroke;
    if (!handwritingNavigator.createHandwritingRecognizer || !strokeConstructor) { setMessage("Automatic handwriting recognition is not available in this browser. Type the transcription below while keeping your written working visible."); return; }
    setRecognising(true); setMessage("Converting handwriting to editable text…");
    let recognizer: HandwritingRecognizerApi | null = null;
    try {
      recognizer = await handwritingNavigator.createHandwritingRecognizer({ languages: ["en"] });
      const drawing = recognizer.startDrawing({ recognitionType: "text" });
      strokesRef.current.forEach((points) => { const stroke = new strokeConstructor(); points.forEach((point) => stroke.addPoint(point)); drawing.addStroke(stroke); });
      const predictions = await drawing.getPrediction(); const transcription = predictions[0]?.text?.trim() ?? "";
      if (transcription) { onChange(transcription); setMessage("Handwriting converted. Check and correct the transcription before submitting."); }
      else setMessage("No reliable transcription was returned. Type the mathematical answer below.");
    } catch { setMessage("This device could not convert the handwriting. Type the transcription below while keeping your working visible."); }
    finally { recognizer?.finish(); setRecognising(false); }
  };
  return <section className="math-whiteboard"><header><div><span><Sigma /></span><div><b>Mathematical working whiteboard</b><p>Show each step, then convert the handwriting into an editable answer.</p></div></div><small>{strokeCount} stroke{strokeCount === 1 ? "" : "s"}</small></header><div className="whiteboard-canvas-wrap"><canvas ref={canvasRef} aria-label="Whiteboard for handwritten mathematical working" onPointerDown={beginStroke} onPointerMove={extendStroke} onPointerUp={finishStroke} onPointerCancel={finishStroke} onPointerLeave={finishStroke} /></div><div className="whiteboard-tools"><button type="button" onClick={undo} disabled={!strokeCount}><Undo2 /> Undo</button><button type="button" onClick={clear} disabled={!strokeCount}>Clear board</button><button type="button" className="recognise" onClick={recognise} disabled={recognising}><Pencil /> {recognising ? "Converting…" : "Convert handwriting to text"}</button></div><p className="whiteboard-message" aria-live="polite">{message}</p><label>Editable mathematical answer / transcription<textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder="Converted handwriting appears here. You can also type or correct symbols and equations." /></label></section>;
}

const learnerVisibleSource = (source?: string) => {
  const value = String(source ?? "").trim();
  return /ai-assisted|openai|google vertex|vertex ai/i.test(value) ? "" : value;
};
const activityKindLabel = (activity: CourseActivity) => activity.kind === "inline" ? "SECTION LEARNING ACTIVITY" : activity.kind === "colab" ? "COLAB CODING" : `${activity.discipline?.toUpperCase() || "INTERACTIVE"} VIRTUAL PRACTICAL`;

type ResponseEntryMode = "type" | "paste" | "either";
function RestrictedResponseTextarea({ value, onChange, mode = "either", placeholder }: { value: string; onChange: (value: string) => void; mode?: ResponseEntryMode; placeholder?: string }) {
  const guidance = mode === "type" ? "Type your own response here. Copying, pasting and dropping text are disabled in this answer box." : mode === "paste" ? "Paste your prepared response here. Direct typing is disabled for this activity." : "Type or paste your response here.";
  return <div className={`restricted-response ${mode}`}><textarea value={value} onPaste={(event) => { if (mode === "type") { event.preventDefault(); toast.info("Pasting is disabled for this response", { description: "The facilitator has configured this activity for typed responses." }); return; } if (mode === "paste") { event.preventDefault(); const text = event.clipboardData.getData("text"); onChange(text); } }} onKeyDown={(event) => { if (mode === "paste" && !(event.ctrlKey || event.metaKey) && !["Tab","Shift","Alt","Control","Meta","Escape","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","Backspace","Delete"].includes(event.key)) event.preventDefault(); }} onDrop={(event) => { if (mode === "type") event.preventDefault(); }} onCopy={(event) => { if (mode === "type") event.preventDefault(); }} onCut={(event) => { if (mode === "type") event.preventDefault(); }} onChange={(event) => { if (mode !== "paste") onChange(event.target.value); else if (!event.target.value) onChange(""); }} placeholder={placeholder ?? guidance} /><small><ShieldCheck /> {guidance}</small></div>;
}

function VideoTranscriptDialog({ material, courseCode, preview = false, inline = false, activity, activityStatus, onActivityStatus, onClose, onComplete, completeLabel = "Complete and continue", lessonCompleted = false, progressBusy = false, continueHint = "", sectionNote = "", uploadTask }: { material: CourseMaterial | null; courseCode: string; preview?: boolean; inline?:boolean; activity?: CourseActivity | null; activityStatus?: LearnerActivityStatus | null; onActivityStatus?: (activityId: string, status: LearnerActivityStatus) => void; onClose: () => void; onComplete?: () => void; completeLabel?: string; lessonCompleted?: boolean; progressBusy?: boolean; continueHint?: string; sectionNote?: string; uploadTask?: { title: string; onOpen: () => void } }) {
  const [activityResponse, setActivityResponse] = useState("");
  const [activityFile, setActivityFile] = useState<File | null>(null);
  const [activitySubmitting, setActivitySubmitting] = useState(false);
  const [localActivityStatus, setLocalActivityStatus] = useState<LearnerActivityStatus | null>(activityStatus ?? null);
  const responseDirty=useRef(false);
  const changeActivityResponse=(value:string)=>{responseDirty.current=true;setActivityResponse(value);};
  useEffect(()=>{responseDirty.current=false;setActivityResponse("");setActivityFile(null);},[material?.id,activity?.id]);
  useEffect(()=>{setLocalActivityStatus(activityStatus??null);},[activityStatus]);
  const [activityDraftLoaded,setActivityDraftLoaded]=useState(false);
  useEffect(()=>{setActivityDraftLoaded(false);if(preview||!activity?.id)return;let cancelled=false;fetch(`/api/delivery?area=workspace&courseCode=${encodeURIComponent(courseCode)}`).then(r=>r.json()).then((data:{items?:{item_key:string;value?:{response?:string}}[]})=>{if(cancelled)return;if(!responseDirty.current)setActivityResponse(data.items?.find(r=>r.item_key===`activity-draft:${activity.id}`)?.value?.response||"");setActivityDraftLoaded(true);}).catch(()=>toast.error("Saved activity response could not load."));return()=>{cancelled=true;};},[activity?.id,courseCode,preview]);
  useEffect(()=>{if(!activityDraftLoaded||preview||!activity?.id)return;const timer=setTimeout(()=>{void saveWorkspace(courseCode,`activity-draft:${activity.id}`,{response:activityResponse}).catch(()=>toast.error("Activity response could not save."));},1000);return()=>clearTimeout(timer);},[activityResponse,activityDraftLoaded,courseCode,activity?.id,preview]);
  useEffect(()=>{if(!activity||preview||localActivityStatus?.status!=="submitted")return;const timer=setInterval(()=>{void fetch(`/api/course-activity-status?courseCode=${encodeURIComponent(courseCode)}`).then(r=>r.json()).then((data:{statuses?:Record<string,LearnerActivityStatus>})=>{const status=data.statuses?.[activity.id];if(status&&status.status!=="submitted"){setLocalActivityStatus(status);onActivityStatus?.(activity.id,status);}});},5000);return()=>clearInterval(timer);},[localActivityStatus?.status,activity?.id,courseCode,preview]);
  const Header=inline?"header":DialogHeader,Title=inline?"h2":DialogTitle,Description=inline?"p":DialogDescription;
  if (!material) return null;
  const showTranscript = Boolean(material.transcript && material.transcriptPublished !== false);
  const originalFile = material.fileKey
    ? `/api/course-materials?key=${encodeURIComponent(material.fileKey)}`
    : (["Download", "File"].includes(material.kind) ? material.url ?? "" : "");
  const isMediaFile = Boolean(originalFile && /^(video|audio)\//.test(material.mimeType ?? ""));
  const isImageFile = Boolean(originalFile && /^image\//.test(material.mimeType ?? ""));
  const isPdfFile = Boolean(originalFile && (material.mimeType === "application/pdf" || material.fileName?.toLowerCase().endsWith(".pdf") || originalFile.toLowerCase().includes(".pdf")));
  // Preview may bypass the completion gate, but it must never display an
  // unanswered or failed activity as passed.
  const activityPassed = Boolean(localActivityStatus?.passed);
  const activityAwaitingMarking = localActivityStatus?.status === "submitted";
  const activityGateSatisfied = preview || activityPassed;
  const activityRequired = Boolean(activity?.required);
  const responseType = activity?.responseType ?? "long_text";
  const needsSeparateEvidence = Boolean(activity?.interactive && (uploadTask || requestsPracticalEvidence(activity.instructions)));
  const learnerInstructions = activity ? learnerActivityInstructions(activity.instructions) : "";
  const automatedImageLimit = activity?.gradingMode !== "facilitator" && activity?.gradingMode !== "rule";
  const fileLimit = responseType === "image" && automatedImageLimit ? 8 : 15;
  const materialText = material.kind === "Activity" ? learnerActivityInstructions(material.plainText ?? "") : material.plainText;
  const submitActivity = async () => {
    if (!activity) return;
    if (activity.lab && !preview) { let work: unknown; try { work = JSON.parse(activityResponse); } catch { return toast.error("Run the lab and complete your findings before submitting."); } const issues = labSubmissionIssues(activity.lab, work); if (issues.length) return toast.error(issues.join(" ")); }
    if(preview) {if(activity.interactive){try{const graded=gradeInteractive(activity.interactive,JSON.parse(activityResponse||"{}"),activity.maxMark||100);const status={passed:graded.mark/(activity.maxMark||100)*100>=activity.passMark,status:"assessed",mark:graded.mark,feedback:graded.feedback,criteria:graded.criteria,maximum:activity.maxMark||100,assessedAt:new Date().toISOString()};setLocalActivityStatus(status);onActivityStatus?.(activity.id,status);}catch(e){toast.error(e instanceof Error?e.message:"Invalid preview response.");}}else toast.info("Learner preview",{description:"No learner record is created."});return;}
    if (["short_text","long_text","link"].includes(responseType) && !activityResponse.trim()) return toast.error(responseType === "link" ? "Paste the HTTPS evidence link before submitting." : "Enter your activity response before submitting.");
    if (["file","image"].includes(responseType) && !activityFile) return toast.error(responseType === "image" ? "Upload your image, drawing or chart before submitting." : "Upload the required evidence file before submitting.");
    setActivitySubmitting(true);
    try {
      const body = new FormData(); body.append("courseCode", courseCode); body.append("activityId", activity.id); body.append("responseText", activityResponse); if (activityFile) body.append("evidence", activityFile);
      const response = await fetch("/api/learning-activity-submissions", { method: "POST", body });
      const result = await response.json() as { submission?: { status?:string;mark:number; maxMark:number; passMark:number; passed:boolean; feedback:string; criteria?: { criterion:string;score:number;maximum:number;feedback:string }[]; model?:string|null; attemptNumber?:number }; error?:string };
      if (!response.ok || !result.submission) throw new Error(result.error ?? "The learning activity could not be assessed.");
      const next: LearnerActivityStatus = { passed:Boolean(result.submission.passed), status:result.submission.status||"assessed", mark:result.submission.mark??null, feedback:result.submission.feedback, assessedAt:new Date().toISOString(), attemptNumber:result.submission.attemptNumber ?? null, maximum:result.submission.maxMark, passMark:result.submission.passMark, criteria:result.submission.criteria ?? [], model:result.submission.model ?? null };
      setLocalActivityStatus(next); onActivityStatus?.(activity.id, next); setActivityFile(null);
      if (next.passed) toast.success("Learning activity passed", { description: `Score ${next.mark}/${next.maximum}. Feedback has been recorded and this activity can now count toward section completion.` });
      else if(next.status==="submitted")toast.success("Evidence saved",{description:next.feedback});
      else toast.error("Activity not yet passed", { description: `Score ${next.mark}/${next.maximum}. Review the feedback and try again if another attempt is available.` });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The learning activity could not be assessed."); }
    finally { setActivitySubmitting(false); }
  };
  const content = <><Header><p className="eyebrow">{material.kind.toUpperCase()} · {material.sectionTitle ?? "COURSE CONTENT"}</p><Title>{material.title}</Title><Description>{learnerVisibleSource(material.source) ? `${learnerVisibleSource(material.source)} · ` : ""}{material.estimatedMinutes ?? 5} estimated minutes</Description></Header>
    <div className={showTranscript ? "video-transcript-layout" : "video-transcript-layout video-only"}>
      <div className="commercial-content-body">
        {sectionNote && <aside className="section-learning-note"><BookOpen /><div><b>About this section</b><p>{learnerActivityInstructions(sectionNote)}</p></div></aside>}
        {isPdfFile ? <details className="protected-pdf-viewer original-document-viewer"><summary><FileText /> View the original uploaded PDF</summary><header><div><FileText /><span><b>Original manual</b><small>Original layout · searchable and zoomable when supported by your browser</small></span></div><a href={originalFile} target="_blank" rel="noreferrer">Open full screen</a></header><iframe src={`${originalFile}#toolbar=1&navpanes=0&view=FitH`} title={`${material.title} PDF`} loading="lazy" /></details> : null}
        {isPdfFile && material.readableHtml ? <article className="readable-course-document" dangerouslySetInnerHTML={{ __html: material.readableHtml }} /> : null}
        {!isPdfFile && material.readableHtml ? <article className="readable-course-document" dangerouslySetInnerHTML={{ __html: material.readableHtml }} /> : null}
        {!isPdfFile && !material.readableHtml && material.kind === "Watch" && material.url ? (material.displayMode === "new_tab" ? <div className="external-video-card"><Video /><div><b>Supporting video</b><p>This video is configured to open outside the course frame.</p></div><a href={material.externalUrl ?? material.url} target="_blank" rel="noreferrer">Open video in a new tab</a></div> : <div className="transcript-video"><iframe src={material.url} title={material.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>) : null}
        {!isPdfFile && !material.readableHtml && isMediaFile ? material.mimeType?.startsWith("audio/") ? <audio controls src={originalFile} /> : <video controls src={originalFile} /> : null}
        {!isPdfFile && !material.readableHtml && isImageFile ? <figure className="uploaded-learning-image"><img src={originalFile} alt={material.title} /><figcaption>{material.title}</figcaption></figure> : null}
        {!isPdfFile && !material.readableHtml && material.kind === "Embed" && material.url ? <iframe className="sandboxed-resource" src={material.url} title={material.title} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" /> : null}
        {!isPdfFile && !material.readableHtml && !isMediaFile && !isImageFile && originalFile ? <div className="download-material"><FileText /><h3>{material.fileName ?? material.title}</h3><p>Open or download the original supplied for this course.</p><a href={originalFile} target="_blank" rel="noreferrer">Open original file</a></div> : null}
        {!isPdfFile && material.readableHtml && originalFile ? <a className="frame-fallback" href={originalFile} target="_blank" rel="noreferrer">Open original {material.fileName?.split(".").pop()?.toUpperCase() ?? "document"}</a> : null}
        {!material.readableHtml && materialText && !(material.kind === "Activity" && materialText === learnerInstructions) ? <article className="readable-course-document"><p>{materialText}</p></article> : null}
        {material.linkedVideoUrl ? (material.linkedVideoDisplay === "new_tab" ? <div className="linked-lesson-video external-video-card"><Video /><div><b>Supporting video</b><p>Open this facilitator-selected video in a new tab.</p></div><a href={material.linkedVideoUrl} target="_blank" rel="noreferrer">Open supporting video</a></div> : <div className="linked-lesson-video transcript-video"><iframe src={sectionVideoPreviewUrl(material.linkedVideoUrl) || material.linkedVideoUrl} title={`${material.title} supporting video`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>) : null}
        {material.externalUrl && material.kind !== "Watch" ? <a className="frame-fallback" href={material.externalUrl} target="_blank" rel="noreferrer">Open cited source in a new tab</a> : null}
        {activity?.lti && <ExternalActivityPlayer courseCode={courseCode} activity={activity} preview={preview} status={localActivityStatus} onStatus={status=>{setLocalActivityStatus(status);onActivityStatus?.(activity.id,status);}}/>}
        {activity && !activity.lti && <section className={activityPassed ? "learner-inline-activity passed" : "learner-inline-activity"}>{activity.promptImageUrl && activity.promptImagePlacement !== "below" && <figure className={`activity-prompt-media ${activity.promptImagePlacement ?? "above"} ${activity.promptImageSize ?? "medium"}`}><img src={activity.promptImageUrl} alt={activity.promptImageAlt || "Activity illustration"} /></figure>}<header><span>{activityPassed ? <CheckCircle2 /> : <FileCheck2 />}</span><div><p className="eyebrow">{activity.required ? "REQUIRED FOR COURSE COMPLETION" : "SUPPLEMENTARY LEARNING ACTIVITY"}</p><h3>{activity.title}</h3>{needsSeparateEvidence
          ? <><p>Answer the quiz questions here.</p>{uploadTask
            ? <div className="learner-activity-delivery"><b>Where to upload:</b> {uploadTask.title}. {activityPassed
              ? <button type="button" className="secondary-action" onClick={uploadTask.onOpen}>Open upload task</button>
              : <span>Continue to that task after passing the quiz.</span>}</div>
            : <p className="learner-activity-delivery">There is no file submission attached to this quiz. Ask your facilitator where to hand in the practical evidence.</p>}</>
          : <p className="learner-activity-instructions">{learnerInstructions || (activity.interactive ? "Answer the questions below." : "Complete the task and submit your response below.")}</p>}</div></header>{activity.promptImageUrl && activity.promptImagePlacement === "below" && <figure className={`activity-prompt-media below ${activity.promptImageSize ?? "medium"}`}><img src={activity.promptImageUrl} alt={activity.promptImageAlt || "Activity illustration"} /></figure>}<div className="inline-activity-rules"><span>Pass mark <b>{activity.passMark}%</b></span><span>Maximum <b>{activity.maxMark ?? 100}</b></span><span>Attempts <b>{activity.attemptsAllowed}</b></span><span>{activityGradingLabel(activity)}</span></div>{activityPassed && localActivityStatus ? <div className="inline-activity-feedback success"><CheckCircle2 /><div><b>Activity passed{localActivityStatus.mark === null ? "" : ` · ${localActivityStatus.mark}/${localActivityStatus.maximum ?? activity.maxMark ?? 100}`}</b><p>{localActivityStatus.feedback}</p>{localActivityStatus.criteria?.length ? <details><summary>Rubric feedback</summary>{localActivityStatus.criteria.map((criterion: { criterion:string; score:number; maximum:number; feedback:string }) => <p key={criterion.criterion}><b>{criterion.criterion}: {criterion.score}/{criterion.maximum}</b> — {criterion.feedback}</p>)}</details> : null}</div></div> : <>{activity.lab && <LearningLabPlayer key={activity.id} lab={activity.lab} value={activityResponse} onChange={changeActivityResponse} courseCode={courseCode} activityId={activity.id} preview={preview}/>} {activity.interactive && <InteractivePlayer key={activity.id} activity={preview ? learnerInteractive(activity.interactive) : activity.interactive} value={activityResponse} onChange={changeActivityResponse}/>} {!activity.lab && !activity.interactive && ["short_text","long_text"].includes(responseType) && <label>Your response<RestrictedResponseTextarea value={activityResponse} onChange={changeActivityResponse} mode={(activity?.responseEntryMode ?? "either") as ResponseEntryMode} placeholder="Complete the activity here. Your response will be marked against the approved answer rule or rubric." /></label>}{responseType === "link" && <label>HTTPS evidence link<input type="url" value={activityResponse} onChange={(event) => changeActivityResponse(event.target.value)} placeholder="https://…" /></label>}{!activity.interactive && ["file","image"].includes(responseType) && localActivityStatus?.status!=="submitted" && <><div className="learner-activity-delivery"><h4>Submit your work here</h4><p>{responseType === "image" ? "Choose one image below, then submit it for marking." : "Put all the required evidence in one file. Choose the file below, then submit it for marking."}</p></div><label className="inline-activity-upload"><Upload /><span><b>{responseType === "image" ? "Upload image, drawing or chart" : "Upload your work"}</b><small>{responseType === "image" ? "PNG, JPG, WEBP or other browser-readable image" : "PDF, DOCX, TXT or image"} · {fileLimit} MB maximum</small>{activityFile && <small>Selected: {activityFile.name}</small>}</span><input type="file" aria-label={responseType === "image" ? "Upload image" : "Upload your work"} accept={responseType === "image" ? "image/*" : ".pdf,.docx,.txt,.md,.rtf,image/*"} onChange={(event) => setActivityFile(event.target.files?.[0] ?? null)} /></label><label>Optional note<textarea value={activityResponse} onChange={(event) => changeActivityResponse(event.target.value)} placeholder="Add any explanation the grader should consider with the uploaded evidence." /></label></>}{localActivityStatus && localActivityStatus.status!=="not_started" && !localActivityStatus.passed && <div className="inline-activity-feedback retry"><FileCheck2 /><div><b>{localActivityStatus.status==="submitted"?"Saved. Grading pending":"Not yet passed"}{localActivityStatus.mark === null ? "" : ` · ${localActivityStatus.mark}/${localActivityStatus.maximum ?? activity.maxMark ?? 100}`}</b><p>{localActivityStatus.feedback}</p>{localActivityStatus.criteria?.length ? <details><summary>Rubric feedback</summary>{localActivityStatus.criteria.map((criterion: { criterion:string; score:number; maximum:number; feedback:string }) => <p key={criterion.criterion}><b>{criterion.criterion}: {criterion.score}/{criterion.maximum}</b> — {criterion.feedback}</p>)}</details> : null}</div></div>}<button type="button" className="dialog-primary inline-activity-submit" disabled={activitySubmitting || localActivityStatus?.status==="submitted"} onClick={() => void submitActivity()}>{activitySubmitting ? "Saving evidence…" : preview ? "Preview submission control" : localActivityStatus?.status==="submitted" ? "Evidence saved; grading pending" : activity.interactive ? "Submit answers" : localActivityStatus && localActivityStatus.status!=="not_started" ? "Submit improved attempt" : activity.gradingMode==="facilitator" ? "Submit evidence for human marking" : "Submit evidence for grading"}</button></>}<footer><MessageSquareText /><span>{activityPassed ? "Review your feedback before continuing." : activity.required ? "Pass this activity and review your feedback to complete the lesson." : "This activity is optional and does not block section completion."}</span></footer></section>}
      </div>
      {showTranscript && <section className="learner-transcript"><header><div><FileText /><b>Facilitator-reviewed transcript</b></div><span>{material.transcript?.split(/\s+/).filter(Boolean).length ?? 0} words</span></header><pre>{material.transcript}</pre></section>}
    </div>
    {onComplete && <footer className="lesson-dialog-actions">
      <span role="status">{activityRequired && !activityGateSatisfied
        ? <><FileCheck2 /> {activityAwaitingMarking ? "Your work is saved. Check back for feedback before continuing." : "Pass the required activity before completing this lesson."}</>
        : <><CheckCircle2 /> {preview ? "Preview progress is not saved to a learner record." : lessonCompleted ? "Lesson complete." : "Progress saves to your learner record."} {continueHint}</>}</span>
      <button type="button" className="dialog-primary" disabled={progressBusy || (activityRequired && !activityGateSatisfied)} onClick={onComplete}>
        {progressBusy ? "Checking progress…" : activityRequired && !activityGateSatisfied ? activityAwaitingMarking ? "Waiting for marking" : "Pass activity to complete lesson" : completeLabel} <ChevronRight aria-hidden="true" />
      </button>
    </footer>}
  </>;
  return inline?<section className="inline-lesson-content commercial-content-dialog">{content}<button className="secondary-action" onClick={onClose}>Return to section outline</button></section>:<Dialog open onOpenChange={(open)=>!open&&onClose()}><DialogContent className="video-transcript-dialog commercial-content-dialog">{content}</DialogContent></Dialog>;
}

export function PublishedCourseExperience({ course, onOpenActivity, onExit, preview = false, initialMaterialId = "", structured = false }: { course: Course; onOpenActivity: (activity: CourseActivity) => void; onExit?: () => void; preview?: boolean; initialMaterialId?: string; structured?: boolean }) {
  type Completion = { complete: boolean; certificateFeeGhs?: number; certificatePaymentRequired?: boolean; requirements: { id: string; label: string; complete: boolean; evidence?: string }[] };
  type ActivityStatus = LearnerActivityStatus;
  type AssessmentFeedback = { questionId:string; earned:number; available:number; markingMode:string; model?:string; feedback?:string; learnerAdvice?:string; criteria?: {criterion:string;score:number;maximum:number;feedback:string}[] };
  const [corporateSession,setCorporateSession]=useState<AssuranceClientSession|null>(null),[corporateKey,setCorporateKey]=useState("");
  const [essayFiles, setEssayFiles] = useState<Record<string, File>>({});
  const [resultReleaseAt, setResultReleaseAt] = useState("");
  const questions = (corporateSession?.questions as AssessmentQuestion[]|undefined) ?? course.assessmentConfig?.questions ?? []; const orderedMaterials = course.materials ?? []; const design = course.design ?? defaultCourseDesign(); const sections = design.sections.length ? design.sections : [{ id: "section-1", title: "Course learning", description: "Guided microcredential content" }]; const [stage, setStage] = useState<"materials" | "assessment" | "result">("materials"); const [activeSectionIndex, setActiveSectionIndex] = useState(0); const [answers, setAnswers] = useState<Record<string, unknown>>({}); const [videoReady, setVideoReady] = useState<Record<string, boolean>>({}); const [score, setScore] = useState<number | null>(null); const [passed, setPassed] = useState(false); const [assessmentPassedPreviously, setAssessmentPassedPreviously] = useState(false); const [awaitingMarking, setAwaitingMarking] = useState(false); const [certificate, setCertificate] = useState<CertificateRecord | null>(null); const [completion, setCompletion] = useState<Completion | null>(null); const [submitting, setSubmitting] = useState(false); const [selectedMaterial, setSelectedMaterial] = useState<CourseMaterial | null>(null); const [completedMaterialIds, setCompletedMaterialIds] = useState<string[]>([]); const [activityStatuses, setActivityStatuses] = useState<Record<string,ActivityStatus>>({}); const [assessmentFeedback, setAssessmentFeedback] = useState<AssessmentFeedback[]>([]); const [progressLoading, setProgressLoading] = useState(!preview); const sectionViewRef = useRef<HTMLDivElement | null>(null);
  const [courseView, setCourseView] = useState<CourseWorkspaceView>(initialMaterialId ? "lesson" : "overview");
  const [activityProgressLoading, setActivityProgressLoading] = useState(!preview && course.enrolled !== false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [notesTarget, setNotesTarget] = useState("");
  const onCorporateSession=useCallback((session:AssuranceClientSession,key:string,restoreAnswers:boolean)=>{setCorporateSession(session);setCorporateKey(key);if(restoreAnswers)setAnswers(session.answers||{});},[]);
  const [corporateNow,setCorporateNow]=useState(()=>Date.now());
  useEffect(()=>{if(!assuranceEnabled(design.assurance))return;const timer=setInterval(()=>setCorporateNow(Date.now()),1000);return()=>clearInterval(timer);},[design.assurance]);
  useEffect(() => {
    if (preview || course.enrolled === false) { setProgressLoading(false); return; }
    fetch(`/api/learning-progress?courseCode=${encodeURIComponent(course.code)}`).then(response => response.json()).then((result: { completedMaterialIds?: string[]; lastMaterialId?: string; progress?: { materialId: string; lastPosition: number }[] }) => {
      setCompletedMaterialIds(result.completedMaterialIds ?? []);
      const params = new URLSearchParams(window.location.search);
      const requestedView = params.get("view");
      if (structured && (requestedView === "overview" || requestedView === "grades" || requestedView === "assessment" || requestedView === "course-notes")) { setCourseView(requestedView); return; }
      if (structured && params.has("section")) {
        const index = sections.findIndex(section => section.id === params.get("section"));
        if (index >= 0) { setActiveSectionIndex(index); setCourseView("section"); return; }
      }
      const routeId = initialMaterialId || decodeURIComponent(window.location.pathname.split("/")[3] || "");
      const id = routeId || result.lastMaterialId;
      const material = orderedMaterials.find((m, i) => materialKey(m, i) === id) || (structured && requestedView === "notes" ? orderedMaterials[0] : undefined);
      if (material) {
        setSelectedMaterial(material); setActiveSectionIndex(materialSectionIndex(material, sections));
        if (structured) setCourseView("lesson");
        if (structured && requestedView === "notes") { setNotesTarget(materialKey(material, orderedMaterials.indexOf(material))); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("lesson-notes")?.scrollIntoView({behavior:"smooth",block:"start"}))); }
        const position = result.progress?.find(item => item.materialId === id)?.lastPosition;
        if (position && requestedView !== "notes") requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({top:position,behavior:"instant"})));
      }
    }).catch(() => toast.error("Learning progress could not be loaded. Please refresh and try again."))
      .finally(() => setProgressLoading(false));
  }, [course.code, course.enrolled, preview, initialMaterialId, structured]);
  useEffect(() => { if (preview || course.enrolled === false) return; fetch(`/api/assessments?courseCode=${encodeURIComponent(course.code)}`).then((response) => response.json()).then((result: { submissions?: { passed?: boolean; finalScore?: number | null }[]; passedAssessment?: { passed?: boolean; score?: number | null } | null }) => { const passedSubmission = (result.submissions ?? []).find((item) => item.passed); const priorPass = passedSubmission ?? (result.passedAssessment?.passed ? { passed: true, finalScore: result.passedAssessment.score ?? null } : undefined); if (priorPass) { setAssessmentPassedPreviously(true); setPassed(true); setScore(priorPass.finalScore ?? null); } }).catch(() => undefined); }, [course.code, course.enrolled, preview, initialMaterialId]);
  useEffect(() => {
    if (preview || course.enrolled === false) { setActivityProgressLoading(false); return; }
    const request = new AbortController();
    setActivityProgressLoading(true);
    fetch(`/api/course-activity-status?courseCode=${encodeURIComponent(course.code)}`, { signal: request.signal })
      .then((response) => response.json())
      .then((result: { statuses?: Record<string, ActivityStatus> }) => {
        if (!request.signal.aborted) setActivityStatuses(result.statuses ?? {});
      })
      .catch(() => { if (!request.signal.aborted) setActivityStatuses({}); })
      .finally(() => { if (!request.signal.aborted) setActivityProgressLoading(false); });
    return () => request.abort();
  }, [course.code, course.enrolled, preview, initialMaterialId]);
  useEffect(()=>{if(!awaitingMarking||preview)return;const timer=setInterval(()=>{void fetch(`/api/assessments?courseCode=${encodeURIComponent(course.code)}`).then(r=>r.json()).then((data:{submissions?:{status:string;finalScore:number|null;passed:boolean;automaticFeedback:AssessmentFeedback[];markerFeedback:string}[]})=>{const latest=data.submissions?.[0];if(latest&&["marked","resubmit"].includes(latest.status)){setAwaitingMarking(false);setScore(latest.finalScore);setPassed(latest.passed);setAssessmentPassedPreviously(latest.passed);setAssessmentFeedback(latest.automaticFeedback||[]);toast.success("Assessment feedback available");}});},4000);return()=>clearInterval(timer);},[awaitingMarking,preview,course.code]);
  const [answersLoaded, setAnswersLoaded] = useState(false);
  useEffect(() => { if (preview || course.enrolled === false || assuranceEnabled(design.assurance)) return; fetch(`/api/delivery?area=workspace&courseCode=${encodeURIComponent(course.code)}`).then(r=>r.json()).then((data:{items?:{item_key:string;value:unknown}[]})=>{const draft=data.items?.find(r=>r.item_key==="assessment-draft")?.value;if(draft&&typeof draft==="object")setAnswers(draft as Record<string,unknown>);setAnswersLoaded(true);}).catch(()=>toast.error("Saved assessment answers could not load.")); }, [course.code,course.enrolled,preview,design.assurance]);
  useEffect(() => { if (!answersLoaded || preview || stage === "result" || assuranceEnabled(design.assurance)) return; const timer=setTimeout(()=>{void saveWorkspace(course.code,"assessment-draft",answers).catch(()=>toast.error("Assessment answers could not save. Keep this page open."));},1000);return()=>clearTimeout(timer); },[answers,answersLoaded,course.code,preview,stage,design.assurance]);
  useEffect(() => { if (preview || !selectedMaterial || course.enrolled === false) return; const id=selectedMaterial.id||`material-${orderedMaterials.indexOf(selectedMaterial)+1}`;window.history.replaceState({},"",`/learn/${encodeURIComponent(course.code)}/${encodeURIComponent(id)}`);void fetch("/api/learning-progress",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({courseCode:course.code,materialId:id,completed:false})}); }, [course.code,course.enrolled,preview,selectedMaterial]);
  useEffect(()=>{if(preview||!selectedMaterial||course.enrolled===false)return;let timer:ReturnType<typeof setTimeout>;const save=()=>{clearTimeout(timer);timer=setTimeout(()=>{void fetch("/api/learning-progress",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({courseCode:course.code,materialId:selectedMaterial.id||`material-${orderedMaterials.indexOf(selectedMaterial)+1}`,lastPosition:Math.round(window.scrollY)}),keepalive:true});},800);};window.addEventListener("scroll",save,{passive:true});return()=>{clearTimeout(timer);window.removeEventListener("scroll",save);};},[selectedMaterial,preview,course.code,course.enrolled]);
  const materialId = (material: CourseMaterial, index: number) => String(material.id ?? `material-${index + 1}`);
  const inlineActivityForMaterial = (material: CourseMaterial) => (course.activities ?? []).find((activity) => activity.kind === "inline" && activity.materialId === materialKey(material, orderedMaterials.indexOf(material)));
  const requiredMaterials = orderedMaterials.filter((material) => material.required !== false); const requiredActivities=(course.activities??[]).filter((activity)=>activity.required!==false || design.delivery?.requiredPracticalIds.includes(activity.id)); const requiredMaterialsComplete = requiredMaterials.every((material) => completedMaterialIds.includes(materialId(material, orderedMaterials.indexOf(material)))); const requiredActivitiesComplete = preview || requiredActivities.every((activity)=>Boolean(activityStatuses[activity.id]?.passed)); const requiredComplete=requiredMaterialsComplete&&requiredActivitiesComplete; const requiredTotal=requiredMaterials.length+requiredActivities.length; const requiredDone=requiredMaterials.filter((material)=>completedMaterialIds.includes(materialId(material,orderedMaterials.indexOf(material)))).length+requiredActivities.filter((activity)=>activityStatuses[activity.id]?.passed).length; const learningPercent = requiredTotal ? Math.round((requiredDone / requiredTotal) * 100) : 100;
  const sequenced = !preview && course.assessmentConfig?.progressionPolicy === REQUIRED_ACTIVITY_POLICY;
  const pendingSections = new Set(requiredMaterials.flatMap(material => completedMaterialIds.includes(materialId(material, orderedMaterials.indexOf(material)))
    ? [] : [materialSectionIndex(material, sections)]));
  requiredActivities.filter(activity => !activityStatuses[activity.id]?.passed).forEach(activity =>
    pendingSections.add(activitySectionIndex(activity, orderedMaterials, sections)));
  const firstPendingSection = [...pendingSections].sort((a, b) => a - b)[0] ?? sections.length - 1;
  const sectionLocked = (index: number) => sequenced && index > firstPendingSection;
  const showProgressionBlock = () => toast.info("Finish the earlier section first", {
    description: `Complete the lessons and pass the required activities in ${sections[firstPendingSection].title}.`,
  });
  const openCourseActivity = (activity: CourseActivity) => {
    if (sectionLocked(activitySectionIndex(activity, orderedMaterials, sections))) return showProgressionBlock();
    onOpenActivity?.(activity);
  };
  const activeLessonLocked = !!selectedMaterial && sectionLocked(materialSectionIndex(selectedMaterial, sections));
  const showSection = (target: number) => {
    setStage("materials"); setActiveSectionIndex(target); setSelectedMaterial(null);
    if (structured) { setCourseView("section"); window.history.replaceState({}, "", `/learn/${encodeURIComponent(course.code)}?section=${encodeURIComponent(sections[target].id)}`); }
    requestAnimationFrame(() => sectionViewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const goToSection = (index: number) => {
    const target = Math.max(0, Math.min(index, sections.length - 1));
    if (sectionLocked(target)) return showProgressionBlock();
    showSection(target);
  };
  const showMaterial = (material: CourseMaterial, sectionIndex: number) => {
    setStage("materials"); setActiveSectionIndex(sectionIndex);
    setSelectedMaterial(material); if (structured) setCourseView("lesson");
  };
  const openMaterial = (material: CourseMaterial) => {
    const target = materialSectionIndex(material, sections);
    if (sectionLocked(target)) return showProgressionBlock();
    showMaterial(material, target);
  };
  const openWorkspaceView = (view: "overview" | "grades" | "assessment") => {
    setStage("materials"); setSelectedMaterial(null); setCourseView(view);
    window.history.replaceState({}, "", `/learn/${encodeURIComponent(course.code)}?view=${view}`);
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const selectedIndex = selectedMaterial ? orderedMaterials.indexOf(selectedMaterial) : -1;
  const selectedId = selectedMaterial ? materialId(selectedMaterial, selectedIndex) : "";
  const lessonCompleted = Boolean(selectedId && completedMaterialIds.includes(selectedId));
  const selectedActivity = selectedMaterial ? inlineActivityForMaterial(selectedMaterial) : undefined;
  const linkedUpload = selectedActivity ? (course.activities ?? []).find(activity =>
    activity.uploadForActivityId === selectedActivity.id && activity.responseType === "file" && !activity.interactive
  ) : undefined;
  const uploadMaterial = linkedUpload ? orderedMaterials.find((material, index) => materialKey(material, index) === linkedUpload.materialId) : undefined;
  const assessmentAvailable = assessmentRequired(design.certificate.awardType) && questions.length > 0;
  const lessonProgressBusy = progressLoading || activityProgressLoading || savingLesson;
  const continuation = selectedMaterial ? nextRequiredCourseStep({
    materials: orderedMaterials, sections,
    completedMaterialIds: new Set([...completedMaterialIds, selectedId]),
    requiredActivities: preview ? [] : requiredActivities,
    passedActivityIds: new Set(requiredActivities.filter(activity => activityStatuses[activity.id]?.passed).map(activity => activity.id)),
    finalAssessment: assessmentPassedPreviously ? "passed" : assessmentAvailable ? "available" : "none",
  }) : null;
  const continueLabel = continuation?.kind === "lesson" && uploadMaterial && orderedMaterials[continuation.materialIndex] === uploadMaterial
    ? (lessonCompleted ? "Continue to upload task" : "Complete lesson and go to upload")
    : continuation?.kind === "assessment" ? (lessonCompleted ? "Go to final assessment" : "Complete lesson and go to assessment")
    : continuation?.kind === "grades" ? (lessonCompleted ? "View grades and feedback" : "Complete lesson and view grades")
    : continuation?.kind === "overview" ? (lessonCompleted ? "Return to course overview" : "Complete final lesson")
    : !lessonCompleted ? "Complete and continue"
    : continuation?.kind === "lesson" && continuation.sectionIndex > activeSectionIndex ? "Continue to next section"
    : continuation?.kind === "lesson" && continuation.materialIndex > selectedIndex ? "Continue to next lesson"
    : "Continue required learning";
  const continueHint = lessonProgressBusy ? ""
    : continuation?.kind === "lesson" ? `Next: ${orderedMaterials[continuation.materialIndex].title}.`
    : continuation?.kind === "section" ? `Still required: ${continuation.activity.title}.` : "";
  const continueLesson = async () => {
    if (!selectedId || !continuation || lessonProgressBusy) return;
    if (!preview && !lessonCompleted) {
      setSavingLesson(true);
      try {
        const response = await fetch("/api/learning-progress", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ courseCode: course.code, materialId: selectedId, completed: true }) });
        const result = await response.json() as { saved?: boolean; error?: string };
        if (!response.ok || !result.saved) throw new Error(result.error ?? "Progress could not be saved.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Progress could not be saved."); return;
      } finally { setSavingLesson(false); }
    }
    if (!lessonCompleted) setCompletedMaterialIds(items => [...new Set([...items, selectedId])]);
    if (continuation.kind === "lesson") {
      showMaterial(orderedMaterials[continuation.materialIndex], continuation.sectionIndex);
      if (structured) window.scrollTo({ top: 0, behavior: "instant" });
    } else if (continuation.kind === "section") {
      showSection(continuation.sectionIndex);
      if (continuation.activity.kind === "inline") toast.info("This required activity has no lesson link", { description: "Ask your facilitator where to complete it." });
    } else if (continuation.kind === "assessment") {
      if (structured) openWorkspaceView("assessment");
      else { setSelectedMaterial(null); setStage("assessment"); }
    } else if (structured) openWorkspaceView(continuation.kind === "grades" ? "grades" : "overview");
    else { setSelectedMaterial(null); setStage("materials"); }
  };
  const submit = async () => { if (preview) { setScore(100); setPassed(true); setCertificate(null); setCompletion(null); setStage("result"); toast.success("Preview assessment completed", { description: "No learner record or certificate was created." }); return; } setSubmitting(true); try { const body = JSON.stringify({ courseCode: course.code, answers, assuranceSessionId: corporateSession?.id });
      const uploadQuestions = questions.filter(question => question.type === "Essay" && question.essayResponseFormat === "upload");
      const form = uploadQuestions.length ? new FormData() : null;
      if (form) {
        form.set("assessment", body);
        for (const q of uploadQuestions) if (essayFiles[q.id]) form.set(`essay-${q.id}`, essayFiles[q.id]);
      }
      const response = await fetch("/api/assessments", { method: "POST",
        headers: { ...(!form ? { "content-type": "application/json" } : {}), ...(corporateKey ? { "x-assessment-key": corporateKey } : {}) }, body: form ?? body }); const result = await response.json() as { score?: number | null; releaseAt?:string; passMark?:number; passed?: boolean; awaitingMarking?: boolean; feedback?:AssessmentFeedback[]; certificate?: CertificateRecord; completion?: Completion; error?: string }; if (!response.ok) throw new Error(result.error ?? "Assessment could not be submitted."); setScore(result.score ?? null); setAssessmentFeedback(result.feedback??[]); setPassed(Boolean(result.passed)); if (result.passed) setAssessmentPassedPreviously(true); setAwaitingMarking(Boolean(result.awaitingMarking)); setResultReleaseAt(result.releaseAt || ""); setEssayFiles({}); setCertificate(result.certificate ?? null); setCompletion(result.completion ?? null); setStage("result"); toast.success(result.awaitingMarking ? "Assessment submitted" : result.passed ? "Assessment passed" : "Assessment marked", { description: result.awaitingMarking ? "Your result will appear after marking and the scheduled release time, if set." : result.certificate ? "Your verified UCC certificate is ready." : `Score: ${result.score ?? 0}%` }); } catch (error) { toast.error(error instanceof Error ? error.message : "Assessment could not be submitted."); } finally { setSubmitting(false); } };
  const corporatePanel=<CorporateAssessmentLearner code={course.code} policy={design.assurance} activeAssessment={stage==="assessment"} preview={preview} answers={answers} onSession={onCorporateSession}/>;
  const corporateReady=preview||!assuranceEnabled(design.assurance)||Boolean(corporateSession?.status==="active"&&!corporateSession.evidenceFollowup&&(!corporateSession.expiresAt||Date.parse(corporateSession.expiresAt)>corporateNow)&&(!corporateSession.policy.webcamCheckpoints||Boolean(corporateSession.lastCheckpointAt&&corporateNow-Date.parse(corporateSession.lastCheckpointAt)<(corporateSession.policy.checkpointMinutes*60+60)*1000)));
  const renderWorkspace = (content: ReactNode) => structured ? <div className="course-workspace-layout"><CourseLearningNavigation code={course.code} sections={sections} materials={orderedMaterials} completedIds={completedMaterialIds} activeSection={activeSectionIndex} activeMaterial={selectedMaterial ? materialKey(selectedMaterial, orderedMaterials.indexOf(selectedMaterial)) : ""} view={stage === "materials" ? courseView : "assessment"} onView={openWorkspaceView} onSection={goToSection} onMaterial={openMaterial}/><div className="course-workspace-main">{content}</div></div> : content;
  if (activeLessonLocked && structured && stage === "materials") {
    if (progressLoading || activityProgressLoading) return renderWorkspace(<p role="status">Checking your learning progress…</p>);
    return renderWorkspace(<div className="empty-state"><p>Complete the required work in {sections[firstPendingSection].title} before opening this lesson.</p><button className="dialog-primary" onClick={() => goToSection(firstPendingSection)}>Continue the earlier section</button></div>);
  }
  if (structured && stage === "materials" && courseView === "course-notes") return renderWorkspace(<section className="course-assessment-overview"><h2>Course notes</h2><p>Your saved notes for this course are private to your account.</p><LearnerCourseTools code={course.code} initialOpen/></section>);
  if (structured && stage === "materials" && courseView === "grades") return renderWorkspace(<LearnerCourseGrades code={course.code} title={course.title} activities={course.activities ?? []} hasAssessment={Boolean(questions.length || course.assessmentConfig?.questionCount)}/>);
  if (structured && stage === "materials" && courseView === "assessment") return renderWorkspace(<section className="course-assessment-overview"><p className="course-workspace-eyebrow">ASSESSMENTS</p><h2>Course assessment</h2>{progressLoading ? <p role="status">Checking your learning progress…</p> : !assessmentRequired(design.certificate.awardType) ? <p>This course uses its approved participation requirements. Check the course overview and your credential wallet for details.</p> : assessmentPassedPreviously ? <p>You have passed the course assessment. Your recorded result is available under grades and feedback.</p> : !questions.length ? <p>No course assessment is available yet. Your facilitator will provide it when it is ready.</p> : !requiredComplete ? <p>Complete the required lessons and activities before starting your assessment. {requiredDone} of {requiredTotal} required items are complete.</p> : <><p>Your required learning is complete. When you are ready, open the course assessment.</p><button className="dialog-primary" onClick={() => setStage("assessment")}>Start assessment</button></>}<button className="course-text-button" onClick={() => openWorkspaceView("grades")}>View grades and feedback</button></section>);
  if (stage === "result") return renderWorkspace(<div className="published-course-result">{corporatePanel}{certificate ? <CertificateCard certificate={certificate} /> : <div className="completion-result"><span className={passed ? "passed" : "retry"}>{awaitingMarking ? <Clock3 /> : passed ? <CheckCircle2 /> : <FileCheck2 />}</span><h3>{awaitingMarking ? "Assessment saved; grading pending" : passed ? "Assessment passed" : `Assessment result: ${score ?? 0}%`}</h3><p>{awaitingMarking ? resultReleaseAt ? `Your result and feedback will appear when grading is complete and results open on ${new Date(resultReleaseAt).toLocaleString("en-GH",{timeZone:"Africa/Accra"})} Ghana time.` : "Your submission is saved. Results appear here after marking." : passed ? "Your result is recorded. Complete every remaining required activity below to unlock the UCC digital certificate." : "Review the learning materials and try the assessment again when ready."}</p>{assessmentFeedback.length>0&&<div className="assessment-feedback-panel"><h4>Assessment feedback</h4>{assessmentFeedback.map((item,index)=><article key={`${item.questionId}-${index}`}><div><b>Question {index+1}: {item.earned}/{item.available}</b></div>{item.feedback&&<p>{item.feedback}</p>}{item.learnerAdvice&&<small>{item.learnerAdvice}</small>}{item.criteria?.length?<details><summary>Rubric detail</summary>{item.criteria.map((criterion: { criterion: string; score: number; maximum: number; feedback: string })=><p key={criterion.criterion}><b>{criterion.criterion}: {criterion.score}/{criterion.maximum}</b> — {criterion.feedback}</p>)}</details>:null}</article>)}</div>}{completion?.requirements?.length ? <div className="completion-checklist">{completion.requirements.map((requirement) => <article className={requirement.complete ? "complete" : "pending"} key={requirement.id}>{requirement.complete ? <CheckCircle2 /> : <Clock3 />}<div><b>{requirement.label}</b><span>{requirement.complete ? "Requirement complete" : "Still required"}</span></div></article>)}</div> : null}<button className="dialog-primary" onClick={() => awaitingMarking || passed ? (structured ? openWorkspaceView("overview") : setStage("materials")) : setStage("assessment")}>{awaitingMarking || passed ? "Return to course" : "Try assessment again"}</button></div>}</div>);
  if (stage === "materials") {
    const visibleSectionIndex = Math.min(activeSectionIndex, sections.length - 1);
    const activeSection = sections[visibleSectionIndex];
    const sectionMaterials = orderedMaterials.filter((material) => materialSectionIndex(material, sections) === visibleSectionIndex);
    const sectionRequiredMaterials = sectionMaterials.filter((material) => material.required !== false);
    const sectionActivities=(course.activities??[]).filter(activity => activitySectionIndex(activity, orderedMaterials, sections) === visibleSectionIndex);
    const sectionStandaloneActivities = sectionActivities.filter(activity => activity.kind !== "inline");
    const sectionRequiredActivities=sectionActivities.filter(activity => activity.required !== false || design.delivery?.requiredPracticalIds.includes(activity.id));
    const completedInSection = sectionRequiredMaterials.filter((material) => completedMaterialIds.includes(materialId(material, orderedMaterials.indexOf(material)))).length;
    const completedActivitiesInSection=sectionRequiredActivities.filter((activity)=>activityStatuses[activity.id]?.passed).length;
    const sectionRequirementCount = sectionRequiredMaterials.length + sectionRequiredActivities.length;
    const sectionComplete = sectionRequirementCount > 0 && completedInSection === sectionRequiredMaterials.length && completedActivitiesInSection === sectionRequiredActivities.length;
    const resumeMaterial = sectionMaterials.find((material) => !completedMaterialIds.includes(materialId(material, orderedMaterials.indexOf(material)))) ?? sectionMaterials[0];
    const startLabel = sectionComplete ? "Review section" : completedInSection > 0 ? "Continue section" : "Start learning";
    return renderWorkspace(<div className="published-course commercial-learner-course">
      {!preview && course.enrolled !== false && (!structured || courseView === "lesson") && <div id="lesson-notes"><LearnerCourseTools code={course.code} materialId={selectedMaterial?.id} initialOpen={Boolean(structured && selectedMaterial && notesTarget === materialKey(selectedMaterial, orderedMaterials.indexOf(selectedMaterial)))}/></div>}
      {!structured && <><p className="saved-answer-status">{assuranceEnabled(design.assurance)?"Assessment answers save to your verified browser session.":"Assessment answers save automatically across your devices."}</p>{corporatePanel}</>}
      {!structured && <nav className="learner-course-navigator" aria-label="Course section navigation">
        <div className="learner-course-nav-status">
          {onExit && <button className="course-exit-button" onClick={onExit} aria-label="Close course and return to My microcredentials"><X /> Exit course</button>}
          <span>Section {visibleSectionIndex + 1} of {sections.length}</span>
          <b>{activeSection.title}</b>
        </div>
        <label className="course-section-select"><span>Go to section</span><select value={visibleSectionIndex} onChange={(event) => goToSection(Number(event.target.value))}>{sections.map((section, index) => <option key={section.id} value={index} disabled={sectionLocked(index)}>{index + 1}. {section.title}</option>)}</select></label>
        <div className="learner-course-nav-actions">
          <button onClick={() => goToSection(visibleSectionIndex - 1)} disabled={visibleSectionIndex === 0}><ArrowLeft /> Previous</button>
          <button className="start-learning-button" onClick={() => resumeMaterial && openMaterial(resumeMaterial)} disabled={!resumeMaterial}><CirclePlay /> {startLabel}</button>
          <button onClick={() => goToSection(visibleSectionIndex + 1)} disabled={visibleSectionIndex === sections.length - 1 || sectionLocked(visibleSectionIndex + 1)}>Next <ChevronRight /></button>
        </div>
      </nav>}
      {(!structured || courseView === "overview") && <><section className="learner-course-hero"><div><p className="eyebrow">{design.offeringType === "programme_course" ? "PROGRAMME COURSE" : design.category.toUpperCase() + " MICROCREDENTIAL"}</p><h2>{course.title}</h2><p>{course.description}</p><div><span><Gauge /> {design.level}</span><span><Clock3 /> {design.expectedHours} hours</span><span><BookOpen /> {design.deliveryPattern}</span><span><Users /> {course.facilitatorName}</span></div></div><Award /></section>
      <section className="course-reading-progress"><div><span>Learning progress</span><b>{progressLoading ? "Loading…" : `${learningPercent}%`}</b></div><Progress value={learningPercent} /><small>{completedMaterialIds.length} lesson{completedMaterialIds.length === 1 ? "" : "s"} completed · progress is saved automatically</small></section>
      <details className="learner-course-overview" open={structured || undefined}><summary><span><BookOpen /></span><div><b>Course overview and outcomes</b><small>Review the objectives, skills and assessment evidence for this course.</small></div><ChevronDown /></summary><div className="learner-blueprint"><section><p className="eyebrow">WHAT YOU WILL LEARN</p><h3>Course objectives</h3><ul>{design.objectives.map((objective) => <li key={objective}><CheckCircle2 /> {objective}</li>)}</ul></section><section><p className="eyebrow">MEASURABLE ACHIEVEMENT</p><h3>Learning outcomes</h3>{design.outcomes.map((outcome, index) => <article key={outcome.id}><span>{index + 1}</span><div><b>{outcome.statement}</b><small>{outcome.skill} · {outcome.assessmentMethod}</small></div></article>)}</section></div></details>
      {structured && <section className="course-overview-modules"><h2>Course modules</h2><p>Open a module to see its lessons and learning activities.</p><div>{sections.map((section, index) => { const items = orderedMaterials.filter(material => materialSectionIndex(material, sections) === index); const done = items.filter(material => completedMaterialIds.includes(materialKey(material, orderedMaterials.indexOf(material)))).length; return <button key={section.id} onClick={() => goToSection(index)} aria-disabled={sectionLocked(index)}><span>MODULE {index + 1}</span><strong>{section.title}</strong><small>{sectionLocked(index) ? "Complete the earlier section first" : `${done} of ${items.length} lessons completed`}</small></button>; })}</div></section>}</>}
      {(!structured || courseView === "section") && <div className="published-syllabus active-course-section" ref={sectionViewRef}><section><header><span>{visibleSectionIndex + 1}</span><div><p className="eyebrow">CURRENT COURSE SECTION</p><h3>{activeSection.title}</h3><p>{activeSection.description}</p></div><em className={sectionComplete ? "section-state complete" : "section-state"}>{sectionComplete ? <><CheckCircle2 /> Complete</> : `${completedInSection}/${sectionRequiredMaterials.length} lessons · ${completedActivitiesInSection}/${sectionRequiredActivities.length} activities`}</em></header>{structured && (() => { const linked = new Set(sectionMaterials.flatMap(material => material.outcomeIds ?? [])); const outcomes = design.outcomes.filter(outcome => linked.has(outcome.id)); return outcomes.length ? <div className="course-module-outcomes"><h4>Module learning outcomes</h4><ul>{outcomes.map(outcome => <li key={outcome.id}>{outcome.statement}</li>)}</ul></div> : null; })()}<div className="published-materials">{sectionMaterials.map((material, index) => { const globalIndex = orderedMaterials.indexOf(material); const transcriptIncluded = Boolean(material.transcript && material.transcriptPublished !== false); const completed = completedMaterialIds.includes(materialId(material, globalIndex)); const linkedActivity=inlineActivityForMaterial(material); return <article className={completed ? "lesson-completed" : ""} key={material.id ?? `${material.title}-${index}`}><span>{completed ? <CheckCircle2 /> : index + 1}</span><div><b>{material.unitTitle ?? material.kind}{transcriptIncluded ? " · Transcript included" : ""}</b><h3>{material.title}</h3><p>{learnerVisibleSource(material.source) ? `${learnerVisibleSource(material.source)} · ` : ""}{material.estimatedMinutes ?? 5} min</p>{material.plainText && <p className="lesson-content-preview">{material.plainText.slice(0, 220)}{material.plainText.length > 220 ? "…" : ""}</p>}{linkedActivity && <small className="lesson-activity-badge"><FileCheck2 /> {linkedActivity.required ? "Required for course completion" : "Supplementary activity for this version"} · {linkedActivity.lti ? "connected interactive activity" : linkedActivity.interactive ? interactiveLabels[linkedActivity.interactive.kind] : linkedActivity.responseType === "file" ? "file upload" : linkedActivity.responseType === "image" ? "image/drawing" : linkedActivity.responseType === "link" ? "evidence link" : linkedActivity.responseEntryMode === "type" ? "type response" : linkedActivity.responseEntryMode === "paste" ? "paste response" : "type or paste response"}</small>}{material.outcomeIds?.length ? <small>{material.outcomeIds.length} outcome{material.outcomeIds.length === 1 ? "" : "s"} aligned</small> : null}</div><button onClick={() => openMaterial(material)}>{completed ? <CheckCircle2 /> : material.kind === "Watch" ? <CirclePlay /> : <FileText />} {completed ? "Review lesson" : linkedActivity ? "Open lesson & activity" : material.kind === "Download" ? "Open file" : material.kind === "Embed" ? "Launch resource" : material.kind === "Watch" ? "Watch" : "Start lesson"}</button></article>; })}{sectionMaterials.length === 0 && <div className="empty-section-message"><BookOpen /><b>No lesson has been placed in this section yet.</b><span>Use the arrows to continue to another section.</span></div>}</div>{sectionStandaloneActivities.length > 0 && <div className="section-required-activities"><header><div><p className="eyebrow">SECTION LEARNING ACTIVITIES</p><h4>Practise and submit your work</h4></div></header>{sectionStandaloneActivities.map((activity)=>{const state=activityStatuses[activity.id];const done=Boolean(state?.passed);return <article className={done?"activity-complete":""} key={activity.id}><span>{done?<CheckCircle2 />:<FileCheck2 />}</span><div><b>{activity.required || design.delivery?.requiredPracticalIds.includes(activity.id)?"Required":"Optional"} · {activity.kind==="colab"?"Colab":"Virtual practical"}</b><h4>{activity.title}</h4><p>Pass mark {activity.passMark}% · {activity.attemptsAllowed} attempt{activity.attemptsAllowed===1?"":"s"} · {activity.gradingMode?.startsWith("ai_")?"Automated rubric feedback":"Facilitator feedback"}</p>{state?.feedback&&<small>{state.feedback}</small>}</div><button onClick={() => openCourseActivity(activity)}>{done?"Review activity":"Open activity"}</button></article>})}</div>}<footer className="course-section-footer"><button onClick={() => goToSection(visibleSectionIndex - 1)} disabled={visibleSectionIndex === 0}><ArrowLeft /> Previous section</button><span className={sectionComplete ? "complete" : ""}>{sectionComplete ? <><CheckCircle2 /> Section complete</> : `${completedInSection}/${sectionRequiredMaterials.length} lessons · ${completedActivitiesInSection}/${sectionRequiredActivities.length} required activities complete`}</span>{structured && visibleSectionIndex === sections.length - 1 && requiredComplete && assessmentAvailable && !assessmentPassedPreviously ? <button onClick={() => openWorkspaceView("assessment")}>Go to final assessment <ChevronRight /></button> : <button onClick={() => goToSection(visibleSectionIndex + 1)} disabled={visibleSectionIndex === sections.length - 1 || sectionLocked(visibleSectionIndex + 1)}>Next section <ChevronRight /></button>}</footer></section></div>}
      {(!structured || courseView === "overview") && <>{requiredComplete && questions.length > 0 && !assessmentPassedPreviously && <section className="assessment-ready-banner"><FileCheck2 /><div><b>Your learning is complete — assessment is ready</b><p>All required lessons and learning activities are complete. Open the assessment when you are ready.</p></div><button className="dialog-primary" onClick={() => setStage("assessment")}>Open assessment <ChevronRight /></button></section>}
      {!structured && assessmentPassedPreviously && <section className="course-complete-banner"><CheckCircle2 /><div><b>Assessment passed — course completed</b><p>Your completed sections stay recorded. You may review the learning again, but the assessment cannot be retaken after a pass and only one certificate is issued for this course.</p></div></section>}
      {(course.activities ?? []).some((activity) => activity.kind !== "inline") && <section className="required-course-work optional-practical-tools"><header><div><p className="eyebrow">PRACTICAL ACTIVITIES</p><h3>Colab and virtual practicals</h3></div><span><FlaskConical /> Practical learning</span></header><p className="practical-tools-note">Pass the practicals marked as required and review their feedback to complete the course.</p><div className="published-materials">{(course.activities ?? []).filter((activity) => activity.kind !== "inline").map((activity, index) => <article className="published-programme-activity" key={activity.id}><span>{index + 1}</span><div><b>{activity.kind === "colab" ? "COLAB PRACTICAL" : "INTERACTIVE VIRTUAL PRACTICAL"} · {activity.required || design.delivery?.requiredPracticalIds.includes(activity.id) ? "Required for course completion" : "Supplementary for this version"}</b><h3>{activity.title}</h3><p>{activity.instructions}</p></div><button onClick={() => openCourseActivity(activity)}>{activity.kind === "colab" ? <Code2 /> : <FlaskConical />} Open practical</button></article>)}</div></section>}
      {!structured && <div className="certificate-gate-note"><Award /><div><b>UCC digital certificate</b><p>Issued with a scannable verification code after identity verification, completion of all required activities and a passing final assessment.</p></div></div>}
      {assessmentRequired(design.certificate.awardType)?<button className="dialog-primary" disabled={progressLoading || !questions.length || !requiredComplete || assessmentPassedPreviously} title={!requiredComplete ? "Complete every required lesson and learning activity first." : assessmentPassedPreviously ? "You have already passed this assessment." : undefined} onClick={() => setStage("assessment")}><FileCheck2 /> {!requiredComplete ? "Complete required learning to unlock assessment" : assessmentPassedPreviously ? "Assessment passed · review only" : questions.length ? `Begin ${questions.length}-question assessment` : "Assessment awaiting facilitator"}</button>:<div className="delivery-record"><h3>Participation award requirements</h3><p>Complete the required lessons and have your attendance recorded by the teaching team. Your verified identity is required before the award is issued.</p><a href="/?view=certificates">Open credential wallet</a></div>}</>}<VideoTranscriptDialog key={`${course.code}:${selectedMaterial?.id ?? selectedMaterial?.title ?? "none"}:${selectedMaterial ? inlineActivityForMaterial(selectedMaterial)?.id ?? "none" : "none"}`} inline={!preview && typeof window!=="undefined" && (window.location.pathname==="/learn"||window.location.pathname.startsWith("/learn/"))} material={selectedMaterial} courseCode={course.code} preview={preview} activity={selectedActivity ?? null} activityStatus={selectedActivity ? activityStatuses[selectedActivity.id] ?? null : null} uploadTask={uploadMaterial && linkedUpload ? { title: linkedUpload.title, onOpen: () => { if (continuation?.kind === "lesson" && orderedMaterials[continuation.materialIndex] === uploadMaterial) void continueLesson(); else openMaterial(uploadMaterial); } } : undefined} onActivityStatus={(activityId, status) => setActivityStatuses((current) => ({ ...current, [activityId]: status }))} onClose={() => structured ? goToSection(activeSectionIndex) : setSelectedMaterial(null)} onComplete={() => void continueLesson()} completeLabel={continueLabel} lessonCompleted={lessonCompleted} progressBusy={lessonProgressBusy} continueHint={continueHint} sectionNote={sections.find((section) => section.id === selectedMaterial?.sectionId)?.description ?? ""} />
    </div>);
  }
  return renderWorkspace(<div className="published-assessment">{corporatePanel}<fieldset disabled={!corporateReady}><div className="assessment-heading"><span>{questions.length} QUESTIONS</span><h3>Complete every assessment activity</h3><p>For a video question, view the clip or read its transcript before answering. Some questions require a typed response.</p></div>{questions.map((question, index) => { const isVideo = question.type === "Video question"; const unlocked = !isVideo || videoReady[question.id]; return <article className="learner-question" key={question.id}><span className="question-number">{index + 1}</span><div><small>{question.type} · {question.points} point{question.points === 1 ? "" : "s"}{question.whiteboardEnabled ? " · Whiteboard enabled" : ""}</small>{isVideo && <VideoQuestionGate question={question} onReady={() => setVideoReady((items) => ({ ...items, [question.id]: true }))} />}{unlocked ? <><h3>{question.prompt}</h3>{["Multiple choice", "True / false"].includes(question.type) || (isVideo && question.options.length) ? <div className="learner-options">{question.options.map((option) => <label key={option}><input type="radio" name={question.id} checked={answers[question.id] === option} onChange={() => setAnswers((items) => ({ ...items, [question.id]: option }))} />{option}</label>)}</div> : ["Matching", "Drag and drop", "Picture matching"].includes(question.type) ? <PairAnswer question={question} value={(answers[question.id] as Record<string,string>) ?? {}} onChange={(value) => setAnswers((items) => ({ ...items, [question.id]: value }))} /> : question.type === "Essay" && question.essayResponseFormat === "upload" ? <label className="assessment-essay-upload">Upload essay response <input type="file" accept=".pdf,.docx,.txt" onChange={event => { const file = event.target.files?.[0]; if (file && file.size > 5 * 1024 * 1024) { event.target.value = ""; toast.error("Essay documents must be 5 MB or smaller."); } setEssayFiles(current => { const next = { ...current }; if (file && file.size <= 5 * 1024 * 1024) next[question.id] = file; else delete next[question.id]; return next; }); }} /><small>PDF, DOCX or TXT, up to 5 MB per essay.</small></label> : question.whiteboardEnabled ? <MathWhiteboard value={String(answers[question.id] ?? "")} onChange={(value) => setAnswers((items) => ({ ...items, [question.id]: value }))} /> : <RestrictedResponseTextarea value={String(answers[question.id] ?? "")} onChange={(value) => setAnswers((items) => ({ ...items, [question.id]: value }))} mode={question.type === "Essay" ? "type" : (question.responseEntryMode ?? "either") as ResponseEntryMode} placeholder={question.type === "Fill in" ? "Enter the missing word or phrase" : "Enter your answer"} />}</> : <div className="question-locked"><Video /> Complete the required viewing to reveal this question.</div>}</div></article>; })}<button className="dialog-primary" disabled={submitting || !corporateReady || questions.some((question) => question.type === "Essay" && question.essayResponseFormat === "upload" ? !essayFiles[question.id] : answers[question.id] === undefined) || questions.some((question) => question.type === "Video question" && !videoReady[question.id])} onClick={submit}><Award /> {submitting ? "Checking assessment…" : "Submit all assessments"}</button></fieldset></div>);
}

function PortalLoading() {
  return <main className="access-shell"><section className="access-card loading-card"><UccBrandLockup subtitle="Professional and lifelong learning" /><p className="eyebrow">UCC MICROCREDENTIALS</p><h1>Opening your learning portal</h1><p>Checking your account and access permissions…</p><div className="loading-bar"><span /></div></section></main>;
}

function PublicLanding({ inviteToken, account }: { inviteToken: string; account?: AccountSession }) {
  type PublicCourse = { kind?:"course"|"programme"; route?:string; termCount?:number;credits?:number; id:number; code:string; title:string; discipline:string; description:string; design:CourseDesign; materials:CourseMaterial[]; activities:unknown[]; facilitatorName:string };
  const [catalogue, setCatalogue] = useState<PublicCourse[]>([]); const [query, setQuery] = useState(""); const [activeDiscipline, setActiveDiscipline] = useState("All");
  const [catalogueLoading,setCatalogueLoading]=useState(true),[catalogueHasMore,setCatalogueHasMore]=useState(false),[catalogueSummary,setCatalogueSummary]=useState<{counts:Record<string,number>;subjects:string[];providers:string[]}>();
  useEffect(() => { const controller=new AbortController();setCatalogueLoading(true);const timer=setTimeout(()=>{const p=new URLSearchParams({limit:"12"});if(activeDiscipline!=="All")p.set("subject",activeDiscipline);if(query.trim())p.set("q",query.trim());fetch("/api/courses/public?"+p,{signal:controller.signal}).then((response) => response.json()).then((result:{ courses?:PublicCourse[];hasMore:boolean;summary:{counts:Record<string,number>;subjects:string[];providers:string[]} }) => {setCatalogue(result.courses ?? []);setCatalogueHasMore(result.hasMore);setCatalogueSummary(result.summary);}).catch(() => {if(!controller.signal.aborted)setCatalogue([]);}).finally(()=>{if(!controller.signal.aborted)setCatalogueLoading(false);});},query?250:0);return()=>{clearTimeout(timer);controller.abort();}; }, [activeDiscipline,query]);
  if (inviteToken) return <PortalAccess inviteToken={inviteToken} />;
  const publicDisciplines = ["All", ...(catalogueSummary?.subjects || Array.from(new Set(catalogue.map((course) => course.discipline)))).slice(0, 7)];
  const filtered = catalogue;
  const featured = catalogue[0];
  const signedIn = Boolean(account?.authenticated && account.profile?.status === "active");
  const signedInRole = signedIn ? account?.profile?.role : undefined;
  const portalUrl = signedInRole ? `/?portal=${signedInRole}&view=overview` : "/student-registration";
  return <main className="public-micro-site">
    <div className="public-announcement"><span>Open professional learning for everyone - no UCC student status required</span><a href="/verify-credential">Verify a credential <ChevronRight /></a></div>
    <LearningDiscoveryHeader offerings={catalogue} authenticated={signedIn} role={signedInRole} summary={catalogueSummary} />
    <section className="public-hero">
      <div className="public-hero-copy"><p className="eyebrow">UNIVERSITY OF CAPE COAST · LEARNING FOR EVERY STAGE</p><h1>Grow your skills.<br /><span>Prove what you can do.</span></h1><p>Learn through focused online and blended courses created by UCC and trusted partners. Build practical capability and earn credentials employers can verify.</p><label className="public-hero-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="What do you want to learn?" /><a href="#courses">Search courses</a></label><div className="public-hero-actions"><a href="#courses">Explore courses <ChevronRight /></a><a href={portalUrl}>{signedIn ? "Return to my portal" : "Create a learner account"}</a></div><small><CheckCircle2 /> Open enrolment &nbsp; <CheckCircle2 /> Flexible study &nbsp; <CheckCircle2 /> Verifiable achievement</small></div>
      <aside className="public-hero-stage"><div className="hero-orbit one" /><div className="hero-orbit two" /><article><span>FEATURED LEARNING</span><div className="hero-course-icon"><Sparkles /></div><small>{featured?.discipline || "Professional development"}</small><b>{featured?.title || "Career-relevant microcredentials for a changing world"}</b><p>{featured ? `${featured.design?.expectedHours ?? 0} learning hours · ${featured.design?.deliveryPattern ?? "Flexible"}` : "Short, quality-assured learning with evidence you can share."}</p><a href={featured ? "#courses" : portalUrl}>{featured ? "View featured course" : "Start learning"} <ChevronRight /></a></article><div className="hero-credential-card"><ShieldCheck /><div><b>Verified credentials</b><span>Shareable, scannable and backed by a live register</span></div></div></aside>
    </section>
    <section className="public-trust-strip"><p>Learning designed for progress</p><div><span><b>University-led</b>Quality-assured programmes</span><span><b>Partner-ready</b>Joint, CPD and sponsored delivery</span><span><b>Evidence-backed</b>Assessment before achievement</span><span><b>Portable</b>Public credential verification</span></div></section>
    <section className="public-learning-routes"><p className="eyebrow">CHOOSE YOUR LEARNING ROUTE</p><h2>From a focused skill to a full qualification</h2><div>{[{id:"microcredential",title:"Microcredentials and short courses",text:"Focused, practical learning and stackable achievement."},{id:"cpd",title:"Continuing professional development",text:"Professional learning, approved CPD hours and workplace training."},{id:"certificate",title:"Full certificates and diplomas",text:"Credit-bearing curricula, semester results and programme awards."},{id:"degree",title:"Degree programmes",text:"Full approved curricula with academic progression and transcripts."}].map(item=><a key={item.id} href={discoveryLink({type:item.id})}><Award/><b>{item.title}</b><span>{item.text}</span><small>{catalogueSummary ? `${catalogueSummary.counts[item.id] || 0} public offerings` : "Loading offerings…"}</small></a>)}</div><a href="/explore">Show all public offerings</a><p>Only approved public offerings are listed. Organisation-specific training is available to eligible employees after sign-in. Admission requirements apply to full programmes.</p></section>
    <section id="subjects" className="public-subjects"><div><p className="eyebrow">EXPLORE BY SUBJECT</p><h2>Find learning that moves you forward</h2><p>Browse across professional fields, emerging technologies and community priorities.</p></div><div className="public-subject-chips">{publicDisciplines.map((discipline, index) => <button key={discipline} className={activeDiscipline === discipline ? "active" : ""} onClick={() => { setActiveDiscipline(discipline); document.getElementById("courses")?.scrollIntoView({ behavior: "smooth" }); }}>{index % 4 === 0 ? <BookOpen /> : index % 4 === 1 ? <Activity /> : index % 4 === 2 ? <Code2 /> : <Users />}<span>{discipline}</span><ChevronRight /></button>)}</div></section>
    <section className="public-promo"><article><Award /><div><b>Recognised achievement</b><span>Earn an award suited to the learning: microcredential, CPD, participation, attendance or approved professional certification.</span></div></article><article><FlaskConical /><div><b>Applied learning</b><span>Practise through authentic tasks, projects, virtual practicals and workplace evidence.</span></div></article><article><Clock3 /><div><b>Built for working lives</b><span>Choose asynchronous, live or blended experiences with clear effort and outcome information.</span></div></article></section>
    <section id="courses" className="public-catalogue"><div className="public-section-title"><div><p className="eyebrow">POPULAR AND NEW</p><h2>Courses and programmes from UCC and trusted partners</h2><p>Compare the skills, learning time and award before you enrol.</p></div><label><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses, subjects or skills" /></label></div><div className="public-course-grid">{filtered.map((course, index) => <article key={(course.kind||"course")+course.id}><div className={`public-course-visual tone-${index % 4}`}><span>{course.design?.certificate?.awardType?.replaceAll("_", " ") || "microcredential"}</span><Award /></div><div className="public-course-card-body"><header><span>{course.code}</span><em>{course.discipline}</em></header><h3>{course.title}</h3><p>{course.description}</p><div className="public-course-meta"><span><Clock3 /> {course.kind==="programme"?`${course.termCount} semesters · ${course.credits} credits`:`${course.design?.expectedHours ?? 0} hours`}</span><span><Gauge /> {course.design?.level ?? "Applied"}</span><span><BookOpen /> {course.design?.deliveryPattern ?? "Flexible"}</span></div><details><summary>View outcomes and course details <ChevronDown /></summary><div><b>What you will be able to do</b><ul>{(course.design?.outcomes ?? []).slice(0,4).map((item) => <li key={item.id}>{item.statement}</li>)}</ul></div></details><footer><small><b>University of Cape Coast</b>Facilitated by {course.facilitatorName}</small><a href={discoveryLink({offering:(course.kind||"course")+":"+course.code})}>{course.kind==="programme"?"View programme":"View course"} <ChevronRight /></a></footer></div></article>)}{catalogueLoading ? <div className="empty-state wide" role="status">Loading approved offerings…</div> : filtered.length === 0 && <div className="empty-state wide">No approved public offerings match this search yet.</div>}</div>{catalogueHasMore&&<a href={discoveryLink({subject:activeDiscipline==="All"?"":activeDiscipline,q:query})}>Browse all matching offerings <ChevronRight /></a>}</section>
    <section className="public-pathway"><div><p className="eyebrow">START SMALL. KEEP GROWING.</p><h2>Build a learning pathway around your goals.</h2><p>Complete a focused course now, add further credentials over time, and keep your achievements together in a private skills passport.</p></div><a href={portalUrl}>{signedIn ? "Return to my portal" : "Start your learning journey"} <ChevronRight /></a></section>
    <footer className="public-footer"><div className="public-brand"><Image unoptimized width={46} height={46} src="/ucc_crest_approved_2026.png" alt="University of Cape Coast crest" /><div><b className="ucc-growth-wordmark"><UccGrowthWordmark /></b><small>University of Cape Coast</small></div></div><span>Quality-assured professional and lifelong learning</span><nav><a href="#courses">Explore</a><a href="/verify-credential">Verify</a><a href="/privacy">Privacy</a><a href="/accessibility">Accessibility</a><a href="/support">Support</a><a href={signedIn ? portalUrl : "/student-signin"}>{signedIn ? "My portal" : "Log in"}</a></nav></footer>
  </main>;
}

function PortalAccess({ inviteToken }: { inviteToken: string }) {
  const signInUrl = (portal: PortalRole) => {
    if (portal === "learner") return "/student-signin";
    if (portal === "admin") return "/admin-signin";
    return inviteToken ? `/facilitator-signin?invite=${encodeURIComponent(inviteToken)}` : "/facilitator-signin";
  };
  return <main className="access-shell commercial-access"><section className="access-card access-selector"><div className="access-brand"><UccBrandLockup subtitle="University of Cape Coast" /></div><div className="access-product-heading"><div><p className="eyebrow">SECURE ROLE PORTALS</p><h1>{inviteToken ? "Complete your facilitator invitation." : "One platform. Three focused workspaces."}</h1><p>{inviteToken ? "Sign in with the exact professional email invited by the system administrator, then complete permanent biodata and identity verification." : "Learners develop and demonstrate skills. Facilitators design and assess. Administrators govern quality and trust."}</p></div>{!inviteToken && <a href="/verify-credential"><QrCode /> Verify a credential</a>}</div>{inviteToken ? <a className="portal-access-card facilitator invited" href={signInUrl("facilitator")} target="_top"><span className="portal-access-icon"><ShieldCheck /></span><span><b>Complete facilitator setup</b><small>Use the professional email address named in your invitation.</small></span><ChevronRight /></a> : <div className="commercial-role-grid"><article className="commercial-role-card student"><header><span><BookOpen /></span><em>FOR LEARNERS</em></header><h2>Learner Portal</h2><p>Discover courses, complete authentic assessments, build a private skills passport and share verified credentials.</p><ul><li><CheckCircle2 /> Stackable microcredentials</li><li><CheckCircle2 /> Virtual labs and Colab</li><li><CheckCircle2 /> Portable credential wallet</li></ul><div><a className="role-primary" href="/student-registration">Register as a learner <ChevronRight /></a><a className="role-secondary" href={signInUrl("learner")}>Learner sign in</a></div></article><article className="commercial-role-card facilitator"><header><span><ShieldCheck /></span><em>FOR EDUCATORS</em></header><h2>Facilitator Portal</h2><p>Author quality-assured programmes, facilitate cohorts and assess authentic evidence in one workspace.</p><ul><li><CheckCircle2 /> Course and activity studio</li><li><CheckCircle2 /> Marking and competency decisions</li><li><CheckCircle2 /> Cohort intelligence</li></ul><div><a className="role-primary" href={signInUrl("facilitator")}>Facilitator sign in <ChevronRight /></a><small>Administrator invitation required</small></div></article><article className="commercial-role-card admin"><header><span><Users /></span><em>FOR GOVERNANCE</em></header><h2>System Administration</h2><p>Control identities, academic approvals, credential status and institutional performance.</p><ul><li><CheckCircle2 /> User and access governance</li><li><CheckCircle2 /> Credential registry</li><li><CheckCircle2 /> Platform analytics</li></ul><div><a className="role-primary" href={signInUrl("admin")}>Administrator sign in <ChevronRight /></a><small>Restricted system role</small></div></article></div>}<footer className="access-trust"><ShieldCheck /><span>Role permissions are enforced after sign-in. Portal selection never grants access.</span></footer></section></main>;
}

function PortalRoleMismatch({ requestedRole, email }: { requestedRole: "facilitator" | "admin"; email: string }) {
  const title = requestedRole === "admin" ? "System administrator access required." : "Facilitator access required.";
  const guidance = requestedRole === "admin" ? "This email is not assigned to an active system-administrator account. Sign out and use the administrator email configured for this platform." : "This email is not assigned to an active facilitator account. Ask a system administrator to create your facilitator account and send the setup link.";
  return <main className="access-shell"><section className="access-card role-mismatch"><div className="pending-ring"><ShieldCheck /></div><p className="eyebrow">ROLE-PROTECTED PORTAL</p><h1>{title}</h1><p>{guidance}</p><div className="signed-email"><b>Signed-in email</b><span>{email || "Unavailable"}</span></div><a className="access-primary" href="/signout-with-chatgpt?return_to=%2F">Sign out and use another account</a><a className="access-secondary" href="/">Return to portal selection</a></section></main>;
}

function StudentRegistrationHandoff({ email }: { email: string }) {
  return <main className="access-shell"><section className="access-card registration-handoff"><div className="pending-ring student"><BookOpen /></div><p className="eyebrow">LEARNER REGISTRATION REQUIRED</p><h1>Finish setting up your Learner Portal.</h1><p>Your secure sign-in is ready for <b>{email}</b>. Continue in the dedicated registration portal to complete your profile, learning interests, accessibility preferences and identity verification.</p><div className="registration-handoff-features"><span><CheckCircle2 /> Personal learner number</span><span><CheckCircle2 /> Verified learning identity</span><span><CheckCircle2 /> Skills passport and credential wallet</span></div><a className="access-primary" href="/student-registration">Continue learner registration <ChevronRight /></a><a className="access-secondary" href="/signout-with-chatgpt?return_to=%2F">Sign out and use another account</a></section></main>;
}

function LiveSelfieCapture({ ready, uploading, onCaptured }: { ready: boolean; uploading: boolean; onCaptured: (file: File) => Promise<void> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [mode, setMode] = useState<"idle" | "camera" | "preview">("idle");
  const [preview, setPreview] = useState("");
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const stopStream = () => { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; };
  useEffect(() => () => stopStream(), []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const startCamera = async () => {
    setError(""); setCapturedFile(null); if (preview) URL.revokeObjectURL(preview); setPreview("");
    if (!navigator.mediaDevices?.getUserMedia) return setError("This browser cannot access a webcam. Use the image-file fallback below.");
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream; setMode("camera");
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => setError("The camera preview could not start.")); } });
    } catch { setMode("idle"); setError("Camera access was blocked. Allow webcam permission in the browser, then try again."); }
  };
  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return setError("Wait for the camera image to appear before capturing.");
    const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return setError("The photo could not be captured. Please try again.");
      const file = new File([blob], `ucc-live-selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
      setCapturedFile(file); setPreview(URL.createObjectURL(blob)); stopStream(); setMode("preview");
    }, "image/jpeg", 0.9);
  };
  const closeCamera = () => { stopStream(); setMode("idle"); setCapturedFile(null); if (preview) URL.revokeObjectURL(preview); setPreview(""); };
  const usePhoto = async () => { if (!capturedFile) return; await onCaptured(capturedFile); closeCamera(); };
  const uploadFileFallback = async (file: File | undefined) => { if (!file) return; setError(""); await onCaptured(file); };
  return <div className={`live-selfie-capture ${ready ? "evidence-ready" : ""}`}><Users /><b>{ready ? "Live selfie received" : "Take a live selfie"}</b><span>The webcam opens here—face forward in good lighting and do not use filters.</span>{mode === "idle" && <button type="button" className="camera-open" onClick={startCamera}><Video /> Open webcam</button>}{mode === "camera" && <div className="camera-stage"><video ref={videoRef} autoPlay muted playsInline aria-label="Live front-camera preview" /><div className="camera-actions"><button type="button" className="camera-cancel" onClick={closeCamera}>Cancel</button><button type="button" className="camera-capture" onClick={capture}><Video /> Capture photo</button></div></div>}{mode === "preview" && preview && <div className="camera-stage"><img src={preview} alt="Captured live selfie preview" /><div className="camera-actions"><button type="button" className="camera-cancel" onClick={startCamera}>Retake</button><button type="button" className="camera-capture" disabled={uploading} onClick={usePhoto}><CheckCircle2 /> {uploading ? "Securing photo…" : "Use this photo"}</button></div></div>}{error && <em className="camera-error">{error}</em>}<label className="selfie-fallback">Camera unavailable? Upload an image instead<input type="file" accept="image/jpeg,image/png" onChange={(event) => uploadFileFallback(event.target.files?.[0])} /></label></div>;
}

function IdentityRegistration({ role, initialName, email, inviteToken = "", onComplete }: { role: "learner" | "facilitator"; initialName: string; email: string; inviteToken?: string; onComplete: (profile: AccountProfile) => void }) {
  const [form, setForm] = useState({ fullName: initialName, dateOfBirth: "", gender: "", nationality: "Ghanaian", phone: "", address: "", idType: "Ghana Card", idNumber: "", consent: false });
  const [idDocumentKey, setIdDocumentKey] = useState("");
  const [selfieKey, setSelfieKey] = useState("");
  const [uploading, setUploading] = useState<"id" | "selfie" | null>(null);
  const [saving, setSaving] = useState(false);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  const uploadIdentityFile = async (file: File | undefined, kind: "id" | "selfie") => {
    if (!file) return;
    setUploading(kind);
    const body = new FormData(); body.append("file", file); body.append("kind", kind === "id" ? "national-id" : "selfie");
    try {
      const response = await fetch("/api/identity-uploads", { method: "POST", body });
      const result = await response.json() as { key?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "Identity evidence could not be uploaded.");
      if (kind === "id") setIdDocumentKey(result.key); else setSelfieKey(result.key);
      toast.success(kind === "id" ? "National ID uploaded" : "Live photo captured", { description: "The file is ready for restricted UCC verification." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Identity evidence could not be uploaded."); }
    finally { setUploading(null); }
  };
  const submit = async () => {
    const required = [form.fullName, form.dateOfBirth, form.gender, form.nationality, form.phone, form.address, form.idType, form.idNumber, idDocumentKey, selfieKey];
    if (required.some((value) => !value.trim()) || !form.consent) return toast.error("Complete every field, both identity uploads and consent.");
    if (role === "facilitator" && !inviteToken) return toast.error("Open the original facilitator setup link before continuing.");
    setSaving(true);
    const endpoint = role === "learner" ? "/api/auth/session" : "/api/auth/facilitator-onboarding";
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, token: inviteToken, idLast4: form.idNumber.slice(-4), idDocumentKey, selfieKey }) });
      const result = await response.json() as { profile?: AccountProfile; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error ?? "Identity registration could not be completed.");
      onComplete(result.profile);
      toast.success("Identity evidence submitted", { description: "UCC verification is required before portal access is activated." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Identity registration could not be completed."); }
    finally { setSaving(false); }
  };
  return <main className="access-shell identity-access"><section className="access-card identity-card"><div className="access-brand"><UccBrandLockup subtitle={role === "learner" ? "Learner identity registration" : "Facilitator identity registration"} /></div><p className="eyebrow">BIO DATA AND IDENTITY VERIFICATION</p><h1>Confirm who you are.</h1><p>Enter permanent biographical details, upload a valid national ID and take a current front-facing photo. Only authorised UCC reviewers can compare the evidence.</p><div className="identity-form"><section><h2>1 · Personal information</h2><div className="identity-grid"><label>Full legal name<input value={form.fullName} onChange={(event) => update("fullName", event.target.value)} /></label><label>Verified sign-in email<input value={email} readOnly /></label><label>Date of birth<input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} /></label><label>Gender<select value={form.gender} onChange={(event) => update("gender", event.target.value)}><option value="">Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label>Nationality<input value={form.nationality} onChange={(event) => update("nationality", event.target.value)} /></label><label>Phone number<input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+233…" /></label><label className="full-field">Residential address<textarea value={form.address} onChange={(event) => update("address", event.target.value)} /></label></div></section><section><h2>2 · National identification</h2><div className="identity-grid"><label>ID type<select value={form.idType} onChange={(event) => update("idType", event.target.value)}><option>Ghana Card</option><option>Passport</option><option>National ID</option></select></label><label>ID number<input value={form.idNumber} onChange={(event) => update("idNumber", event.target.value)} placeholder="Stored only as the final four digits" /></label></div><div className="evidence-grid"><label className={idDocumentKey ? "evidence-ready" : ""}><FileText /><b>{idDocumentKey ? "National ID received" : "Upload national ID"}</b><span>Clear front image or PDF · maximum 8 MB</span><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => uploadIdentityFile(event.target.files?.[0], "id")} />{uploading === "id" && <em>Uploading securely…</em>}</label><LiveSelfieCapture ready={Boolean(selfieKey)} uploading={uploading === "selfie"} onCaptured={(file) => uploadIdentityFile(file, "selfie")} /></div></section>{role === "facilitator" && <section className="signin-security"><ShieldCheck /><div><h2>Permanent sign-in security</h2><p>Your permanent profile is bound to <b>{email}</b>. Passwords are stored only as salted one-way hashes, and account recovery uses a short-lived code sent to this address.</p></div></section>}<label className="identity-consent"><input type="checkbox" checked={form.consent} onChange={(event) => update("consent", event.target.checked)} /><span>I consent to restricted processing of my ID and facial image for UCC identity verification. I understand that access remains pending until an authorised reviewer records a decision.</span></label><button className="access-primary" disabled={saving || Boolean(uploading)} onClick={submit}><ShieldCheck /> {saving ? "Submitting for verification…" : `Submit ${role} identity for review`}</button></div></section></main>;
}

function VerificationPending({ role, email }: { role: PortalRole; email: string }) {
  return <main className="access-shell"><section className="access-card verification-wait"><div className="pending-ring"><ShieldCheck /></div><p className="eyebrow">IDENTITY REVIEW PENDING</p><h1>Your {role} details were submitted.</h1><p>An authorised UCC administrator must compare the national-ID portrait with the live photo before access is activated for <b>{email}</b>.</p><div className="verification-steps"><span className="done">1</span><b>Bio data received</b><span className="done">2</span><b>ID and live photo secured</b><span>3</span><b>UCC reviewer decision pending</b></div><a className="access-primary" href="/signout-with-chatgpt?return_to=%2F">Sign out</a></section></main>;
}

function SuspendedAccess({ email, status }: { email: string; status: string }) {
  return <main className="access-shell"><section className="access-card"><ShieldCheck className="suspended-icon" /><p className="eyebrow">ACCOUNT RESTRICTED</p><h1>{status === "rejected" ? "Identity verification was not approved." : "This portal account is suspended."}</h1><p>Contact the UCC Microcredentials system administrator for assistance with <b>{email}</b>.</p><a className="access-primary" href="/signout-with-chatgpt?return_to=%2F">Sign out</a></section></main>;
}

function OpenCourseCatalog({ courses: catalogue, enrolledCodes, query, onEnrol, onOpen }: { courses: Course[]; enrolledCodes: string[]; query: string; onEnrol: (code: string) => void; onOpen: (course: Course) => void }) {
  const [selectedDiscipline, setSelectedDiscipline] = useState("All disciplines");
  const presentDisciplines = disciplines.filter((discipline) => catalogue.some((course) => (course.discipline ?? "Interdisciplinary") === discipline));
  const available = catalogue.filter((course) => {
    const matchesSearch = `${course.title} ${course.code} ${course.facilitatorName ?? ""} ${course.discipline ?? "Interdisciplinary"}`.toLowerCase().includes(query.toLowerCase());
    return matchesSearch && (selectedDiscipline === "All disciplines" || (course.discipline ?? "Interdisciplinary") === selectedDiscipline);
  });
  const openCount = available.filter(c => c.design?.enrolmentMode !== "programme").length;
  return <section className="page-panel open-catalog"><div className="page-title"><div><p className="eyebrow">MICROCREDENTIAL CATALOGUE</p><h2>Available courses and programmes</h2><p>Open courses support self-enrolment. Programme-only courses are registered through an admitted curriculum. Use My programmes for full qualifications.</p></div><span className="open-badge"><CheckCircle2 /> {openCount} self-enrol</span></div><div className="discipline-filter" aria-label="Filter programmes by discipline"><button className={selectedDiscipline === "All disciplines" ? "active" : ""} onClick={() => setSelectedDiscipline("All disciplines")}>All disciplines <span>{catalogue.length}</span></button>{presentDisciplines.map((discipline) => <button key={discipline} className={selectedDiscipline === discipline ? "active" : ""} onClick={() => setSelectedDiscipline(discipline)}>{discipline} <span>{catalogue.filter((course) => (course.discipline ?? "Interdisciplinary") === discipline).length}</span></button>)}</div><div className="catalog-grid">{available.map((course) => { const enrolled = enrolledCodes.includes(course.code); const design = course.design ?? defaultCourseDesign(); const actionLabel = course.finance?.enrollment.requiresOrganisation?"Awaiting organisation funding":course.finance?.enrollment.fundedByOrganisation?"Organisation funded · Enrol":design.enrolmentMode === "programme" ? "Open programme registration" : design.priceGhs > 0 ? `Pay GHS ${design.priceGhs.toLocaleString()} & enrol` : "Enrol free"; return <article key={course.code}><div className={`catalog-icon ${course.accent}`}><BookOpen /></div><div><span>{course.code}</span><h3>{course.title}</h3><p>{course.school}</p><small><b>{course.discipline ?? "Interdisciplinary"}</b> · {design.level} · {design.expectedHours} hours · {design.deliveryPattern} · {design.enrolmentMode === "programme" ? "Programme registration" : "Self-enrolment"}</small><p>Course fee: GHS {design.priceGhs.toFixed(2)} ({course.finance?.enrollment.payer||"individual"}) · Certificate fee: GHS {design.certificateFeeGhs.toFixed(2)} · Total: GHS {(design.priceGhs+design.certificateFeeGhs).toFixed(2)}</p><details><summary>Award requirements and refund terms</summary><p>{design.certificate.awardType.replaceAll("_"," ")} · Identity verification {design.delivery.identityRequired.replaceAll("_"," ")} · {assessmentRequired(design.certificate.awardType)?"Passed assessment and required learning":"Recorded participation and attendance"}</p><p>{design.delivery.refundPolicy}</p><p>Refund request window: {design.delivery.refundDays} days</p></details><button className="catalog-details" onClick={() => onOpen(course)}>View full course details</button></div>{!enrolled && design.enrolmentMode === "programme" ? <a className="catalog-details" href="/programmes">Open programme registration</a> : <button disabled={!enrolled&&course.finance?.enrollment.requiresOrganisation} className={enrolled ? "enrolled" : ""} onClick={() => enrolled ? onOpen(course) : onEnrol(course.code)}>{enrolled ? <><CheckCircle2 /> Enrolled — open course</> : <><CirclePlay /> {actionLabel}</>}</button>}</article>; })}{available.length === 0 && <div className="empty-state catalog-empty">No programmes match this discipline and search.</div>}</div></section>;
}

type FacilitatorRecord = { email: string; full_name: string; organisation?: string | null; status: string; identity_status: string; created_at: string };
type VerificationRecord = { email: string; full_name: string; role: string; date_of_birth: string; gender: string; nationality: string; phone: string; address?: string; id_type: string; id_last4: string; status: string; verifier_email?: string | null; created_at: string };
type ReviewerRecord = { email: string; full_name: string; role: string };
type CohortAnalyticsData = { role: PortalRole; totals: { courses: number; enrolled: number; completed: number; pendingEvidence: number }; courses: { code: string; title: string; discipline: string; status: string; enrolled: number; activeLearners: number; completed: number; averageScore: number | null; passRate: number | null; pendingEvidence: number }[] };

function CohortAnalytics({ role }: { role: "facilitator" | "admin" }) {
  const [data, setData] = useState<CohortAnalyticsData | null>(null); const [loading, setLoading] = useState(true); const [query, setQuery] = useState("");
  useEffect(() => { fetch("/api/analytics/cohorts").then((response) => response.json()).then((result: CohortAnalyticsData) => setData(result)).finally(() => setLoading(false)); }, []);
  const filtered = (data?.courses ?? []).filter((item) => `${item.code} ${item.title} ${item.discipline}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="commercial-analytics"><section className={`analytics-hero ${role}`}><div><p className="eyebrow">{role === "admin" ? "INSTITUTIONAL INTELLIGENCE" : "COHORT INTELLIGENCE"}</p><h2>{role === "admin" ? "Platform performance at a glance" : "Turn learner activity into timely support"}</h2><p>{role === "admin" ? "Monitor delivery scale, completions, assessment demand and course performance across the institution." : "See participation, completion, scores and evidence queues for only the courses you facilitate."}</p></div><Activity /></section>{loading && <section className="page-panel"><div className="empty-state">Loading governed analytics…</div></section>}{data && <><section className="analytics-metrics"><article><BookOpen /><div><strong>{data.totals.courses}</strong><span>Courses in scope</span></div></article><article><Users /><div><strong>{data.totals.enrolled}</strong><span>Total enrolments</span></div></article><article><Award /><div><strong>{data.totals.completed}</strong><span>Completions</span></div></article><article><ClipboardCheck /><div><strong>{data.totals.pendingEvidence}</strong><span>Evidence awaiting review</span></div></article></section><section className="page-panel analytics-table-panel"><div className="page-title"><div><p className="eyebrow">COURSE PERFORMANCE</p><h2>Completion and assessment signals</h2></div><label className="inline-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a course or discipline" /></label></div><div className="analytics-table"><div className="analytics-table-head"><span>Course</span><span>Learners</span><span>Completion</span><span>Average</span><span>Pass rate</span><span>Evidence</span></div>{filtered.map((course) => { const completion = course.enrolled ? Math.round((course.completed / course.enrolled) * 100) : 0; return <article key={course.code}><div><b>{course.title}</b><span>{course.code} · {course.discipline}</span><em>{course.status.replaceAll("_", " ")}</em></div><strong>{course.enrolled}</strong><div className="completion-cell"><b>{completion}%</b><Progress value={completion} /></div><strong>{course.averageScore === null ? "—" : `${course.averageScore}%`}</strong><strong>{course.passRate === null ? "—" : `${course.passRate}%`}</strong><span className={course.pendingEvidence ? "attention" : "clear"}>{course.pendingEvidence ? `${course.pendingEvidence} pending` : "Clear"}</span></article>})}{filtered.length === 0 && <div className="empty-state">No courses match this search.</div>}</div></section></>}</div>;
}

type CredentialRegistryRecord = CertificateRecord & { user_email: string };

function CredentialRegistry() {
  const [items, setItems] = useState<CredentialRegistryRecord[]>([]); const [loading, setLoading] = useState(true); const [query, setQuery] = useState(""); const [reasons, setReasons] = useState<Record<string, string>>({}); const [saving, setSaving] = useState("");
  const load = async () => { setLoading(true); try { const response = await fetch("/api/certificates?scope=registry"); const result = await response.json() as { credentials?: CredentialRegistryRecord[]; error?: string }; if (!response.ok) throw new Error(result.error ?? "Credential registry could not be loaded."); setItems(result.credentials ?? []); } catch (error) { toast.error(error instanceof Error ? error.message : "Credential registry could not be loaded."); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const govern = async (code: string, action: "revoke" | "restore") => { setSaving(code); try { const response = await fetch("/api/certificates", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, action, reason: reasons[code] ?? "" }) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "The credential status could not be changed."); toast.success(action === "revoke" ? "Credential revoked" : "Credential restored"); await load(); } catch (error) { toast.error(error instanceof Error ? error.message : "The credential status could not be changed."); } finally { setSaving(""); } };
  const filtered = items.filter((item) => `${item.certificate_code} ${item.learner_name} ${item.user_email} ${item.course_title}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="credential-registry"><section className="registry-hero"><div><p className="eyebrow">DIGITAL CREDENTIAL GOVERNANCE</p><h2>Credential registry</h2><p>Search every issued credential, verify its public record, and record a controlled revocation or restoration decision.</p></div><div><Award /><strong>{items.filter((item) => (item.status ?? "active") === "active").length}</strong><span>active credentials</span></div></section><section className="page-panel"><div className="page-title"><div><p className="eyebrow">ISSUANCE REGISTER</p><h2>Governed achievement records</h2></div><label className="inline-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Code, student, email or award" /></label></div>{loading && <div className="empty-state">Loading credential register…</div>}<div className="registry-list">{filtered.map((credential) => { const active = (credential.status ?? "active") === "active"; return <article key={credential.certificate_code} className={active ? "" : "revoked"}><header><span><Award /></span><div><small>{credential.course_code} · {credential.credential_type ?? "microcredential"}</small><h3>{credential.course_title}</h3><p>{credential.learner_name} · {credential.user_email}</p></div><em className={active ? "active" : "revoked"}>{active ? "active" : "revoked"}</em></header><div className="registry-meta"><span><b>Credential code</b>{credential.certificate_code}</span><span><b>Issued</b>{new Date(credential.issued_at).toLocaleDateString()}</span><span><b>Public record</b><a href={`/verify-credential?code=${encodeURIComponent(credential.certificate_code)}`} target="_blank">Open verifier</a></span></div>{active ? <div className="registry-action"><label>Governance reason<input value={reasons[credential.certificate_code] ?? ""} onChange={(event) => setReasons((current) => ({ ...current, [credential.certificate_code]: event.target.value }))} placeholder="Required before revocation" /></label><button disabled={saving === credential.certificate_code} onClick={() => govern(credential.certificate_code, "revoke")}>Revoke credential</button></div> : <div className="registry-action restore"><div><b>Revocation reason</b><span>{credential.revocation_reason || "No reason recorded"}</span></div><button disabled={saving === credential.certificate_code} onClick={() => govern(credential.certificate_code, "restore")}><CheckCircle2 /> Restore credential</button></div>}</article>})}{!loading && filtered.length === 0 && <div className="empty-state">No credential records match this search.</div>}</div></section></div>;
}

type RevisionReviewRecord = CourseReviewRecord & { id: number; courseId: number; revisionNumber: number; status: string; reviewComment?: string | null; approvalAuthority?: string | null; approvalMeetingDate?: string | null; approvalReference?: string | null; currentCertificatePreapproved?: boolean };

function RevisionApprovalPanel() {
  type AmendmentRecord = { authority: string; meetingDate: string; reference: string; certificatePreapproved: boolean };
  const [items, setItems] = useState<RevisionReviewRecord[]>([]); const [comments, setComments] = useState<Record<number, string>>({}); const [records, setRecords] = useState<Record<number, AmendmentRecord>>({}); const [saving, setSaving] = useState<number | null>(null);
  const load = useCallback(async () => { const response = await fetch("/api/courses/revisions"); const result = await response.json() as { revisions?: RevisionReviewRecord[]; error?: string }; if (!response.ok) return toast.error(result.error ?? "Course revisions could not be loaded."); const pending=(result.revisions ?? []).filter((item) => item.status === "pending_review"); setItems(pending); setRecords(Object.fromEntries(pending.map((item)=>[item.id,{authority:item.approvalAuthority??"",meetingDate:item.approvalMeetingDate??"",reference:item.approvalReference??"",certificatePreapproved:Boolean(item.currentCertificatePreapproved)}]))); }, []);
  useEffect(() => { void load(); }, [load]);
  const updateRecord=(id:number,patch:Partial<AmendmentRecord>)=>setRecords((current)=>({...current,[id]:{...(current[id]??{authority:"",meetingDate:"",reference:"",certificatePreapproved:false}),...patch}}));
  const decide = async (revision: RevisionReviewRecord, status: "applied" | "rejected") => { const comment = comments[revision.id]?.trim() ?? ""; const record=records[revision.id]??{authority:"",meetingDate:"",reference:"",certificatePreapproved:false}; if (status === "rejected" && !comment) return toast.error("Add comments explaining the required revision."); if(status==="applied"&&(!record.authority.trim()||!record.meetingDate||!record.reference.trim())) return toast.error("Record the committee/authority, decision date and amendment minute/reference before applying the approved change."); setSaving(revision.id); try { const response = await fetch("/api/courses/revisions", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ revisionId: revision.id, status, comment, approvalAuthority: record.authority, approvalMeetingDate: record.meetingDate, approvalReference: record.reference, certificatePreapproved: record.certificatePreapproved }) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "The amendment record could not be saved."); toast.success(status === "applied" ? "Approved amendment recorded and applied" : "Revision returned to facilitator", { description: status === "applied" ? "Learners now see the committee-approved version." : undefined }); await load(); } catch (error) { toast.error(error instanceof Error ? error.message : "The amendment record could not be saved."); } finally { setSaving(null); } };
  return <section className="page-panel revision-approval-panel"><div className="page-title"><div><p className="eyebrow">CONTROLLED CHANGE</p><h2>Submitted revisions to published courses</h2><p>The live learner version stays unchanged until the approved committee amendment is recorded and applied.</p></div><span className="access-badge"><Pencil /> {items.length} awaiting record</span></div><div className="revision-review-list">{items.map((revision) => { const quality = evaluateCourseQuality({ title: revision.title, description: revision.description, design: revision.design ?? defaultCourseDesign(), materials: revision.materials ?? [], activities: revision.activities, assessmentConfig: revision.assessmentConfig, questionCount: revision.assessmentConfig?.questions?.length ?? 0 }); const record=records[revision.id]??{authority:"",meetingDate:"",reference:"",certificatePreapproved:false}; return <article key={revision.id}><header><div><span>{revision.code} · revision {revision.revisionNumber}</span><h3>{revision.title}</h3><p>{revision.facilitatorName} · {quality.score}% readiness</p></div><span className={quality.ready ? "ready" : "blocked"}>{quality.ready ? <CheckCircle2 /> : <AlertTriangle />}{quality.ready ? "Ready" : "Blocked"}</span></header><details className="revision-submission-review"><summary>Review revised lessons and assessment</summary><CourseSubmissionDetails course={revision} /></details><div className="revision-checks">{quality.checks.map((check) => <span className={check.passed ? "complete" : "pending"} key={check.id}>{check.passed ? <CheckCircle2 /> : <Clock3 />}{check.label}</span>)}</div><div className="governance-record-grid"><label>Approving committee / authority<input value={record.authority} onChange={(e)=>updateRecord(revision.id,{authority:e.target.value})} /></label><label>Decision date<input type="date" value={record.meetingDate} onChange={(e)=>updateRecord(revision.id,{meetingDate:e.target.value})} /></label><label>Minute / amendment reference<input value={record.reference} onChange={(e)=>updateRecord(revision.id,{reference:e.target.value})} /></label></div>{revision.certificateEnabled && !revision.currentCertificatePreapproved && <label className="certificate-preapproval"><input type="checkbox" checked={record.certificatePreapproved} onChange={(e)=>updateRecord(revision.id,{certificatePreapproved:e.target.checked})} /><span><b>Certificate issuance is included in this approved amendment</b><small>This confirmation is needed only because certification was not previously pre-authorised for the live programme.</small></span></label>}{revision.certificateEnabled && revision.currentCertificatePreapproved && <div className="approval-record-summary"><CheckCircle2 /><div><b>Existing programme-level certificate pre-authorisation remains in force</b><span>Certificate generation will remain automatic after the approved amendment is applied.</span></div></div>}<label>Record note<textarea value={comments[revision.id] ?? ""} onChange={(event) => setComments((current) => ({ ...current, [revision.id]: event.target.value }))} placeholder="Optional for an approved amendment; required if returning it." /></label><footer><button className="reject" disabled={saving === revision.id} onClick={() => void decide(revision, "rejected")}>Return revision</button><button className="approve" disabled={!quality.ready || saving === revision.id} onClick={() => void decide(revision, "applied")}><CheckCircle2 /> Record approval & publish revision</button></footer></article>; })}{items.length === 0 && <div className="empty-state">No published-programme amendments are awaiting a governance record.</div>}</div></section>;
}

type MarkingSubmission = { releaseAt?:string; id: number; learnerName?: string; learnerEmail: string; courseCode: string; courseTitle?: string; attemptNumber: number; status: string; autoScore?: number | null; finalScore?: number | null; answers?: Record<string, unknown>; questions?: AssessmentQuestion[]; passMark?: number; markerFeedback?: string };

function AssessmentMarkingPanel() {
  const [items, setItems] = useState<MarkingSubmission[]>([]); const [scores, setScores] = useState<Record<number, string>>({}); const [feedback, setFeedback] = useState<Record<number, string>>({}); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState<number | null>(null);
  const load = useCallback(async () => { setLoading(true); try { const response = await fetch("/api/assessments"); const result = await response.json() as { submissions?: MarkingSubmission[]; error?: string }; if (!response.ok) throw new Error(result.error ?? "The marking queue could not be loaded."); setItems(result.submissions ?? []); } catch (error) { toast.error(error instanceof Error ? error.message : "The marking queue could not be loaded."); } finally { setLoading(false); } }, []);
  useEffect(() => { void load(); }, [load]);
  const decide = async (item: MarkingSubmission, decision: "marked" | "resubmit") => { setSaving(item.id); try { const response = await fetch("/api/assessments", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: item.id, decision, finalScore: Number(scores[item.id]), feedback: feedback[item.id] ?? "" }) }); const result = await response.json() as { error?: string; releaseAt?: string }; if (!response.ok) throw new Error(result.error ?? "The marking decision could not be saved."); toast.success(result.releaseAt ? "Result saved for scheduled release" : decision === "marked" ? "Final result published" : "Resubmission requested"); await load(); } catch (error) { toast.error(error instanceof Error ? error.message : "The marking decision could not be saved."); } finally { setSaving(null); } };
  const awaiting = items.filter((item) => item.status === "awaiting_marking" || item.status === "submitted");
  return <section className="page-panel marking-centre"><div className="page-title"><div><p className="eyebrow">ASSESSMENT GOVERNANCE</p><h2>Human marking centre</h2><p>Review learner evidence, apply the published rubric, give feedback and record a final score or resubmission decision.</p></div><span className="access-badge"><ClipboardCheck /> {awaiting.length} awaiting marking</span></div>{loading && <div className="empty-state">Loading assessment evidence…</div>}<div className="marking-list">{awaiting.map((item) => <article key={item.id}><header><div><span>{item.courseCode} · attempt {item.attemptNumber}</span><h3>{item.courseTitle}</h3><p>{item.learnerName || item.learnerEmail} · automatic component {item.autoScore ?? 0}% · pass mark {item.passMark ?? 70}%</p></div><span className="pending"><Clock3 /> Awaiting marking</span></header><details><summary>Review questions and learner answers</summary><div className="marking-evidence">{(item.questions ?? []).map((question, index) => <section key={question.id}><b>{index + 1}. {question.prompt}</b><p>{(item.answers?.[question.id] as {kind?:string;name?:string})?.kind === "assessment_file" ? <a href={`/api/assessments/evidence?submissionId=${item.id}&questionId=${encodeURIComponent(question.id)}`}>Download {String((item.answers?.[question.id] as {name?:string})?.name || "submitted essay")}</a> : String(item.answers?.[question.id] ?? "No response")}</p>{question.scheme && <small><strong>Rubric:</strong> {question.scheme}</small>}</section>)}</div></details><div className="marking-decision"><label>Final score (%)<input type="number" min="0" max="100" value={scores[item.id] ?? ""} onChange={(event) => setScores((current) => ({ ...current, [item.id]: event.target.value }))} /></label><label>Constructive learner feedback<textarea value={feedback[item.id] ?? ""} onChange={(event) => setFeedback((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Explain the evidence, strengths and specific next step." /></label></div><footer><button className="reject" disabled={saving === item.id} onClick={() => void decide(item, "resubmit")}>Request resubmission</button><button className="approve" disabled={saving === item.id || scores[item.id] === undefined || !(feedback[item.id] ?? "").trim()} onClick={() => void decide(item, "marked")}><CheckCircle2 /> Save final mark</button></footer></article>)}{!loading && items.some(item => item.status === "awaiting_release") && <div className="empty-state">{items.filter(item => item.status === "awaiting_release").length} marked submissions waiting for scheduled release.</div>}{!loading && awaiting.length === 0 && <div className="empty-state">The human-marking queue is clear.</div>}</div></section>;
}

type SignatureRecord = { key: string; role: "facilitator" | "provost"; ownerEmail?: string | null; signatoryName: string; signatoryTitle: string; fileName: string; imageUrl: string; updatedAt: string };

function CertificateSignatureManager({ role, email }: { role: PortalRole; email: string }) {
  const [items, setItems] = useState<SignatureRecord[]>([]); const [signatureRole, setSignatureRole] = useState<"facilitator" | "provost">("facilitator"); const [ownerEmail, setOwnerEmail] = useState(email); const [name, setName] = useState(""); const [title, setTitle] = useState("Course Facilitator"); const [file, setFile] = useState<File | null>(null); const [saving, setSaving] = useState(false);
  const load = useCallback(async () => { const response = await fetch("/api/certificate-signatures"); const result = await response.json() as { signatures?: SignatureRecord[] }; setItems(result.signatures ?? []); }, []);
  useEffect(() => { void load(); }, [load]);
  const changeRole = (next: "facilitator" | "provost") => { setSignatureRole(next); setTitle(next === "provost" ? "Provost, College of Distance Education" : "Course Facilitator"); };
  const upload = async () => { if (!file || !name.trim() || !title.trim()) return toast.error("Enter the signatory details and choose a signature image."); setSaving(true); try { const body = new FormData(); body.append("role", signatureRole); body.append("ownerEmail", signatureRole === "facilitator" ? ownerEmail : ""); body.append("signatoryName", name); body.append("signatoryTitle", title); body.append("file", file); const response = await fetch("/api/certificate-signatures", { method: "POST", body }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "The signature could not be saved."); toast.success("Certificate signature saved", { description: "New certificates will snapshot this approved signature." }); setFile(null); await load(); } catch (error) { toast.error(error instanceof Error ? error.message : "The signature could not be saved."); } finally { setSaving(false); } };
  return <section className="page-panel signature-manager"><div className="page-title"><div><p className="eyebrow">CERTIFICATE AUTHORISATION</p><h2>Digital signature register</h2><p>Transparent PNG, JPEG or WebP signatures are stored privately and copied to a certificate only when it is issued.</p></div><span className="access-badge"><ShieldCheck /> Controlled access</span></div><div className="signature-layout"><form onSubmit={(event) => { event.preventDefault(); void upload(); }}><label>Signatory role<select value={signatureRole} onChange={(event) => changeRole(event.target.value as "facilitator" | "provost")}><option value="facilitator">Course facilitator</option>{role === "admin" && <option value="provost">Provost</option>}</select></label>{role === "admin" && signatureRole === "facilitator" && <label>Facilitator email<input type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} /></label>}<label>Printed name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Full official name" /></label><label>Official title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="signature-upload"><Upload /><span><b>{file?.name ?? "Choose signature image"}</b><small>PNG, JPEG or WebP · maximum 2 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label><button className="dialog-primary" disabled={saving}>{saving ? "Saving…" : "Save approved signature"}</button></form><div className="signature-register">{items.map((item) => <article key={item.key}><img src={item.imageUrl} alt={`${item.signatoryName} digital signature`} /><div><span>{item.role}</span><b>{item.signatoryName}</b><small>{item.signatoryTitle}</small><em>Updated {new Date(item.updatedAt).toLocaleDateString()}</em></div></article>)}{items.length === 0 && <div className="empty-state">No authorised signature has been uploaded.</div>}</div></div></section>;
}

function PlatformModeControl() {
  const [mode, setMode] = useState<PlatformMode>("demonstration");
  const [selectedMode, setSelectedMode] = useState<PlatformMode>("demonstration");
  const [emergencyOverride, setEmergencyOverride] = useState(false);
  const [demonstrationLock, setDemonstrationLock] = useState(false);
  const [fullFunctionality, setFullFunctionality] = useState(false);
  const [credentialIssuance, setCredentialIssuance] = useState(false);
  const [checkoutAvailable, setCheckoutAvailable] = useState(false);
  const [readiness, setReadiness] = useState<PilotReadinessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const labels: Record<string, string> = {
    officialDomain: "Approved HTTPS deployment address",
    transactionalEmail: "Authentication email delivery",
    staffMfa: "Staff multi-factor authentication",
    automaticBackup: "Recent automatic backup",
    monitoringConfigured: "Monitoring endpoint configured",
    activeAdministrator: "Active administrator",
    recoveryDrill: "Recent offsite restore test recorded",
    approvedPilotCourse: "Named, approved pilot offerings",
    provostSignature: "Provost signature",
    facilitatorSignature: "Facilitator signature",
    supportContact: "Monitored support email",
    paymentModeSafe: "Safe payment configuration",
  };
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [modeResponse, readinessResponse] = await Promise.all([fetch("/api/platform-mode", { cache: "no-store" }), fetch("/api/admin/pilot-readiness", { cache: "no-store" })]);
      const modeResult = await modeResponse.json() as { mode?: PlatformMode; selectedMode?: PlatformMode; emergencyOverride?: boolean; demonstrationLock?: boolean; fullFunctionalityEnabled?: boolean; officialCredentialsEnabled?:boolean; checkoutAllowed?:boolean; error?: string };
      const readinessResult = await readinessResponse.json() as PilotReadinessResponse & { error?: string };
      if (!modeResponse.ok) throw new Error(modeResult.error ?? "Could not read the platform mode.");
      if (!readinessResponse.ok) throw new Error(readinessResult.error ?? "Could not evaluate pilot readiness.");
      setMode(modeResult.mode ?? "demonstration");
      setSelectedMode(modeResult.selectedMode ?? modeResult.mode ?? "demonstration");
      setEmergencyOverride(Boolean(modeResult.emergencyOverride));
      setDemonstrationLock(Boolean(modeResult.demonstrationLock));
      setFullFunctionality(Boolean(modeResult.fullFunctionalityEnabled));
      setCredentialIssuance(Boolean(modeResult.officialCredentialsEnabled));
      setCheckoutAvailable(Boolean(modeResult.checkoutAllowed));
      setReadiness(readinessResult);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not evaluate platform readiness."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const changeMode = async (nextMode: PlatformMode) => {
    const message = nextMode === "official_pilot"
      ? "Activate Official Pilot mode? Existing sessions will close and all users must sign in again with the required security code."
      : "Return to the acceptance profile? New payments and official awards require separate explicit authorisation in that environment.";
    if (!window.confirm(message)) return;
    setSaving(true);
    try {
      const response = await fetch("/api/platform-mode", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: nextMode }) });
      const result = await response.json() as { error?: string; mode?: PlatformMode; selectedMode?: PlatformMode; reauthenticationRequired?: boolean; readiness?: PilotReadinessResponse };
      if (!response.ok) { if (result.readiness) setReadiness(result.readiness); throw new Error(result.error ?? "The platform mode could not be changed."); }
      setMode(result.mode ?? nextMode);
      setSelectedMode(result.selectedMode ?? nextMode);
      toast.success(nextMode === "official_pilot" ? "Official Pilot mode activated" : "Demonstration mode activated");
      if (result.reauthenticationRequired) window.location.assign("/admin-signin?mode=official-pilot"); else window.location.reload();
    } catch (error) { toast.error(error instanceof Error ? error.message : "The platform mode could not be changed."); }
    finally { setSaving(false); }
  };
  const ready = readiness?.status === "pilot_ready";
  const forcedDemonstration = emergencyOverride || demonstrationLock;
  return <section className={`page-panel mode-control ${mode === "official_pilot" ? "pilot" : "demo"}`}><div className="page-title"><div><p className="eyebrow">CONTROLLED RELEASE MODE</p><h2>Acceptance and Official Pilot</h2><p>The Render acceptance environment can exercise the complete workflow before migration to the approved UCC address.</p></div><span className="access-badge"><ShieldCheck /> Administrator controlled</span></div>{forcedDemonstration && <div className="mode-emergency"><AlertTriangle /><div><b>{emergencyOverride ? "Emergency restriction is active" : "Render environment label is locked"}</b><span>{emergencyOverride ? "Live authentication-code and credential operations are paused until the failed dependency is restored and the emergency override is removed." : fullFunctionality ? "The deployment remains labelled as an acceptance environment. Check the payment and certificate status below." : "Full functionality is not enabled for this deployment."}</span></div></div>}<div className="mode-control-body"><div className="mode-current"><span>{fullFunctionality ? <ShieldCheck /> : <AlertTriangle />}</span><div><h3>{mode === "official_pilot" ? "Official Pilot mode is active" : fullFunctionality ? "Full acceptance functionality is active" : "Emergency restricted operation is active"}</h3><p>{fullFunctionality ? `Sign-in and learning are active. Official certificate issuance is ${credentialIssuance ? "enabled" : "paused"}. New checkout is ${checkoutAvailable ? "enabled" : "paused"}.` : "Authentication codes and new credential issuance are temporarily paused."}</p></div></div><div className="mode-actions">{forcedDemonstration && selectedMode === "official_pilot" ? <button className="secondary" disabled={saving} onClick={() => void changeMode("demonstration")}><AlertTriangle /> {saving ? "Saving…" : "Save acceptance rollback"}</button> : mode === "demonstration" ? <button disabled={loading || saving || !ready || forcedDemonstration} onClick={() => void changeMode("official_pilot")}><ShieldCheck /> {saving ? "Activating…" : "Activate Official Pilot"}</button> : <button className="secondary" disabled={saving} onClick={() => void changeMode("demonstration")}><AlertTriangle /> {saving ? "Switching…" : "Return to acceptance"}</button>}<button className="secondary" disabled={loading || saving} onClick={() => void load()}><RotateCcw /> Refresh readiness</button><small>{emergencyOverride ? "Emergency restricted operation is controlled by the deployment settings." : demonstrationLock ? "The acceptance label is locked by the deployment settings; enabled capabilities remain active." : ready ? "All required pilot checks have passed." : "Official Pilot activation remains blocked while one or more checks are incomplete; acceptance functionality is unaffected."}</small></div></div><div className="pilot-readiness-grid">{Object.entries(readiness?.checks ?? labels).map(([key, value]) => { const passed = typeof value === "boolean" ? value : false; return <span key={key} className={passed ? "ready" : "pending"}>{passed ? <CheckCircle2 /> : <AlertTriangle />}{labels[key] ?? key}</span>; })}</div><PilotScopeSettings onSaved={() => void load()} /><details><summary>Set up support and monitoring</summary><p>Assign a monitored pilot helpdesk mailbox and enter it as SUPPORT_EMAIL in the deployment settings. Confirm a test support request reaches the helpdesk.</p><p>Set MONITORING_WEBHOOK_URL to your approved alert receiver and check a test alert. Configure an external check of /api/health/live to alert staff if the service goes offline.</p><p>For general institutional enquiries, visit the <a href="https://code.ucc.edu.gh/contact" target="_blank" rel="noreferrer">UCC College of Distance Education contact page</a>.</p></details><details><summary>Record an offsite recovery test</summary><p>Record this only after an encrypted offsite backup has been restored and checked. This is an administrator attestation, not an automatic verification.</p><form onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);try{const response=await fetch("/api/admin/recovery-readiness",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({date:form.get("date"),reference:form.get("reference"),confirmed:form.get("confirmed")==="on"})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Could not record the test.");toast.success("Recovery test recorded");await load();}catch(error){toast.error(error instanceof Error?error.message:"Could not record the test.");}}}><label>Restore test date<input name="date" type="date" required/></label><label>Internal test or change reference<input name="reference" minLength={8} maxLength={300} required/></label><label><input name="confirmed" type="checkbox" required/> An encrypted offsite backup was restored and checked</label><button type="submit">Record recovery test</button></form></details></section>;
}

function AdminPortal({ onOpenRegister }: { onOpenRegister: () => void }) {
  const [facilitators, setFacilitators] = useState<FacilitatorRecord[]>([]);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);
  const [reviewers, setReviewers] = useState<ReviewerRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [invite, setInvite] = useState<{ url: string; email: string; expiresAt: string } | null>(null);
  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/facilitators");
      const result = await response.json() as { facilitators?: FacilitatorRecord[]; verifications?: VerificationRecord[]; reviewers?: ReviewerRecord[]; counts?: Record<string, number>; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load administrator records.");
      setFacilitators(result.facilitators ?? []); setVerifications(result.verifications ?? []); setReviewers(result.reviewers ?? []); setCounts(result.counts ?? {});
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load administrator records."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const createFacilitator = async () => {
    if (!fullName.trim() || !email.trim() || !institution.trim()) return toast.error("Enter the facilitator’s full name, professional email and institution.");
    setSaving(true);
    try {
      const response = await fetch("/api/admin/facilitators", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fullName, email, institution }) });
      const result = await response.json() as { error?: string; inviteUrl?: string; expiresAt?: string; emailSent?: boolean };
      if (!response.ok) throw new Error(result.error ?? "The facilitator account could not be created.");
      if (result.inviteUrl && result.expiresAt) setInvite({ url: new URL(result.inviteUrl, window.location.origin).toString(), email, expiresAt: result.expiresAt });
      setFullName(""); setEmail(""); setInstitution(""); await load();
      toast.success(result.emailSent ? "Facilitator invitation emailed" : "Facilitator setup link created", { description: result.emailSent ? "The one-time link was sent to the approved professional email." : "Email delivery was unavailable. Copy and send the one-time link securely." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The facilitator account could not be created."); }
    finally { setSaving(false); }
  };
  const copyInvite = async () => { if (!invite) return; await navigator.clipboard.writeText(invite.url); toast.success("Setup link copied"); };
  const assign = async (learnerEmail: string, verifierEmail: string) => {
    if (!verifierEmail) return;
    const response = await fetch("/api/admin/identity-assignments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ learnerEmail, verifierEmail }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) return toast.error(result.error ?? "The reviewer could not be assigned.");
    toast.success("Identity case assigned"); await load();
  };
  return <div className="admin-portal-stack"><PlatformModeControl /><div className="admin-layout">
    <div className="admin-main-stack">
      <section className="page-panel">
        <div className="page-title"><div><p className="eyebrow">SYSTEM ADMINISTRATION</p><h2>User and access management</h2><p>Learners submit identity evidence. Facilitators from UCC or approved partner institutions begin with a one-time administrator invitation.</p></div><span className="access-badge"><ShieldCheck /> Admin protected</span></div>
        <div className="admin-stats"><article><Users /><div><b>{counts.learner ?? 0}</b><span>Learners</span></div></article><article><ShieldCheck /><div><b>{counts.facilitator ?? 0}</b><span>Facilitators</span></div></article><article><FileCheck2 /><div><b>{verifications.length}</b><span>Pending ID reviews</span></div></article></div>
        <div className="admin-table"><div className="admin-table-head"><span>Facilitator</span><span>Status</span><span>Created</span></div>{loading && <div className="empty-state">Loading facilitator accounts…</div>}{!loading && facilitators.map((facilitator) => <article key={facilitator.email}><div><b>{facilitator.full_name}</b><span>{facilitator.email}{facilitator.organisation ? ` · ${facilitator.organisation}` : ""}</span></div><em>{facilitator.status.replaceAll("_", " ")}</em><time>{new Date(facilitator.created_at).toLocaleDateString()}</time></article>)}{!loading && facilitators.length === 0 && <div className="empty-state">No facilitator accounts have been created yet.</div>}</div>
      </section>
      <section className="page-panel verification-panel"><div className="page-title"><div><p className="eyebrow">VERIFICATION ASSIGNMENTS</p><h2>Assign each identity case</h2><p>Only the assigned facilitator and system administrators can open the protected ID and live photo.</p></div></div><div className="verification-queue assignment-queue">{verifications.map((record) => <article key={record.email}><div className="verification-person"><span>{record.full_name.split(/\s+/).map((part) => part[0]).slice(0,2).join("")}</span><div><b>{record.full_name}</b><p>{record.role} · {record.email}</p><small>{record.id_type} ending {record.id_last4}</small></div></div><label className="reviewer-select">Assigned reviewer<select value={record.verifier_email ?? ""} onChange={(event) => assign(record.email, event.target.value)}><option value="">Select administrator or facilitator</option>{reviewers.map((reviewer) => <option key={reviewer.email} value={reviewer.email}>{reviewer.full_name} · {reviewer.role}</option>)}</select></label><button className="open-register" onClick={onOpenRegister}><FileCheck2 /> Open identity register</button></article>)}{!loading && verifications.length === 0 && <div className="empty-state">No identity submissions are awaiting assignment.</div>}</div></section>
    </div>
    <aside className="admin-create"><p className="eyebrow">INVITE FACILITATOR</p><h2>Create one-time setup link</h2><p>Approved staff from UCC or another institution may be invited. The account is tied to the exact professional email entered below.</p><label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Dr. Esi Mensah" /></label><label>Professional or work email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@university.edu" /></label><label>Institution or professional affiliation<input value={institution} onChange={(event) => setInstitution(event.target.value)} placeholder="University, professional body or organisation" /></label><div className="registration-rule"><ShieldCheck /><p><b>Secure sign-in</b>The invitation is emailed automatically when delivery is configured. Staff complete a second security-code check at every sign-in.</p></div><button className="dialog-primary" disabled={saving} onClick={createFacilitator}><Users /> {saving ? "Creating invitation…" : "Create setup invitation"}</button>{invite && <div className="invite-result"><CheckCircle2 /><div><b>Invitation ready for {invite.email}</b><span>Expires {new Date(invite.expiresAt).toLocaleString()}</span></div><button onClick={copyInvite}>Copy link</button><a href={`mailto:${encodeURIComponent(invite.email)}?subject=${encodeURIComponent("UCC Growth+ facilitator setup")}&body=${encodeURIComponent(`Complete your permanent facilitator profile using this one-time link:\n\n${invite.url}`)}`}>Email link</a></div>}</aside>
  </div></div>;
}

function CredentialPathwaysPanel() {
  const [pathways, setPathways] = useState<CredentialPathway[]>([]);
  useEffect(() => { fetch("/api/credential-pathways").then((response) => response.json()).then((result: { pathways?: CredentialPathway[] }) => setPathways(result.pathways ?? [])).catch(() => setPathways([])); }, []);
  if (!pathways.length) return null;
  return <section className="page-panel credential-pathways-panel"><div className="page-title"><div><p className="eyebrow">STACKABLE CREDENTIAL PATHWAYS</p><h2>Progress towards broader credentials</h2><p>Component relationships appear in your portal only. Individual microcredential certificates remain unchanged.</p></div></div><div className="credential-pathway-grid">{pathways.map((pathway) => <article key={pathway.code} className={pathway.complete ? "complete" : ""}><header><div><small>{pathway.code}</small><h3>{pathway.title}</h3></div><b>{pathway.completedCount}/{pathway.totalCount}</b></header><Progress value={pathway.progress} /><p>{pathway.complete ? "All required component credentials completed." : `${pathway.totalCount - pathway.completedCount} component credential${pathway.totalCount - pathway.completedCount === 1 ? "" : "s"} remaining.`}</p><div>{pathway.components.map((component: { code: string; title: string; completed: boolean }) => <span key={component.code} className={component.completed ? "complete" : ""}>{component.completed ? <CheckCircle2 /> : <BookOpen />}<b>{component.code}</b> {component.title}</span>)}</div></article>)}</div></section>;
}

function CourseRow({ course, onOpen }: { course: Course, onOpen: () => void }) { return <article className="course-row"><div className={`course-swatch ${course.accent}`}><BookOpen size={21} /></div><div className="course-copy"><span>{course.code}</span><h3>{course.title}</h3><small>{course.school}</small>{course.design?.broaderCredentialTitle && <em className="course-pathway-inline">Part of: {course.design.broaderCredentialTitle}</em>}</div><div className="course-progress"><div><span>{course.modules}</span><b>{course.progress}%</b></div><Progress value={course.progress} /><button onClick={onOpen}>{course.next} <ChevronRight size={15} /></button></div></article>; }
function CourseCard({ course, onOpen }: { course: Course, onOpen: () => void }) { return <article className="course-card"><div className={`course-card-top ${course.accent}`}><span>{course.code}</span><BookOpen /></div><div className="course-card-body"><small>{course.school}</small><h3>{course.title}</h3>{course.design?.broaderCredentialTitle && <p className="course-pathway-note"><Award /> Part of: <b>{course.design.broaderCredentialTitle}</b></p>}<div className="progress-meta"><span>{course.modules}</span><b>{course.progress}%</b></div><Progress value={course.progress} /><button onClick={onOpen}>{course.next}<ChevronRight size={16} /></button></div></article>; }
function SessionRow({ session }: { session: typeof liveSessions[number] }) { return <article className="session-row"><div className="date-tile"><b>{session.day}</b><span>{session.month}</span></div><div><span>{session.status} · {session.time}</span><h3>{session.title}</h3><small>{session.course}</small></div></article>; }
function LiveCard({ session, onOpen }: { session: typeof liveSessions[number], onOpen: () => void }) { return <article className="live-card"><div className="live-meta"><span>{session.status}</span><b>{session.time}</b></div><h3>{session.title}</h3><p>{session.course}</p><small>Facilitator: {session.host}</small><button onClick={onOpen}><Video size={17} /> View session room</button></article>; }

function LearnerColabAssignment({ assignment, onSubmitted }: { assignment: ColabAssignment; onSubmitted: () => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null);
  const [sharingLink, setSharingLink] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const latest = assignment.latestSubmission;
  const autoGraded = assignment.gradingMode !== "facilitator";
  const attemptsUsed = latest?.attemptNumber ?? 0;
  const attemptsRemaining = Math.max(0, assignment.attemptsAllowed - attemptsUsed);
  const downloadAndOpen = () => {
    window.open(assignment.openUrl, "_blank", "noopener,noreferrer");
    if (!assignment.directOpen) {
      const link = document.createElement("a");
      link.href = `/api/colab/files?assignmentId=${assignment.id}`;
      link.download = assignment.templateFileName;
      link.click();
      toast.info("Notebook downloaded", { description: "In Colab, choose File → Upload notebook and select the downloaded .ipynb file." });
    }
  };
  const submit = async () => {
    if (autoGraded && !file) return toast.error("Upload the completed .ipynb file for automatic rubric grading.");
    if (!file && !sharingLink.trim()) return toast.error("Upload the completed notebook or paste its Colab sharing link.");
    if (file && sharingLink.trim()) return toast.error("Choose one submission method: file or sharing link.");
    setSubmitting(true);
    try {
      const body = new FormData(); body.append("assignmentId", String(assignment.id));
      if (file) body.append("notebook", file); else body.append("sharingLink", sharingLink.trim());
      const response = await fetch("/api/colab/submissions", { method: "POST", body });
      const result = await response.json() as { error?: string; submission?: { status?:string; mark?:number; passed?:boolean; feedback?:string; model?:string } };
      if (!response.ok) throw new Error(result.error ?? "The notebook could not be submitted.");
      setFile(null); setSharingLink("");
      toast.success("Notebook evidence saved", { description: result.submission?.status === "assessed" ? "The result and feedback are available in your submission record." : autoGraded ? "The notebook is queued for rubric grading. Feedback will appear after processing." : "Your facilitator can now assess the saved notebook evidence." });
      await onSubmitted();
    } catch (error) { toast.error(error instanceof Error ? error.message : "The notebook could not be submitted."); }
    finally { setSubmitting(false); }
  };
  return <article className="colab-assignment-card"><header><span className="colab-mark"><Code2 /></span><div><small>{assignment.courseCode} · FREE GOOGLE COLAB</small><h3>{assignment.title}</h3><p>{assignment.courseTitle}</p></div><em className={latest?.passed ? "passed" : latest ? latest.status : "not-started"}>{latest?.passed ? "Passed" : latest ? latest.status.replaceAll("_", " ") : "Not submitted"}</em></header><p className="colab-instructions">{assignment.instructions}</p><div className="colab-meta"><span><b>Due</b>{assignment.dueAt ? new Date(assignment.dueAt).toLocaleString() : "No deadline"}</span><span><b>Pass requirement</b>{assignment.passMark}%</span><span><b>Attempts</b>{attemptsUsed} used · {attemptsRemaining} remaining</span><span><b>Template</b>{assignment.templateFileName}</span><span><b>Marking</b>{assignment.gradingMode === "facilitator" ? "Facilitator" : assignment.gradingMode === "ai_luna" ? "Standard AI marking" : assignment.gradingMode === "ai_terra" ? "AI marking for complex work" : "Automatic AI marking"}</span></div><details className="colab-rubric"><summary>Assessment rubric</summary><p>{assignment.rubric}</p></details><div className="colab-launch"><a href={`/api/colab/files?assignmentId=${assignment.id}`} download><FileText /> Download template</a><button onClick={downloadAndOpen}><CirclePlay /> {assignment.directOpen ? "Open directly in free Colab" : "Download & open free Colab"}</button></div>{!assignment.directOpen && <p className="colab-notice">The notebook opens through Colab’s upload screen. Use your personal Google account and select the downloaded template.</p>}{latest && <div className={`colab-result ${latest.passed ? "passed" : ""}`}><FileCheck2 /><div><b>Attempt {latest.attemptNumber} · {latest.mark === null || latest.mark === undefined ? "Awaiting assessment" : `${latest.mark}/${assignment.maxMark}`}</b><p>{latest.feedback || "The facilitator has not provided feedback yet."}</p></div></div>}{attemptsRemaining > 0 && !latest?.passed && <section className="colab-submit"><div><p className="eyebrow">SUBMIT COMPLETED WORK</p><h4>Choose one submission method</h4></div><label className={file ? "selected" : ""}><FileText /><div><b>{file?.name || "Upload completed .ipynb"}</b><span>Maximum 10 MB · permanent assessment copy</span></div><input type="file" accept=".ipynb,application/x-ipynb+json,application/json" onChange={(event) => { setFile(event.target.files?.[0] ?? null); if (event.target.files?.[0]) setSharingLink(""); }} /></label>{!autoGraded && <><div className="submission-divider"><span>OR</span></div><label className="colab-link-field"><span>Google Colab or Drive sharing link</span><input type="url" value={sharingLink} onChange={(event) => { setSharingLink(event.target.value); if (event.target.value) setFile(null); }} placeholder="https://colab.research.google.com/drive/…" /></label><p className="colab-notice">For a link submission, set the notebook to “Anyone with the link can view” or share it with your facilitator.</p></>} {autoGraded && <p className="colab-notice">This activity is automatically graded against the approved rubric. Upload the completed .ipynb file so the grading engine can review the submitted notebook evidence. Feedback appears after processing. This grading does not rerun the code.</p>}<button className="dialog-primary" disabled={submitting || (autoGraded ? !file : (!file && !sharingLink.trim()))} onClick={submit}><FileCheck2 /> {submitting ? "Submitting notebook…" : `Submit attempt ${attemptsUsed + 1}`}</button></section>}</article>;
}

function ColabSubmissionReview({ submission, onAssessed }: { submission: ColabSubmission; onAssessed: () => Promise<void> }) {
  const [mark, setMark] = useState(submission.mark === null || submission.mark === undefined ? "" : String(submission.mark));
  const [feedback, setFeedback] = useState(submission.feedback);
  const [saving, setSaving] = useState(false);
  const decide = async (decision: "assessed" | "resubmit") => {
    setSaving(true);
    try {
      const response = await fetch("/api/colab/submissions", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: submission.id, mark: Number(mark), feedback, decision }) });
      const result = await response.json() as { error?: string; passed?: boolean; courseCompleted?: boolean };
      if (!response.ok) throw new Error(result.error ?? "The assessment decision could not be saved.");
      toast.success(decision === "resubmit" ? "Resubmission requested" : result.passed ? "Notebook passed" : "Assessment recorded", { description: result.courseCompleted ? "All Colab requirements are complete and the course completion record was updated." : "The learner’s mark and feedback are now available." });
      await onAssessed();
    } catch (error) { toast.error(error instanceof Error ? error.message : "The assessment decision could not be saved."); }
    finally { setSaving(false); }
  };
  return <article className="colab-review-row"><header><div><small>{submission.courseCode} · ATTEMPT {submission.attemptNumber}</small><h3>{submission.learnerName || submission.learnerEmail}</h3><p>{submission.assignmentTitle}</p></div><em className={submission.passed ? "passed" : submission.status}>{submission.passed ? "Passed" : submission.status}</em></header><div className="colab-evidence"><span><b>Submitted</b>{new Date(submission.submittedAt).toLocaleString()}</span>{submission.submissionType === "file" ? <a href={`/api/colab/files?submissionId=${submission.id}`} download><FileText /> Download {submission.notebookFileName}</a> : <a href={submission.notebookUrl ?? "#"} target="_blank" rel="noreferrer"><CirclePlay /> Open sharing link</a>}</div><div className="colab-grading"><label>Mark<input type="number" min="0" max={submission.maxMark} value={mark} onChange={(event) => setMark(event.target.value)} /><span>out of {submission.maxMark} · pass threshold {submission.passMark}%</span></label><label>Feedback to learner<textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Explain what was demonstrated and what the learner should improve next…" /></label></div><footer><button disabled={saving} className="secondary-action" onClick={() => decide("resubmit")}>Request resubmission</button><button disabled={saving} className="dialog-primary" onClick={() => decide("assessed")}><CheckCircle2 /> {saving ? "Saving…" : "Save assessment"}</button></footer></article>;
}

function ColabWorkspace({ role, email }: { role: PortalRole; email: string }) {
  const [assignments, setAssignments] = useState<ColabAssignment[]>([]);
  const [submissions, setSubmissions] = useState<ColabSubmission[]>([]);
  const [courseOptions, setCourseOptions] = useState<{ code: string; title: string; status: string; createdByEmail: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ courseCode: "", title: "", instructions: "", rubric: "", templateUrl: "", dueAt: "", maxMark: "100", passMark: "60", attemptsAllowed: "2", gradingMode: "ai_auto" });
  const [notebook, setNotebook] = useState<File | null>(null);
  const load = async () => {
    setLoading(true);
    try {
      const requests: Promise<Response>[] = [fetch("/api/colab/assignments"), fetch("/api/colab/submissions")];
      if (role !== "learner") requests.push(fetchCourseCatalogue());
      const responses = await Promise.all(requests);
      const assignmentResult = await responses[0].json() as { assignments?: ColabAssignment[]; error?: string };
      const submissionResult = await responses[1].json() as { submissions?: ColabSubmission[]; error?: string };
      if (!responses[0].ok) throw new Error(assignmentResult.error ?? "Colab assignments could not be loaded.");
      if (!responses[1].ok) throw new Error(submissionResult.error ?? "Colab submissions could not be loaded.");
      setAssignments(assignmentResult.assignments ?? []); setSubmissions(submissionResult.submissions ?? []);
      if (responses[2]) {
        const courseResult = await responses[2].json() as { courses?: { code: string; title: string; status: string; createdByEmail: string }[] };
        const options = (courseResult.courses ?? []).filter((course) => course.status === "active" && (role === "admin" || course.createdByEmail === email));
        setCourseOptions(options); setForm((current) => current.courseCode || !options[0] ? current : ({ ...current, courseCode: options[0].code }));
      }
    } catch (error) { toast.error(error instanceof Error ? error.message : "The Colab workspace could not be loaded."); }
    finally { setLoading(false); }
  };
  useEffect(() => { queueMicrotask(() => void load()); }, [role, email]);
  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const create = async () => {
    if (!notebook) return toast.error("Upload the facilitator’s .ipynb notebook template.");
    setSaving(true);
    try {
      const body = new FormData(); Object.entries(form).forEach(([key, value]) => body.append(key, value)); body.append("notebook", notebook);
      const response = await fetch("/api/colab/assignments", { method: "POST", body });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "The Colab assignment could not be published.");
      setForm((current) => ({ ...current, title: "", instructions: "", rubric: "", templateUrl: "", dueAt: "" })); setNotebook(null);
      toast.success("Colab assignment published", { description: "Enrolled learners can now open the notebook in free Colab and submit their work." });
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "The Colab assignment could not be published."); }
    finally { setSaving(false); }
  };
  if (role === "learner") return <section className="page-panel colab-workspace"><div className="page-title"><div><p className="eyebrow">FREE GOOGLE COLAB</p><h2>Coding assignments</h2><p>Open your own notebook copy, run the code in Colab, then return here to submit the completed file or sharing link.</p></div><span className="access-badge"><Code2 /> {assignments.length} assignments</span></div>{loading && <div className="empty-state">Loading coding assignments…</div>}<div className="colab-assignment-list">{assignments.map((assignment) => <LearnerColabAssignment key={assignment.id} assignment={assignment} onSubmitted={load} />)}{!loading && assignments.length === 0 && <div className="empty-state">No Colab assignments are available in your enrolled courses yet.</div>}</div></section>;
  return <div className="colab-admin-layout"><section className="page-panel colab-workspace"><div className="page-title"><div><p className="eyebrow">FREE COLAB ASSIGNMENT AUTHORING</p><h2>Publish a notebook activity</h2><p>Learners receive separate Google Colab copies while UCC retains the assessment evidence, marks and completion records.</p></div><span className="access-badge"><Code2 /> Facilitator controlled</span></div><div className="colab-authoring"><div className="form-grid"><label>Active course<select value={form.courseCode} onChange={(event) => update("courseCode", event.target.value)}><option value="">Select your active course</option>{courseOptions.map((course) => <option key={course.code} value={course.code}>{course.code} · {course.title}</option>)}</select></label><label>Assignment title<input value={form.title} onChange={(event) => update("title", event.target.value)} placeholder="Python data-cleaning notebook" /></label><label>Due date and time<input type="datetime-local" value={form.dueAt} onChange={(event) => update("dueAt", event.target.value)} /></label><label>Permitted attempts<select value={form.attemptsAllowed} onChange={(event) => update("attemptsAllowed", event.target.value)}>{[1,2,3,4,5].map((value) => <option key={value}>{value}</option>)}</select></label><label>Maximum mark<input type="number" min="1" max="1000" value={form.maxMark} onChange={(event) => update("maxMark", event.target.value)} /></label><label>Pass mark (%)<input type="number" min="1" max="100" value={form.passMark} onChange={(event) => update("passMark", event.target.value)} /></label><label>Marking method<select value={form.gradingMode} onChange={(event) => update("gradingMode", event.target.value)}><option value="ai_auto">Automatic AI marking</option><option value="ai_luna">Standard AI marking</option><option value="ai_terra">AI marking for complex work</option><option value="facilitator">Facilitator manual marking</option></select></label></div><label>Learner instructions<textarea value={form.instructions} onChange={(event) => update("instructions", event.target.value)} placeholder="Explain what to run, change, interpret and submit…" /></label><label>Assessment rubric<textarea value={form.rubric} onChange={(event) => update("rubric", event.target.value)} placeholder="Allocate marks for correctness, interpretation, code quality and documentation…" /></label><div className="colab-template-grid"><label className={notebook ? "upload-zone selected" : "upload-zone"}><Code2 /><b>{notebook?.name || "Upload master .ipynb notebook"}</b><span>Required · maximum 10 MB</span><input type="file" accept=".ipynb,application/x-ipynb+json,application/json" onChange={(event) => setNotebook(event.target.files?.[0] ?? null)} /></label><label>Optional direct-open link<input type="url" value={form.templateUrl} onChange={(event) => update("templateUrl", event.target.value)} placeholder="GitHub .ipynb or Colab URL" /><span>When omitted, learners download the notebook and upload it into free Colab.</span></label></div><button className="dialog-primary" disabled={saving || !courseOptions.length} onClick={create}><CheckCircle2 /> {saving ? "Publishing assignment…" : "Publish Colab assignment"}</button>{!courseOptions.length && !loading && <p className="colab-notice">An administrator must activate at least one of your courses before a Colab assignment can be published.</p>}</div></section><section className="page-panel colab-register"><div className="page-title"><div><p className="eyebrow">ASSESSMENT REGISTER</p><h2>Learner notebook submissions</h2><p>Review the submitted file or sharing link, apply the rubric and return recorded feedback.</p></div><span className="access-badge"><FileCheck2 /> {submissions.filter((item) => item.status === "submitted").length} awaiting review</span></div>{loading && <div className="empty-state">Loading Colab submissions…</div>}<div className="colab-review-list">{submissions.map((submission) => <ColabSubmissionReview key={submission.id} submission={submission} onAssessed={load} />)}{!loading && submissions.length === 0 && <div className="empty-state">Learner submissions will appear here after the first notebook is submitted.</div>}</div></section><section className="page-panel"><div className="page-title"><div><p className="eyebrow">PUBLISHED NOTEBOOKS</p><h2>Active Colab assignments</h2></div></div><div className="colab-mini-list">{assignments.map((assignment) => <article key={assignment.id}><Code2 /><div><b>{assignment.title}</b><span>{assignment.courseCode} · {assignment.templateFileName} · {assignment.gradingMode === "facilitator" ? "manual marking" : assignment.gradingMode === "ai_luna" ? "standard AI marking" : assignment.gradingMode === "ai_terra" ? "AI marking for complex work" : "automatic AI marking"}</span></div><em>{assignment.status}</em></article>)}{!loading && assignments.length === 0 && <div className="empty-state">No Colab assignments have been published.</div>}</div></section></div>;
}

function VirtualLabIcon({ discipline }: { discipline: string }) {
  const Icon = discipline === "Nursing Skills" ? HeartPulse : discipline === "Medicine" ? Stethoscope : discipline === "Engineering" ? Wrench : discipline === "Biology" ? Microscope : discipline === "Chemistry" ? Beaker : discipline === "Physics" ? Gauge : FlaskConical;
  return <Icon />;
}

function getLabScene(discipline: string) {
  if (discipline === "Nursing Skills" || discipline === "Medicine") return { src: "/labs/clinical-simulation-room.webp", alt: "University clinical simulation room with a training mannequin, monitor and skills trolley", station: "Clinical simulation room" };
  if (discipline === "Engineering") return { src: "/labs/engineering-electronics-bench.webp", alt: "University engineering laboratory bench with electronic instruments and a training circuit", station: "Engineering instrumentation bench" };
  return { src: "/labs/science-lab-workbench.webp", alt: "University science laboratory bench with glassware, microscope and measurement equipment", station: "Science laboratory workbench" };
}

const labHotspots = {
  clinical: [{ left: 13, top: 38 }, { left: 46, top: 42 }, { left: 79, top: 52 }, { left: 64, top: 17 }],
  engineering: [{ left: 17, top: 55 }, { left: 43, top: 41 }, { left: 57, top: 72 }, { left: 84, top: 57 }],
  science: [{ left: 15, top: 64 }, { left: 43, top: 46 }, { left: 65, top: 62 }, { left: 86, top: 61 }],
};

function getLabHotspots(discipline: string) {
  if (discipline === "Nursing Skills" || discipline === "Medicine") return labHotspots.clinical;
  if (discipline === "Engineering") return labHotspots.engineering;
  return labHotspots.science;
}

function LabCatalogueScene({ practical }: { practical: VirtualPractical }) {
  const scene = getLabScene(practical.discipline);
  return <figure className="lab-card-scene"><img src={scene.src} alt="" loading="lazy" /><figcaption><span>SIMULATED WORKSTATION</span><b>{scene.station}</b></figcaption></figure>;
}

function LabBriefingScene({ practical }: { practical: VirtualPractical }) {
  const scene = getLabScene(practical.discipline);
  return <figure className="lab-briefing-scene"><img src={scene.src} alt={scene.alt} /><figcaption><span>{practical.discipline} · PRE-LAB ORIENTATION</span><b>{scene.station}</b><small>Inspect the room, controls and apparatus before beginning the safety gate.</small></figcaption><em><span /> Simulation environment ready</em></figure>;
}

function LabEquipmentScene({ practical, selected, onToggle }: { practical: VirtualPractical; selected: string[]; onToggle: (item: string) => void }) {
  const scene = getLabScene(practical.discipline);
  const hotspots = getLabHotspots(practical.discipline);
  const current = practical.equipment.find((item) => selected.includes(item)) ?? practical.equipment[0];
  return <div className="lab-equipment-scene"><figure className="lab-scene-frame"><img src={scene.src} alt={scene.alt} />{practical.equipment.map((item, index) => { const point = hotspots[index % hotspots.length]; const active = selected.includes(item); return <button key={item} type="button" className={active ? "lab-hotspot active" : "lab-hotspot"} style={{ left: `${point.left}%`, top: `${point.top}%` }} onClick={() => onToggle(item)} aria-pressed={active} aria-label={`${active ? "Remove" : "Identify"} ${item}`}><span>{active ? "✓" : index + 1}</span><em>{item}</em></button>; })}<figcaption>{scene.station} · select the numbered apparatus</figcaption></figure><aside><p className="eyebrow">APPARATUS INSPECTOR</p><h4>{current}</h4><p>Use the image hotspots or the equipment list. Every required item must be identified before the simulation opens.</p><div className="apparatus-progress"><span style={{ width: `${(selected.length / practical.equipment.length) * 100}%` }} /></div><b>{selected.length} of {practical.equipment.length} identified</b></aside></div>;
}

function LabInstrumentConsole({ practical, observations, input, output, note, onInput, onNote, onRun }: { practical: VirtualPractical; observations: LabObservation[]; input: number; output: number; note: string; onInput: (value: number) => void; onNote: (value: string) => void; onRun: () => void }) {
  const scene = getLabScene(practical.discipline);
  return <div className="lab-instrument-console"><figure className="lab-console-scene"><img src={scene.src} alt={scene.alt} /><div className="lab-console-readout"><span>LIVE {practical.resultLabel}</span><strong>{output} <small>{practical.resultUnit}</small></strong><em>Model output</em></div><div className="lab-console-ready"><i /> BENCH ONLINE</div><figcaption>{scene.station} · supervised digital twin</figcaption></figure><aside className="lab-control-rack"><header><div><span>INSTRUMENT CONTROL</span><b>{practical.title}</b></div><Gauge /></header><div className="lab-console-values"><span><small>SETPOINT</small><b>{input} {practical.parameterUnit}</b></span><ChevronRight /><span><small>OUTPUT</small><b>{output} {practical.resultUnit}</b></span></div><label>{practical.parameterLabel}<b>{input} {practical.parameterUnit}</b><input type="range" min={practical.parameterMin} max={practical.parameterMax} value={input} onChange={(event) => onInput(Number(event.target.value))} /></label><label>Observation note<input value={note} onChange={(event) => onNote(event.target.value)} placeholder="What changed and what did you notice?" /></label><button className="secondary-action" onClick={onRun}><Activity /> Run instrument and record trial</button></aside><LabMeasurementDiagram practical={practical} observations={observations} input={input} output={output} /></div>;
}

function LabMeasurementDiagram({ practical, observations, input, output }: { practical: VirtualPractical; observations: LabObservation[]; input: number; output: number }) {
  const samples = [...observations, { trial: "Live", input, result: output, note: "Current model position" }];
  const maxOutput = Math.max(1, practical.parameterMax * practical.resultFactor, ...samples.map((item) => item.result));
  const points = samples.map((item) => { const x = 46 + ((item.input - practical.parameterMin) / Math.max(1, practical.parameterMax - practical.parameterMin)) * 430; const y = 145 - (item.result / maxOutput) * 112; return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(" ");
  return <div className="lab-data-diagram"><div className="diagram-heading"><div><span>LIVE RESPONSE DIAGRAM</span><b>{practical.parameterLabel} vs {practical.resultLabel}</b></div><em>{observations.length} recorded trial{observations.length === 1 ? "" : "s"}</em></div><svg viewBox="0 0 520 175" role="img" aria-label={`Interactive graph of ${practical.parameterLabel} against ${practical.resultLabel}`}><line x1="46" y1="20" x2="46" y2="145" /><line x1="46" y1="145" x2="490" y2="145" />{[0,1,2,3,4].map((tick) => <line className="grid-line" key={tick} x1="46" y1={145 - tick * 28} x2="490" y2={145 - tick * 28} />)}<polyline points={points} />{samples.map((item, index) => { const [cx, cy] = points.split(" ")[index].split(","); return <circle key={`${item.trial}-${index}`} cx={cx} cy={cy} r={item.trial === "Live" ? 6 : 4} className={item.trial === "Live" ? "live-point" : ""} />; })}<text x="260" y="168">{practical.parameterLabel} ({practical.parameterUnit})</text><text transform="rotate(-90 13 90)" x="13" y="90">{practical.resultLabel} ({practical.resultUnit})</text></svg><div className="diagram-readout"><span><b>{input}</b>{practical.parameterUnit} input</span><ChevronRight /><span><b>{output}</b>{practical.resultUnit} response</span></div></div>;
}

function LabProcedureScene({ practical, sequenceIndex }: { practical: VirtualPractical; sequenceIndex: number }) {
  const scene = getLabScene(practical.discipline);
  return <figure className="procedure-scene-photo"><img src={scene.src} alt={scene.alt} /><div><span>SIMULATED STATION</span><b>{Math.round((sequenceIndex / practical.procedureSteps.length) * 100)}% complete</b></div><ol>{practical.procedureSteps.map((step, index) => <li key={step} className={index < sequenceIndex ? "complete" : index === sequenceIndex ? "current" : ""}><span>{index < sequenceIndex ? "✓" : index + 1}</span>{step}</li>)}</ol></figure>;
}

function VirtualPracticalRunner({ practical, latest, onSubmitted, preview = false, onPreviewComplete }: { practical: VirtualPractical; latest?: VirtualLabSubmission; onSubmitted: () => Promise<void>; preview?: boolean; onPreviewComplete?: () => void }) {
  const initialStage = preview ? 1 : latest?.status === "submitted" ? 8 : latest?.status === "assessed" ? 9 : 1;
  const [stage, setStage] = useState(initialStage);
  const [safetyAnswer, setSafetyAnswer] = useState("");
  const [equipment, setEquipment] = useState<string[]>([]);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [parameter, setParameter] = useState(practical.parameterDefault);
  const [ran, setRan] = useState(false);
  const [checkpointAnswer, setCheckpointAnswer] = useState("");
  const [observations, setObservations] = useState<LabObservation[]>([]);
  const [note, setNote] = useState("");
  const [report, setReport] = useState("");
  const [evidence, setEvidence] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const result = Number((parameter * practical.resultFactor).toFixed(2));
  const orderedChoices = [practical.procedureSteps[2], practical.procedureSteps[0], practical.procedureSteps[3], practical.procedureSteps[1]].filter(Boolean);
  const advanceSafety = () => { if (safetyAnswer !== practical.safetyAnswer) return toast.error("Review the safety briefing and try again."); setStage(3); };
  const toggleEquipment = (item: string) => setEquipment((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item]);
  const runMeasurement = () => { setRan(true); setObservations((current) => [...current, { trial: `Trial ${current.length + 1}`, input: parameter, result, note: note || "Virtual model run completed" }]); setNote(""); toast.success("Virtual observation recorded"); };
  const chooseProcedureStep = (item: string) => {
    if (item !== practical.procedureSteps[sequenceIndex]) return toast.error("That is not the safest next step. Review the sequence and try again.");
    const next = sequenceIndex + 1; setSequenceIndex(next);
    if (next === practical.procedureSteps.length) { setRan(true); setObservations([{ trial: "Scenario 1", input: parameter, result, note: "Approved sequence completed in the virtual scenario" }]); toast.success("Simulation sequence completed"); }
  };
  const advanceCheckpoint = () => { if (checkpointAnswer !== practical.checkpointAnswer) return toast.error("Not yet. Review the simulation evidence and try again."); setStage(6); };
  const submit = async () => {
    if (report.trim().length < 40) return toast.error("Add a practical report of at least 40 characters.");
    if (!observations.length) return toast.error("Record at least one simulation observation.");
    if (preview) {
      setStage(9);
      onPreviewComplete?.();
      toast.success("Facilitator preview completed", { description: "No learner submission, mark or competency record was created." });
      return;
    }
    setSubmitting(true);
    try {
      const body = new FormData(); body.append("practicalId", practical.id); body.append("courseCode", new URLSearchParams(window.location.search).get("courseCode") || sessionStorage.getItem("ucc-course-context") || ""); body.append("observations", JSON.stringify(observations)); body.append("answers", JSON.stringify({ safetyAnswer, checkpointAnswer, equipment, sequenceCompleted: ran })); body.append("report", report.trim()); if (evidence) body.append("evidence", evidence);
      const response = await fetch("/api/virtual-labs", { method: "POST", body }); const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "The practical could not be submitted.");
      setStage(8); toast.success("Virtual practical submitted", { description: "The facilitator can now review your data, report and optional supervised evidence." }); await onSubmitted();
    } catch (error) { toast.error(error instanceof Error ? error.message : "The practical could not be submitted."); }
    finally { setSubmitting(false); }
  };
  const reset = () => { setStage(1); setSafetyAnswer(""); setEquipment([]); setSequenceIndex(0); setParameter(practical.parameterDefault); setRan(false); setCheckpointAnswer(""); setObservations([]); setNote(""); setReport(""); setEvidence(null); };
  return <div className="practical-runner">{preview && <div className="lab-preview-banner"><Eye /><div><b>Facilitator preview mode</b><p>Work through the activity exactly as a learner would. Nothing entered here is submitted, graded or added to a competency record.</p></div></div>}<div className="lab-disclaimer"><ShieldCheck /><div><b>Complementary virtual practice</b><p>This simulation supports preparation, repetition and assessment. It does not replace required physical laboratory work, clinical placement, supervision or regulatory competency assessment.</p></div></div><div className="lab-stage-track">{["Brief", "Safety", "Equipment", "Simulate", "Checkpoint", "Data", "Report", preview ? "Review" : "Grade", "Debrief"].map((label, index) => <span key={label} className={stage === index + 1 ? "active" : stage > index + 1 ? "complete" : ""}><b>{stage > index + 1 ? "✓" : index + 1}</b>{label}</span>)}</div>
    {stage === 1 && <section className="lab-stage"><p className="eyebrow">OBJECTIVES AND PRE-LAB BRIEFING</p><h3>{practical.title}</h3><LabBriefingScene practical={practical} /><p>{practical.focus}</p><ul>{practical.objectives.map((item) => <li key={item}>{item}</li>)}</ul><div className="prelab-note"><ClipboardCheck /><p>Complete the stages in order. Unexpected results must be recorded—not hidden or altered.</p></div><button className="dialog-primary" onClick={() => setStage(2)}>Begin safety assessment <ChevronRight /></button></section>}
    {stage === 2 && <section className="lab-stage"><p className="eyebrow">SAFETY ASSESSMENT</p><h3>{practical.safetyQuestion}</h3><div className="lab-answer-list">{practical.safetyOptions.map((option) => <label key={option} className={safetyAnswer === option ? "selected" : ""}><input type="radio" name={`safety-${practical.id}`} checked={safetyAnswer === option} onChange={() => setSafetyAnswer(option)} />{option}</label>)}</div><button className="dialog-primary" disabled={!safetyAnswer} onClick={advanceSafety}><ShieldCheck /> Check safety decision</button></section>}
    {stage === 3 && <section className="lab-stage"><p className="eyebrow">EQUIPMENT IDENTIFICATION</p><h3>Inspect the workstation and identify every required item</h3><LabEquipmentScene practical={practical} selected={equipment} onToggle={toggleEquipment} /><div className="equipment-grid">{practical.equipment.map((item) => <button key={item} className={equipment.includes(item) ? "selected" : ""} onClick={() => toggleEquipment(item)}><VirtualLabIcon discipline={practical.discipline} /><span>{item}</span>{equipment.includes(item) && <CheckCircle2 />}</button>)}</div><button className="dialog-primary" disabled={equipment.length !== practical.equipment.length} onClick={() => setStage(4)}>Open interactive simulation <ChevronRight /></button></section>}
    {stage === 4 && <section className="lab-stage"><p className="eyebrow">INTERACTIVE SIMULATION</p><h3>{practical.mode === "measurement" ? "Operate the virtual instrument and observe the live response" : "Complete the safest procedure at the simulated station"}</h3>{practical.mode === "measurement" ? <LabInstrumentConsole practical={practical} observations={observations} input={parameter} output={result} note={note} onInput={setParameter} onNote={setNote} onRun={runMeasurement} /> : <div className="procedure-simulator"><LabProcedureScene practical={practical} sequenceIndex={sequenceIndex} /><p>Select the next safest step:</p><div>{orderedChoices.filter((item) => !practical.procedureSteps.slice(0, sequenceIndex).includes(item)).map((item) => <button key={item} onClick={() => chooseProcedureStep(item)}>{item}<ChevronRight /></button>)}</div></div>}<button className="dialog-primary" disabled={!ran} onClick={() => setStage(5)}>Pause and assess understanding <FileCheck2 /></button></section>}
    {stage === 5 && <section className="lab-stage"><p className="eyebrow">PAUSE-AND-ANSWER CHECKPOINT</p><h3>{practical.checkpointQuestion}</h3><div className="lab-answer-list">{practical.checkpointOptions.map((option) => <label key={option} className={checkpointAnswer === option ? "selected" : ""}><input type="radio" name={`checkpoint-${practical.id}`} checked={checkpointAnswer === option} onChange={() => setCheckpointAnswer(option)} />{option}</label>)}</div><button className="dialog-primary" disabled={!checkpointAnswer} onClick={advanceCheckpoint}><FileCheck2 /> Submit checkpoint answer</button></section>}
    {stage === 6 && <section className="lab-stage"><p className="eyebrow">DATA COLLECTION AND CALCULATIONS</p><h3>Recorded observations and response diagram</h3>{practical.mode === "measurement" && <LabMeasurementDiagram practical={practical} observations={observations} input={parameter} output={result} />}<div className="observation-table"><div><b>Trial</b><b>Input</b><b>Result</b><b>Observation</b></div>{observations.map((row, index) => <div key={`${row.trial}-${index}`}><span>{row.trial}</span><span>{row.input} {practical.parameterUnit}</span><span>{row.result} {practical.resultUnit}</span><span>{row.note}</span></div>)}</div>{practical.mode === "measurement" && <button className="secondary-action" onClick={() => setStage(4)}><RotateCcw /> Run another trial</button>}<button className="dialog-primary" onClick={() => setStage(7)}>Prepare practical report <ChevronRight /></button></section>}
    {stage === 7 && <section className="lab-stage"><p className="eyebrow">PRACTICAL REPORT AND EVIDENCE</p><h3>Explain the result and its limitations</h3><label className="lab-report-field">Report<textarea value={report} onChange={(event) => setReport(event.target.value)} placeholder="State the objective, method, observations, calculation or reasoning, conclusion, limitations and what must be confirmed in a real supervised laboratory…" /><span>{report.trim().length} characters · minimum 40</span></label>{!preview && <label className={evidence ? "lab-evidence selected" : "lab-evidence"}><Upload /><div><b>{evidence?.name || "Optional supervised skills evidence"}</b><span>Video, image or PDF · maximum 25 MB</span></div><input type="file" accept="video/*,image/*,application/pdf" onChange={(event) => setEvidence(event.target.files?.[0] ?? null)} /></label>}<button className="dialog-primary" disabled={submitting || report.trim().length < 40} onClick={submit}><FileCheck2 /> {preview ? "Complete preview and open debrief" : submitting ? "Submitting practical…" : "Submit for facilitator grading"}</button></section>}
    {stage === 8 && <section className="lab-stage lab-waiting"><Clock3 /><h3>Facilitator assessment pending</h3><p>Your simulation data, checkpoint responses, report and optional supervised evidence are securely recorded. Return after the facilitator has marked the practical.</p>{latest?.status === "resubmit" && <><div className="lab-feedback"><b>Resubmission requested</b><p>{latest.feedback}</p></div><button className="dialog-primary" onClick={reset}>Start resubmission</button></>}</section>}
    {stage === 9 && <section className="lab-stage lab-debrief"><CheckCircle2 /><h3>{preview ? "Facilitator preview completed" : latest?.passed ? "Competency evidence accepted" : "Assessment completed"}</h3>{preview ? <div className="lab-feedback"><b>Design review prompt</b><p>Confirm that the objectives, safety check, equipment, interaction, decision point, data output, learner report and debrief align with your programme outcomes and assessment plan.</p><b>Preview status</b><p>This review was not saved as learner evidence and created no mark or competency decision.</p></div> : <><div className="lab-grade"><strong>{latest?.mark ?? 0}%</strong><span>{latest?.passed ? "Competent in this virtual activity" : "Further development required"}</span></div><div className="lab-feedback"><b>Facilitator feedback</b><p>{latest?.feedback || "No feedback recorded."}</p><b>Competency note</b><p>{latest?.competencyNote || "No competency note recorded."}</p></div></>}<details open><summary>Debriefing guidance</summary><p>{practical.debrief}</p></details><p className="lab-notice">Completion of this virtual activity does not certify independent physical or clinical competence.</p>{(preview || !latest?.passed) && <button className="secondary-action" onClick={reset}><RotateCcw /> {preview ? "Repeat preview" : "Repeat virtual practical"}</button>}</section>}
  </div>;
}

function VirtualLabSubmissionReview({ submission, onUpdated }: { submission: VirtualLabSubmission; onUpdated: () => Promise<void> }) {
  const [mark, setMark] = useState(submission.mark === null || submission.mark === undefined ? "" : String(submission.mark)); const [feedback, setFeedback] = useState(submission.feedback); const [competencyNote, setCompetencyNote] = useState(submission.competencyNote); const [saving, setSaving] = useState(false);
  const decide = async (decision: "competent" | "developing" | "resubmit") => { setSaving(true); try { const response = await fetch("/api/virtual-labs", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: submission.id, mark: Number(mark), feedback, competencyNote, decision }) }); const payload = await response.json() as { error?: string; passed?: boolean }; if (!response.ok) throw new Error(payload.error ?? "The practical assessment could not be saved."); toast.success(decision === "resubmit" ? "Resubmission requested" : payload.passed ? "Competency accepted" : "Development decision recorded"); await onUpdated(); } catch (error) { toast.error(error instanceof Error ? error.message : "The practical assessment could not be saved."); } finally { setSaving(false); } };
  return <article className="lab-review-card"><header><div><small>{submission.discipline} · ATTEMPT {submission.attemptNumber}</small><h3>{submission.learnerName}</h3><p>{submission.practicalTitle}</p></div><em className={submission.passed ? "passed" : submission.status}>{submission.passed ? "competent" : submission.status}</em></header><div className="lab-review-evidence"><span><b>Submitted</b>{new Date(submission.submittedAt).toLocaleString()}</span><span><b>Recorded trials</b>{submission.observations.length}</span>{submission.evidenceFileName && <a href={`/api/virtual-labs/evidence?submissionId=${submission.id}`} target="_blank" rel="noreferrer"><Video /> Open supervised evidence</a>}</div><details><summary>Learner report and observations</summary><p>{submission.report}</p><div className="observation-table compact">{submission.observations.map((row, index) => <div key={index}><span>{row.trial}</span><span>{row.input}</span><span>{row.result}</span><span>{row.note}</span></div>)}</div></details><div className="lab-grading"><label>Mark (%)<input type="number" min="0" max="100" value={mark} onChange={(event) => setMark(event.target.value)} /></label><label>Feedback<textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Explain strengths, errors and the next improvement…" /></label><label>Competency note<textarea value={competencyNote} onChange={(event) => setCompetencyNote(event.target.value)} placeholder="State what this virtual evidence demonstrates and what still requires supervised physical assessment…" /></label></div><footer><button disabled={saving} onClick={() => decide("resubmit")}>Request resubmission</button><button disabled={saving} onClick={() => decide("developing")}>Record developing</button><button disabled={saving} className="dialog-primary" onClick={() => decide("competent")}><CheckCircle2 /> Accept competency evidence</button></footer></article>;
}

function VirtualLabsWorkspace({ role }: { role: PortalRole }) {
  const [discipline, setDiscipline] = useState<LabDiscipline | "All">("All"); const [query, setQuery] = useState(""); const [selected, setSelected] = useState<VirtualPractical | null>(null); const [submissions, setSubmissions] = useState<VirtualLabSubmission[]>([]); const [loading, setLoading] = useState(true);
  const load = async () => { setLoading(true); try { const response = await fetch("/api/virtual-labs"); const payload = await response.json() as { submissions?: VirtualLabSubmission[]; error?: string }; if (!response.ok) throw new Error(payload.error ?? "Virtual laboratories could not be loaded."); setSubmissions(payload.submissions ?? []); } catch (error) { toast.error(error instanceof Error ? error.message : "Virtual laboratories could not be loaded."); } finally { setLoading(false); } };
  useEffect(() => { queueMicrotask(() => void load()); }, [role]);
  useEffect(() => { if (role !== "learner") return; const practicalId = sessionStorage.getItem("ucc-open-practical"); if (!practicalId) return; sessionStorage.removeItem("ucc-open-practical"); const practical = virtualPracticals.find((item) => item.id === practicalId); if (practical) { setDiscipline(practical.discipline); setSelected(practical); } }, [role]);
  const filtered = virtualPracticals.filter((item) => (discipline === "All" || item.discipline === discipline) && `${item.title} ${item.discipline} ${item.focus}`.toLowerCase().includes(query.toLowerCase()));
  const latest = selected ? submissions.find((item) => item.practicalId === selected.id) : undefined;
  if (role !== "learner") return <div className="virtual-lab-admin"><section className="page-panel facilitator-lab-catalogue"><div className="virtual-lab-hero"><div><p className="eyebrow">FACILITATOR PRACTICAL PREVIEW</p><h2>Experience every simulation before using it</h2><p>Search, open and complete the learner pathway in non-recorded preview mode. Use the objectives, safety gate, interaction, data and debrief to judge whether the practical fits your programme.</p></div><div className="lab-hero-meter"><Eye /><strong>{virtualPracticals.length}</strong><span>practicals to preview</span></div></div><div className="lab-toolbar"><label><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search practicals to preview" /></label><div><button className={discipline === "All" ? "active" : ""} onClick={() => setDiscipline("All")}>All</button>{labDisciplines.map((item) => <button key={item} className={discipline === item ? "active" : ""} onClick={() => setDiscipline(item)}>{item} ({virtualPracticals.filter((practical) => practical.discipline === item).length})</button>)}</div></div><div className="virtual-lab-grid">{filtered.map((practical) => <article key={practical.id}><header><span><VirtualLabIcon discipline={practical.discipline} /></span><em>{practical.discipline}</em><b>preview</b></header><LabCatalogueScene practical={practical} /><h3>{practical.title}</h3><p>{practical.focus}</p><div><span><ShieldCheck /> Safety gate</span><span><Activity /> Interactive</span><span><ClipboardCheck /> Debrief</span></div><button onClick={() => setSelected(practical)}><Eye /> Preview full practical <ChevronRight /></button></article>)}{filtered.length === 0 && <div className="empty-state wide">No practical matches this search or discipline.</div>}</div><Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}><DialogContent className="virtual-lab-dialog"><DialogHeader><p className="eyebrow">{selected?.discipline} · FACILITATOR PREVIEW</p><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>Non-recorded nine-stage learner simulation preview</DialogDescription></DialogHeader>{selected && <VirtualPracticalRunner key={`preview-${selected.id}`} practical={selected} preview onSubmitted={async () => {}} />}</DialogContent></Dialog></section><section className="page-panel"><div className="page-title"><div><p className="eyebrow">PRACTICAL ASSESSMENT REGISTER</p><h2>Learner evidence and competency decisions</h2><p>Grade the virtual evidence while clearly recording what still requires physical supervision.</p></div><span className="access-badge"><ClipboardCheck /> {submissions.filter((item) => item.status === "submitted").length} awaiting review</span></div>{loading && <div className="empty-state">Loading practical submissions…</div>}<div className="lab-review-list">{submissions.map((submission) => <VirtualLabSubmissionReview key={submission.id} submission={submission} onUpdated={load} />)}{!loading && submissions.length === 0 && <div className="empty-state">Learner practical submissions will appear here.</div>}</div></section></div>;
  return <section className="page-panel virtual-lab-workspace"><div className="virtual-lab-hero"><div><p className="eyebrow">GUIDED PROTOCOL PRACTICE</p><h2>Rehearse procedures and introductory models</h2><p>Practise protocols and introductory models here. Working lesson labs support code, data investigation and recorded experiments. Approved physical laboratories, clinical placements and specialist tools retain their own requirements.</p></div><div className="lab-hero-meter"><FlaskConical /><strong>{virtualPracticals.length}</strong><span>guided practicals</span></div></div><div className="lab-toolbar"><label><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search practicals" /></label><div><button className={discipline === "All" ? "active" : ""} onClick={() => setDiscipline("All")}>All</button>{labDisciplines.map((item) => <button key={item} className={discipline === item ? "active" : ""} onClick={() => setDiscipline(item)}>{item}</button>)}</div></div>{loading && <div className="empty-state">Loading your practical record…</div>}<div className="virtual-lab-grid">{filtered.map((practical) => { const record = submissions.find((item) => item.practicalId === practical.id); return <article key={practical.id}><header><span><VirtualLabIcon discipline={practical.discipline} /></span><em>{practical.discipline}</em>{record && <b className={record.passed ? "passed" : record.status}>{record.passed ? "competent" : record.status}</b>}</header><LabCatalogueScene practical={practical} /><h3>{practical.title}</h3><p>{practical.focus}</p><div><span><ShieldCheck /> Safety gate</span><span><Activity /> Interactive</span><span><ClipboardCheck /> Graded</span></div><button onClick={() => setSelected(practical)}>{record?.passed ? "Review debrief" : record?.status === "submitted" ? "View submission" : "Start practical"}<ChevronRight /></button></article>; })}{filtered.length === 0 && <div className="empty-state wide">No virtual practical matches this search.</div>}</div><Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}><DialogContent className="virtual-lab-dialog"><DialogHeader><p className="eyebrow">{selected?.discipline}</p><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>Nine-stage complementary virtual practical</DialogDescription></DialogHeader>{selected && <VirtualPracticalRunner key={`${selected.id}-${latest?.id ?? 0}-${latest?.status ?? "new"}`} practical={selected} latest={latest} onSubmitted={load} />}</DialogContent></Dialog></section>;
}

function OutcomeDesignEditor({ design, onChange, hideSections = false }: { design: CourseDesign; onChange: (updater: (current: CourseDesign) => CourseDesign) => void; hideSections?: boolean }) {
  type OutcomePanel = "objectives" | "outcomes" | "skills" | "sections";
  const [openPanel, setOpenPanel] = useState<OutcomePanel | null>("outcomes");
  const [customSkill, setCustomSkill] = useState("");
  const togglePanel = (panel: OutcomePanel) => setOpenPanel((current) => current === panel ? null : panel);
  const updateOutcome = (id: string, patch: Partial<CourseDesign["outcomes"][number]>) => onChange((current) => ({
    ...current,
    outcomes: current.outcomes.map((item) => item.id === id ? { ...item, ...patch } : item),
  }));
  const hasSkill = (skill: string) => design.skills.some((item) => item.trim().toLowerCase() === skill.toLowerCase());
  const toggleSkill = (skill: string) => onChange((current) => ({
    ...current,
    skills: current.skills.some((item) => item.trim().toLowerCase() === skill.toLowerCase())
      ? current.skills.filter((item) => item.trim().toLowerCase() !== skill.toLowerCase())
      : [...current.skills.filter((item) => item.trim()), skill],
  }));
  const addCustomSkill = () => {
    const skill = customSkill.trim();
    if (!skill) return;
    if (!hasSkill(skill)) onChange((current) => ({ ...current, skills: [...current.skills.filter((item) => item.trim()), skill] }));
    setCustomSkill("");
  };
  const objectiveComplete = design.objectives.filter((item) => item.trim().length >= 10).length;
  const outcomeComplete = design.outcomes.filter((item) => item.statement.trim().length >= 10 && item.skill.trim() && item.assessmentMethod.trim()).length;
  const sectionComplete = design.sections.filter((item) => item.title.trim().length >= 3 && item.description.trim().length >= 10).length;
  const outcomeGroups = [
    design.objectives.length >= 2 && objectiveComplete === design.objectives.length,
    design.outcomes.length >= 2 && outcomeComplete === design.outcomes.length,
    design.skills.some((item) => item.trim()),
    ...(hideSections ? [] : [design.sections.length >= 1 && sectionComplete === design.sections.length]),
  ];
  const outcomeGroupsComplete = outcomeGroups.filter(Boolean).length;

  return <div className="blueprint-accordion-stack">
    <div className="outcome-design-guide"><span><ShieldCheck /></span><div><b>Outcome design checklist</b><p>{hideSections ? "Define the broader objectives, outcomes and skills first. Component curriculum is linked after this step rather than rebuilt as new sections." : "Work through the four sections below. Only one opens at a time so the page stays focused and easy to scan."}</p></div><em>{outcomeGroupsComplete}/{outcomeGroups.length} sections ready</em></div>

    <details className="blueprint-accordion objective-builder" open={openPanel === "objectives"}>
      <summary onClick={(event) => { event.preventDefault(); togglePanel("objectives"); }}><span className="blueprint-accordion-icon"><ClipboardCheck /></span><div><b>Course objectives</b><small>Define what the course is designed to accomplish.</small></div><span className={`blueprint-accordion-count ${design.objectives.length >= 2 && objectiveComplete === design.objectives.length ? "complete" : "pending"}`}>{objectiveComplete}/{design.objectives.length} complete</span><ChevronDown /></summary>
      <div className="blueprint-panel-body"><header><p>Use concise statements beginning with verbs such as build, develop, enable or strengthen.</p><button type="button" onClick={() => onChange((current) => ({ ...current, objectives: [...current.objectives, ""] }))}>Add objective</button></header><div className="blueprint-item-list">{design.objectives.map((objective, index) => <article className="objective-card" key={index}><span>{index + 1}</span><label><b>Objective {index + 1}</b><textarea aria-invalid={objective.trim().length < 10} value={objective} onChange={(event) => onChange((current) => ({ ...current, objectives: current.objectives.map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} placeholder="Build, develop or enable…" /></label><button type="button" className="blueprint-remove" aria-label={`Remove objective ${index + 1}`} onClick={() => onChange((current) => ({ ...current, objectives: current.objectives.filter((_, itemIndex) => itemIndex !== index) }))}><X /> Remove</button></article>)}</div></div>
    </details>

    <details className="blueprint-accordion outcome-builder" open={openPanel === "outcomes"}>
      <summary onClick={(event) => { event.preventDefault(); togglePanel("outcomes"); }}><span className="blueprint-accordion-icon"><CheckCircle2 /></span><div><b>Measurable course outcomes</b><small>Connect observable achievement to a capability and its evidence.</small></div><span className={`blueprint-accordion-count ${design.outcomes.length >= 2 && outcomeComplete === design.outcomes.length ? "complete" : "pending"}`}>{outcomeComplete}/{design.outcomes.length} complete</span><ChevronDown /></summary>
      <div className="blueprint-panel-body"><header><p>Write what learners will be able to demonstrate, then choose the closest capability and assessment method.</p><button type="button" onClick={() => onChange((current) => ({ ...current, outcomes: [...current.outcomes, { id: crypto.randomUUID(), statement: "", assessmentMethod: "", skill: "" }] }))}>Add outcome</button></header><div className="blueprint-item-list">{design.outcomes.map((outcome, index) => {
        const customCapability = !outcomeCapabilityOptions.includes(outcome.skill);
        const customAssessment = !outcomeAssessmentOptions.includes(outcome.assessmentMethod);
        return <article className="outcome-card" key={outcome.id}><header><span>{index + 1}</span><div><b>Learning outcome {index + 1}</b><small>{outcome.statement.trim() && outcome.skill.trim() && outcome.assessmentMethod.trim() ? "Outcome definition complete" : "Complete all three fields"}</small></div><button type="button" className="blueprint-remove" aria-label={`Remove learning outcome ${index + 1}`} onClick={() => onChange((current) => ({ ...current, outcomes: current.outcomes.filter((item) => item.id !== outcome.id) }))}><X /> Remove</button></header><label className="outcome-statement-field"><b>Observable outcome statement</b><textarea aria-invalid={outcome.statement.trim().length < 10} value={outcome.statement} onChange={(event) => updateOutcome(outcome.id, { statement: event.target.value })} placeholder="By the end of this course, learners can analyse…" /></label><div className="outcome-evidence-grid"><label><b>Skill / capability</b><select value={customCapability ? "__custom" : outcome.skill} onChange={(event) => updateOutcome(outcome.id, { skill: event.target.value === "__custom" ? "" : event.target.value })}>{outcomeCapabilityOptions.map((option) => <option key={option} value={option}>{option}</option>)}<option value="__custom">Other / custom capability…</option></select>{customCapability && <input value={outcome.skill} onChange={(event) => updateOutcome(outcome.id, { skill: event.target.value })} placeholder="Type a custom capability" />}</label><label><b>Assessment method</b><select value={customAssessment ? "__custom" : outcome.assessmentMethod} onChange={(event) => updateOutcome(outcome.id, { assessmentMethod: event.target.value === "__custom" ? "" : event.target.value })}>{outcomeAssessmentOptions.map((option) => <option key={option} value={option}>{option}</option>)}<option value="__custom">Other / custom assessment…</option></select>{customAssessment && <input value={outcome.assessmentMethod} onChange={(event) => updateOutcome(outcome.id, { assessmentMethod: event.target.value })} placeholder="Type a custom assessment method" />}</label></div></article>;
      })}</div></div>
    </details>

    <details className="blueprint-accordion skill-builder" open={openPanel === "skills"}>
      <summary onClick={(event) => { event.preventDefault(); togglePanel("skills"); }}><span className="blueprint-accordion-icon"><Gauge /></span><div><b>Skills tags</b><small>Select discoverable capability tags using checkboxes.</small></div><span className={`blueprint-accordion-count ${design.skills.some((item) => item.trim()) ? "complete" : "pending"}`}>{design.skills.filter((item) => item.trim()).length} selected</span><ChevronDown /></summary>
      <div className="blueprint-panel-body"><header><p>Choose all that apply. These tags improve catalogue discovery and the learner skills passport.</p></header><div className="skill-check-grid">{recommendedSkillTags.map((skill) => <label key={skill.name} className={hasSkill(skill.name) ? "selected" : ""}><input type="checkbox" checked={hasSkill(skill.name)} onChange={() => toggleSkill(skill.name)} /><span><b>{skill.name}</b><small>{skill.detail}</small></span></label>)}</div><div className="custom-skill-adder"><label><b>Add another skill</b><input value={customSkill} onChange={(event) => setCustomSkill(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addCustomSkill(); } }} placeholder="Type a specialist or discipline-specific skill" /></label><button type="button" onClick={addCustomSkill}>Add skill</button></div>{design.skills.some((item) => item.trim()) && <div className="selected-skill-chips">{design.skills.filter((item) => item.trim()).map((skill, index) => <span key={`${skill}-${index}`}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => toggleSkill(skill)}><X /></button></span>)}</div>}</div>
    </details>

    {!hideSections && <details className="blueprint-accordion section-builder" open={openPanel === "sections"}>
      <summary onClick={(event) => { event.preventDefault(); togglePanel("sections"); }}><span className="blueprint-accordion-icon"><BookOpen /></span><div><b>Course sections</b><small>Organise the learner journey into a clear syllabus.</small></div><span className={`blueprint-accordion-count ${design.sections.length >= 1 && sectionComplete === design.sections.length ? "complete" : "pending"}`}>{sectionComplete}/{design.sections.length} complete</span><ChevronDown /></summary>
      <div className="blueprint-panel-body"><header><p>Each learning block will be placed under one of these sections in the next step.</p><button type="button" onClick={() => onChange((current) => ({ ...current, sections: [...current.sections, { id: crypto.randomUUID(), title: "New section", description: "" }] }))}>Add section</button></header><div className="blueprint-item-list">{design.sections.map((section, index) => <article className="section-card" key={section.id}><header><span>{index + 1}</span><div><b>Section {index + 1}</b><small>{section.title || "Untitled syllabus section"}</small></div><button type="button" className="blueprint-remove" aria-label={`Remove section ${index + 1}`} onClick={() => onChange((current) => ({ ...current, sections: current.sections.filter((item) => item.id !== section.id) }))}><X /> Remove</button></header><div><label><b>Section title</b><input aria-invalid={section.title.trim().length < 3} value={section.title} onChange={(event) => onChange((current) => ({ ...current, sections: current.sections.map((item) => item.id === section.id ? { ...item, title: event.target.value } : item) }))} placeholder="For example, Orientation and foundations" /></label><label><b>Purpose</b><textarea aria-invalid={section.description.trim().length < 10} value={section.description} onChange={(event) => onChange((current) => ({ ...current, sections: current.sections.map((item) => item.id === section.id ? { ...item, description: event.target.value } : item) }))} placeholder="Explain what learners will cover in this section." /></label></div></article>)}</div></div>
    </details>}
  </div>;
}

function sectionVideoPreviewUrl(value: string) {
  try {
    const url = new URL(value); const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let videoId = "";
    if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host.endsWith("youtube.com")) videoId = url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([a-zA-Z0-9_-]{6,})/)?.[1] || "";
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return `https://www.youtube-nocookie.com/embed/${videoId}`;
    if (host === "vimeo.com" || host.endsWith(".vimeo.com")) { const id = url.pathname.match(/\/(\d{6,12})(?:$|\/)/)?.[1]; if (id) return `https://player.vimeo.com/video/${id}`; }
    return /^https:\/\//i.test(value) ? value : "";
  } catch { return ""; }
}


function SectionContentWorkspace({ section, number, outcomes, materials, onAdded, onRemove, onPreview, onEdit }: {
  section: CourseDesign["sections"][number]; number: number; outcomes: CourseDesign["outcomes"]; materials: CourseMaterial[];
  onAdded: (material: CourseMaterial) => void; onRemove: (material: CourseMaterial) => void; onPreview: (material: CourseMaterial) => void; onEdit: (material: CourseMaterial) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null); const [fileTitle, setFileTitle] = useState("");
  const [richTitle, setRichTitle] = useState(""); const [richHtml, setRichHtml] = useState(""); const [pictureUrl, setPictureUrl] = useState(""); const [inlineAssetKeys, setInlineAssetKeys] = useState<string[]>([]);
  const [videoTitle, setVideoTitle] = useState(""); const [videoUrl, setVideoUrl] = useState(""); const [videoTranscript, setVideoTranscript] = useState(""); const [videoDisplayMode, setVideoDisplayMode] = useState<"in_frame" | "new_tab">("in_frame");
  const [busy, setBusy] = useState<"file" | "text" | "video" | "image" | null>(null);
  const outcomeIds = outcomes.map((item) => item.id);
  const baseForm = (mode: string, title: string) => { const body = new FormData(); body.append("mode", mode); body.append("title", title); body.append("source", "Course facilitator"); body.append("license", mode === "video" ? "External video; licence and attribution review required" : "Course-authored or institution-supplied content"); body.append("sectionId", section.id); body.append("sectionTitle", section.title); body.append("unitTitle", section.title); body.append("outcomeIds", outcomeIds.join(",")); return body; };
  const store = async (body: FormData, kind: "file" | "text" | "video") => {
    setBusy(kind);
    try {
      const response = await fetch("/api/content/ingest", { method: "POST", body }); const result = await response.json() as { material?: CourseMaterial; conversionNote?: string; error?: string };
      if (!response.ok || !result.material) throw new Error(result.error ?? "The learning block could not be created.");
      onAdded(result.material); toast.success(`Added to Section ${number}`, { description: result.conversionNote ?? `${result.material.title} is ready for learner preview.` });
      return true;
    } catch (error) { toast.error(error instanceof Error ? error.message : "The learning block could not be created."); return false; }
    finally { setBusy(null); }
  };
  const addFile = async () => {
    if (!file) return toast.error("Choose a file for this section."); const body = baseForm("file", fileTitle.trim() || file.name.replace(/\.[^.]+$/, "")); body.append("file", file);
    if (await store(body, "file")) { setFile(null); setFileTitle(""); }
  };
  const runEditorCommand = (command: string, value?: string) => { editorRef.current?.focus(); document.execCommand(command, false, value); setRichHtml(editorRef.current?.innerHTML ?? ""); };
  const insertEditorHtml = (html: string) => { editorRef.current?.focus(); document.execCommand("insertHTML", false, html); setRichHtml(editorRef.current?.innerHTML ?? ""); };
  const insertEditorLink = () => { const raw = window.prompt("Paste the HTTP or HTTPS link for the selected words:", "https://"); if (!raw) return; try { const url = new URL(raw); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); runEditorCommand("createLink", url.toString()); } catch { toast.error("Use a complete HTTP or HTTPS link."); } };
  const uploadInlinePicture = async (image: File): Promise<void> => {
    if (!image.type.startsWith("image/")) { toast.error("Choose a PNG, JPEG, WebP or other browser-readable image."); return; }
    setBusy("image");
    try {
      const body = new FormData(); body.append("file", image); const response = await fetch("/api/uploads", { method: "POST", body }); const result = await response.json() as { key?: string; name?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "The picture could not be uploaded.");
      const source = `/api/course-materials?key=${encodeURIComponent(result.key)}`; const safeAlt = (result.name || image.name || "Learning illustration").replace(/[<>"']/g, "");
      insertEditorHtml(`<figure class="media-center"><img class="media-large" src="${source}" alt="${safeAlt}"><figcaption>${safeAlt}</figcaption></figure>`); setInlineAssetKeys((items) => [...new Set([...items, result.key!])]);
      toast.success("Picture inserted", { description: "Add or edit its caption in the lesson before saving." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The picture could not be uploaded."); }
    finally { setBusy(null); }
  };
  const handleEditorPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const pictures = Array.from(event.clipboardData.items).filter((item) => item.kind === "file" && item.type.startsWith("image/")).map((item) => item.getAsFile()).filter((item): item is File => Boolean(item));
    if (!pictures.length) return; event.preventDefault(); void pictures.reduce((promise, image) => promise.then(() => uploadInlinePicture(image)), Promise.resolve());
  };
  const insertPictureLink = () => {
    try { const parsed = new URL(pictureUrl); if (parsed.protocol !== "https:") throw new Error(); const safeUrl = parsed.toString().replace(/"/g, "&quot;"); insertEditorHtml(`<figure><img src="${safeUrl}" alt="Learning diagram or picture"><figcaption>Learning diagram or picture</figcaption></figure>`); setPictureUrl(""); }
    catch { toast.error("Use a complete HTTPS image address."); }
  };
  const addRichText = async () => {
    const html = editorRef.current?.innerHTML.trim() || richHtml.trim(); const readable = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
    if (readable.length < 20 && !/<img\b/i.test(html)) return toast.error("Paste or write the section lesson before adding it.");
    const body = baseForm("text", richTitle.trim() || `${section.title} lesson`); body.append("text", html); body.append("inputFormat", "html"); body.append("inlineAssetKeys", inlineAssetKeys.join(","));
    if (await store(body, "text")) { setRichTitle(""); setRichHtml(""); setInlineAssetKeys([]); if (editorRef.current) editorRef.current.innerHTML = ""; }
  };
  const addVideo = async () => {
    if (!sectionVideoPreviewUrl(videoUrl)) return toast.error("Paste a complete HTTPS YouTube, Vimeo or public video link.");
    const body = baseForm("video", videoTitle.trim() || `${section.title} supporting video`); body.append("url", videoUrl); body.append("transcript", videoTranscript); body.append("estimatedMinutes", "10"); body.append("displayMode", videoDisplayMode);
    if (await store(body, "video")) { setVideoTitle(""); setVideoUrl(""); setVideoTranscript(""); setVideoDisplayMode("in_frame"); }
  };
  const previewUrl = sectionVideoPreviewUrl(videoUrl);
  const sameTitles = new Map<string, number>();
  for (const material of materials) {
    const key = lessonTitleKey(material);
    if (key) sameTitles.set(key, (sameTitles.get(key) ?? 0) + 1);
  }
  const repeatedTitles = [...sameTitles.values()].some(count => count > 1);
  const seenTitles = new Map<string, number>();
  return <details id={`content-section-${section.id}`} className="section-content-workspace" open={number === 1}><summary><span>{number}</span><div><b>{section.title}</b><small>{materials.length} learning block{materials.length === 1 ? "" : "s"} currently assigned</small></div><ChevronDown /></summary><div className="section-content-workspace-body"><p>{section.description}</p><div className="section-content-tool-grid">
    <section><header><Upload /><div><b>Upload learning material</b><span>Document, slide, image, audio or video</span></div></header><label>Display title<input value={fileTitle} onChange={(event) => setFileTitle(event.target.value)} placeholder="Optional—file name is used by default" /></label><label className="section-file-drop"><FileText /><b>{file?.name || "Choose a file"}</b><span>PDF · PPT/PPTX · DOCX · scanned documents · image · audio · video · 25 MB maximum</span><input type="file" accept=".pdf,.doc,.docx,.txt,.md,.html,.htm,.rtf,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.webp,.mp3,.wav,.mp4,.webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label><button disabled={!file || Boolean(busy)} onClick={() => void addFile()}>{busy === "file" ? "Uploading…" : "Upload into this section"}</button></section>
    <section className="section-rich-text-tool"><header><Pencil /><div><b>Paste or write rich lesson text</b><span>Supports headings, lists, tables, pictures and diagrams</span></div></header><label>Lesson title<input value={richTitle} onChange={(event) => setRichTitle(event.target.value)} placeholder={`${section.title} lesson`} /></label><div className="rich-editor-toolbar" aria-label="Rich text formatting"><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("bold")}><b>B</b></button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("italic")}><i>I</i></button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "h2")}>H2</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "h3")}>H3</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertUnorderedList")}>• List</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={insertEditorLink}>🔗 Link</button><label><FileText /> Picture<input type="file" accept="image/*" onChange={(event) => { const image = event.target.files?.[0]; if (image) void uploadInlinePicture(image); event.currentTarget.value = ""; }} /></label></div><div ref={editorRef} className="section-rich-editor" contentEditable suppressContentEditableWarning onInput={(event) => setRichHtml(event.currentTarget.innerHTML)} onPaste={handleEditorPaste} data-placeholder="Paste the lesson here. You may paste pictures or diagrams directly from the clipboard." /><div className="picture-link-row"><input type="url" value={pictureUrl} onChange={(event) => setPictureUrl(event.target.value)} placeholder="Or paste an HTTPS diagram/picture address" /><button type="button" disabled={!pictureUrl || busy === "image"} onClick={insertPictureLink}>Insert picture</button></div><small className="editor-guidance"><ShieldCheck /> Images are retained with the lesson; add meaningful captions and alternative text for accessibility.</small><button disabled={Boolean(busy)} onClick={() => void addRichText()}>{busy === "text" ? "Building lesson…" : "Add rich lesson to this section"}</button></section>
    <section><header><Video /><div><b>Embed a teaching video</b><span>Paste the link and review it in-frame</span></div></header><label>Video title<input value={videoTitle} onChange={(event) => setVideoTitle(event.target.value)} placeholder="Learner-facing video title" /></label><label>Video link<input type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://youtube.com/watch?v=…" /></label><label>How should learners open the video?<select value={videoDisplayMode} onChange={(event) => setVideoDisplayMode(event.target.value as "in_frame" | "new_tab")}><option value="in_frame">Play inside the course frame</option><option value="new_tab">Open in a new browser tab</option></select></label>{previewUrl && videoDisplayMode === "in_frame" && <iframe className="section-video-preview" src={previewUrl} title={`${section.title} video preview`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" />}{previewUrl && videoDisplayMode === "new_tab" && <a className="section-video-external-preview" href={videoUrl} target="_blank" rel="noreferrer"><Video /> Preview video in a new tab</a>}<label>Reviewed transcript (recommended)<textarea value={videoTranscript} onChange={(event) => setVideoTranscript(event.target.value)} placeholder="Paste or type the transcript. A published transcript is required for the accessibility check." /></label><button disabled={!previewUrl || Boolean(busy)} onClick={() => void addVideo()}>{busy === "video" ? "Embedding…" : "Add video to this section"}</button></section>
  </div>{materials.length > 0 && <div className="section-current-materials"><b>Content already in this section</b>{repeatedTitles && <p className="studio-repeated-lesson-note">Some lessons in this section share a title. Preview each copy and keep the one with the material and activity you need.</p>}{materials.map((material) => {
    const titleKey=lessonTitleKey(material), count=sameTitles.get(titleKey)??0;
    const position=(seenTitles.get(titleKey)??0)+1;
    seenTitles.set(titleKey,position);
    return <article key={material.id ?? material.title}><span>{material.kind}</span><div><b>{material.title}</b><small>{material.estimatedMinutes ?? 5} min · {courseAuthorSource(material.source)}{count>1&&` · Same title, ${position} of ${count}`}</small></div><div className="section-material-actions"><button type="button" onClick={() => onPreview(material)}><Eye /> Preview</button><button type="button" onClick={() => onEdit(material)}><Pencil /> Edit</button><button type="button" className="danger" onClick={() => onRemove(material)}>Remove</button></div></article>;})}</div>}</div></details>;
}

function FacilitatorStudio({ email, query, setQuery }: { email: string; query: string, setQuery: (value: string) => void }) {
  type Material = CourseMaterial;
  type StudioDraft = { id: number; code: string; title: string; discipline: string; description: string; design: CourseDesign; materials: Material[]; activities: CourseActivity[]; assessmentModes: string[]; assessmentConfig: { passMark?: number; attempts?: string; questions?: AssessmentQuestion[]; questionFiles?: AssessmentSourceFile[]; wholeCourse?: WholeCourseAssessment }; gateRequired: boolean; questionLimit: number; certificateEnabled: boolean; status: string; createdByEmail: string; canEdit?:boolean; canDelete?:boolean; versionNumber: number; updatedAt?: string; reviewComment?: string | null; reviewedAt?: string | null };
  const [step, setStep] = useState<StudioStepId>("details");
  const [issueDestination,setIssueDestination] = useState<StudioIssueAction | null>(null);
  const [portfolioOpen, setPortfolioOpen] = useState(true);
  const [workspaceView, setWorkspaceView] = useState<"start" | "editor" | "create" | "courses" | "help">("start");
  const [newCoursePurpose, setNewCoursePurpose] = useState<CourseAuthoringPurpose>("course");
  const [privateCpd, setPrivateCpd] = useState(false);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [courseFilter, setCourseFilter] = useState<"attention" | "all" | "review" | "active">("attention");
  const [authoringMethod, setAuthoringMethod] = useState<"manual" | "ai">("manual");
  const [aiReviewRequest, setAiReviewRequest] = useState<AiStudioReviewRequest | null>(null);
  const [redesignRequest, setRedesignRequest] = useState(0);
  const [aiBackupBusy, setAiBackupBusy] = useState(false);
  const [aiRecoveryRefresh, setAiRecoveryRefresh] = useState(0);
  const [aiApplied, setAiApplied] = useState<{ blocks: number; activities: number; questions: number; saved: boolean } | null>(null);
  const [aiJourney, setAiJourney] = useState<AiJourney | null>(null);
  const [aiJourneyLoadedKey, setAiJourneyLoadedKey] = useState<string | null>(null);
  const [aiEditorReady, setAiEditorReady] = useState(false);
  const [aiAgentResume, setAiAgentResume] = useState<AiAgentResumeRequest | null>(null);
  const aiReviewSequence = useRef(0);
  const aiAgentSequence = useRef(0);
  const journeyKey = `ucc-ai-journey:${email.trim().toLowerCase()}`;
  useEffect(() => { try { const saved=sessionStorage.getItem(journeyKey);setAiJourney(saved?readAiJourney(JSON.parse(saved)):null); } catch { setAiJourney(null); } setAiJourneyLoadedKey(journeyKey); }, [journeyKey]);
  useEffect(() => { if(aiJourneyLoadedKey!==journeyKey)return;try { if(aiJourney)sessionStorage.setItem(journeyKey,JSON.stringify(aiJourney));else sessionStorage.removeItem(journeyKey); } catch { /* Saved AI proposals remain available from the server. */ } }, [aiJourney,aiJourneyLoadedKey,journeyKey]);
  const updateAiJourney = useCallback((event:AiJourneyEvent) => setAiJourney(current=>({...current,...event,outlineApproved:event.outlineApproved ?? (event.jobId && event.jobId !== current?.jobId ? false : current?.outlineApproved)})),[]);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [description, setDescription] = useState("");
  const [discipline, setDiscipline] = useState("Interdisciplinary");
  const [design, setDesign] = useState<CourseDesign>(() => defaultCourseDesign());
  const [certificateAssetUploading, setCertificateAssetUploading] = useState<"partner_logo" | "partner_signature" | null>(null);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [revisionId, setRevisionId] = useState<number | null>(null);
  const [draftVersion, setDraftVersion] = useState(1);
  const [draftStatus, setDraftStatus] = useState("new");
  const [courseCodeConflict, setCourseCodeConflict] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<StudioDraft[]>([]);
  const [componentCatalogue, setComponentCatalogue] = useState<StudioDraft[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [type, setType] = useState("All");
  const [previewResource, setPreviewResource] = useState<LearningResource | null>(null);
  const [onlineResources, setOnlineResources] = useState<LearningResource[]>([]);
  const [resourceSearched, setResourceSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [youtubeSearchUrl, setYoutubeSearchUrl] = useState("https://www.youtube.com/results");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [resourceTranscript, setResourceTranscript] = useState("");
  const [transcriptLanguage, setTranscriptLanguage] = useState("English");
  const [transcriptFileName, setTranscriptFileName] = useState("");
  const [transcriptSource, setTranscriptSource] = useState("");
  const [publishTranscript, setPublishTranscript] = useState(true);
  const [extractingTranscript, setExtractingTranscript] = useState(false);
  const [files, setFiles] = useState<{ name: string; size: string; type: string }[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [contentMode, setContentMode] = useState<"text" | "file" | "url">("text");
  const [contentTitle, setContentTitle] = useState("");
  const [contentText, setContentText] = useState("");
  const [contentUrl, setContentUrl] = useState("");
  const [contentFile, setContentFile] = useState<File | null>(null);
  const [contentFormat, setContentFormat] = useState<"text" | "html">("text");
  const [contentEmbedOnly, setContentEmbedOnly] = useState(false);
  const [contentSectionId, setContentSectionId] = useState("section-1");
  const [contentUnitTitle, setContentUnitTitle] = useState("Learning unit");
  const [contentOutcomeIds, setContentOutcomeIds] = useState<string[]>(["outcome-1"]);
  const [contentSource, setContentSource] = useState("Course author");
  const [contentLicense, setContentLicense] = useState("Course-authored content");
  const [importingContent, setImportingContent] = useState(false);
  const [courseActivities, setCourseActivities] = useState<CourseActivity[]>([]);
  const [studioUndo,setStudioUndo] = useState<Array<{ snapshot:StudioAiSnapshot; draftId:number|null; revisionId:number|null; version:number; status:string }>>([]);
  const [activityKind, setActivityKind] = useState<"none" | "colab" | "virtual_lab">("none");
  const [activityTitle, setActivityTitle] = useState("Guided virtual practical");
  const [activityInstructions, setActivityInstructions] = useState("Complete every guided stage, record observations and submit the practical report for facilitator assessment.");
  const [activityGradingTiming, setActivityGradingTiming] = useState<CourseActivity["gradingTiming"]>("delayed");
  const [activityAttempts, setActivityAttempts] = useState(2);
  const [activitySectionId, setActivitySectionId] = useState("section-1");
  const [activityGradingMode, setActivityGradingMode] = useState<"facilitator" | "ai_auto" | "ai_luna" | "ai_terra">("ai_auto");
  const [activityMaxMark, setActivityMaxMark] = useState(100);
  const [activityDueAt, setActivityDueAt] = useState("");
  const [activityRubric, setActivityRubric] = useState("Assess completion, accuracy, interpretation, documentation and reflection.");
  const [activityTemplateUrl, setActivityTemplateUrl] = useState("");
  const [activityNotebook, setActivityNotebook] = useState<File | null>(null);
  const [activityDiscipline, setActivityDiscipline] = useState<LabDiscipline | "All">("All");
  const [selectedPracticalId, setSelectedPracticalId] = useState(virtualPracticals[0]?.id ?? "");
  const [previewPractical, setPreviewPractical] = useState<VirtualPractical | null>(null);
  const [previewedPracticalIds, setPreviewedPracticalIds] = useState<string[]>([]);
  const [addingActivity, setAddingActivity] = useState(false);
  const [assessmentModes, setAssessmentModes] = useState(["Objective quiz"]);
  const [gateRequired, setGateRequired] = useState(true);
  const [passMark, setPassMark] = useState(FINAL_ASSESSMENT_PASS_MARK);
  const [attempts, setAttempts] = useState("3");
  const [questionFiles, setQuestionFiles] = useState<AssessmentSourceFile[]>([]);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [questionType, setQuestionType] = useState("Multiple choice");
  const [videoAnswerFormat, setVideoAnswerFormat] = useState<"choice" | "written">("choice");
  const [assessmentAiOpen, setAssessmentAiOpen] = useState(false);
  const [wholeAssessmentOpen, setWholeAssessmentOpen] = useState(false);
  const [wholeAssessment, setWholeAssessment] = useState<WholeCourseAssessment>();
  const [assessmentLessonId, setAssessmentLessonId] = useState("");
  const [questionGradingMode, setQuestionGradingMode] = useState<"rule" | "ai_auto" | "ai_luna" | "ai_terra">("rule");
  const [questionResponseEntryMode, setQuestionResponseEntryMode] = useState<ResponseEntryMode>("either");
  const [whiteboardEnabled, setWhiteboardEnabled] = useState(false);
  const [questionPrompt, setQuestionPrompt] = useState("");
  const [questionOptions, setQuestionOptions] = useState(["", "", "", ""]);
  const [correctOptionIndex, setCorrectOptionIndex] = useState<number | null>(null);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [pairRows, setPairRows] = useState<PairItem[]>([{ left: "", right: "", image: "" }, { left: "", right: "", image: "" }]);
  const [questionLimit, setQuestionLimit] = useState(MAX_ASSESSMENT_BANK_SIZE);
  const [certificateEnabled, setCertificateEnabled] = useState(true);
  const [questionVideoUrl, setQuestionVideoUrl] = useState("");
  const [videoMode, setVideoMode] = useState<"whole" | "part" | "pause">("part");
  const [videoStart, setVideoStart] = useState(0);
  const [videoEnd, setVideoEnd] = useState(30);
  const [questionPoints, setQuestionPoints] = useState(1);
  const [questionOutcomeIds, setQuestionOutcomeIds] = useState<string[]>(["outcome-1"]);
  const [markingScheme, setMarkingScheme] = useState("");
  const [essayResponseFormat, setEssayResponseFormat] = useState<"typed" | "upload">("typed");
  const [feedbackCorrect, setFeedbackCorrect] = useState("Well done. You have demonstrated the required understanding.");
  const [feedbackIncorrect, setFeedbackIncorrect] = useState("Review the relevant learning material and try again.");
  const [learnerAdvice, setLearnerAdvice] = useState("Focus on the key concept, compare it with the examples, and use the feedback before your next attempt.");
  const [saving, setSaving] = useState(false);
  const [learnerPreviewOpen, setLearnerPreviewOpen] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);
  const [materialEdit, setMaterialEdit] = useState<{ index: number; material: Material; gradingNotes?: string[] } | null>(null);
  const [activityReview, setActivityReview] = useState<LessonActivityReviewItem | null>(null);
  const [accessibilityReview, setAccessibilityReview] = useState<ReturnType<typeof accessibilityReviewItems>[number] | null>(null);
  const [materialActivityEnabled, setMaterialActivityEnabled] = useState(false);
  const [materialActivityEdit, setMaterialActivityEdit] = useState<CourseActivity | null>(null);
  const materialEditorRef = useRef<HTMLDivElement>(null);
  const [materialPictureUrl, setMaterialPictureUrl] = useState("");
  const [materialMediaSelected, setMaterialMediaSelected] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState<AssessmentQuestion | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [loadingIllustrativeCourse, setLoadingIllustrativeCourse] = useState(false);
  const [illustrativeTemplateLoaded, setIllustrativeTemplateLoaded] = useState(false);
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [importingManual, setImportingManual] = useState(false);
  const [manualImportInfo, setManualImportInfo] = useState("");
  const refreshDrafts = useCallback(async (): Promise<StudioDraft[]> => {
    setLoadingDrafts(true);
    try {
      const response = await fetchCourseCatalogue(); const result = await response.json() as { courses?: StudioDraft[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Course drafts could not be loaded.");
      const allCourses = result.courses ?? [];
      setDrafts(allCourses.filter((course) => course.createdByEmail === email || course.canEdit));
      setComponentCatalogue(allCourses.filter((course) => course.status === "active"));
      return allCourses;
    } catch (error) { toast.error(error instanceof Error ? error.message : "Course drafts could not be loaded."); return []; }
    finally { setLoadingDrafts(false); }
  }, [email]);
  useEffect(() => { void refreshDrafts(); }, [refreshDrafts]);
  const loadIllustrativeCourse = async () => {
    setLoadingIllustrativeCourse(true);
    try {
      await preserveWorkingCopy();
      const origin = window.location.origin;
      const fallbackAssets: IllustrativeTemplateAssets = {
        casePack: { name: "Applied-Data-Literacy-Case-Pack.pdf", size: 0, type: "application/pdf", publicUrl: `${origin}/examples/Applied-Data-Literacy-Case-Pack.pdf` },
        capstoneBrief: { name: "Applied-Data-Literacy-Capstone-Brief.docx", size: 0, type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", publicUrl: `${origin}/examples/Applied-Data-Literacy-Capstone-Brief.docx` },
        notebook: { name: "Applied-Data-Literacy-Colab-Notebook.ipynb", size: 0, type: "application/x-ipynb+json", publicUrl: `${origin}/examples/Applied-Data-Literacy-Colab-Notebook.ipynb` },
        questionBank: { name: "Applied-Data-Literacy-Question-Bank.csv", size: 0, type: "text/csv", publicUrl: `${origin}/examples/Applied-Data-Literacy-Question-Bank.csv` },
      };
      let assets = fallbackAssets;
      try {
        const response = await fetch("/api/course-templates/illustrative", { method: "POST" });
        const result = await response.json() as { assets?: IllustrativeTemplateAssets; error?: string };
        if (response.ok && result.assets) assets = result.assets;
        else toast.info("Example files will use their bundled copies", { description: result.error ?? "The course itself is still ready to explore." });
      } catch {
        toast.info("Example files will use their bundled copies", { description: "The course itself is still ready to explore." });
      }

      const example = buildIllustrativeCourseTemplate(origin, assets);
      setAiEditorReady(false);setAiApplied(null);
      setDraftId(null); setRevisionId(null); setDraftVersion(1); setDraftStatus("new"); setCourseCode(example.code); setCourseTitle(example.title); setDiscipline(example.discipline); setDescription(example.description);
      setActivityKind("none"); setDesign(example.design); setMaterials(example.materials); setCourseActivities(applyRequiredActivityPolicy(example.materials, example.activities)); setAssessmentModes(example.assessmentModes);
      setGateRequired(example.gateRequired); setQuestionLimit(example.questionLimit); setCertificateEnabled(example.certificateEnabled); setPassMark(FINAL_ASSESSMENT_PASS_MARK); setAttempts(example.assessmentConfig.attempts); setQuestions(example.assessmentConfig.questions.map((question) => ({ ...question, previewed: false, approved: false }))); setQuestionFiles(example.assessmentConfig.questionFiles); setWholeAssessment(undefined);
      setContentSectionId(example.design.sections[0]?.id ?? "section-1"); setContentOutcomeIds(example.design.outcomes[0]?.id ? [example.design.outcomes[0].id] : []); setQuestionOutcomeIds(example.design.outcomes[0]?.id ? [example.design.outcomes[0].id] : []);
      setStep("details"); setPortfolioOpen(false); setLearnerPreviewOpen(false); setIllustrativeTemplateLoaded(true); setWorkspaceView("editor");
      toast.success("Complete illustrative course loaded", { description: "All six stages are filled. Explore, preview and adapt this unsaved copy before saving it as your own draft." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The current working copy could not be saved.");
    } finally {
      setLoadingIllustrativeCourse(false);
    }
  };
  const createCourseFromManual = async () => {
    if (!manualFile) return toast.error("Choose a course manual first.");
    setImportingManual(true);
    try {
      await preserveWorkingCopy();
      const body = new FormData(); body.append("file", manualFile);
      const response = await fetch("/api/course-design/from-manual", { method: "POST", body });
      const result = await response.json() as { draft?: Omit<StudioDraft, "id" | "status" | "createdByEmail" | "versionNumber">; extraction?: { fileName?: string; wordCount?: number; conversionNote?: string; usedAiExtraction?: boolean }; warning?: string; error?: string };
      if (!response.ok || !result.draft) throw new Error(result.error ?? "The course manual could not be converted.");
      const draft = result.draft;
      setAiEditorReady(false);setAiApplied(null);
      setDraftId(null); setRevisionId(null); setDraftVersion(1); setDraftStatus("new"); setCourseCode(draft.code); setCourseTitle(draft.title); setDiscipline(draft.discipline); setDescription(draft.description);
      setDesign({ ...draft.design, enrolmentMode: "open" }); setMaterials(draft.materials); setCourseActivities(applyRequiredActivityPolicy(draft.materials, draft.activities)); setAssessmentModes(draft.assessmentModes);
      setGateRequired(draft.gateRequired); setQuestionLimit(draft.questionLimit); setCertificateEnabled(draft.certificateEnabled); setPassMark(FINAL_ASSESSMENT_PASS_MARK); setWholeAssessment(undefined); setAttempts(draft.assessmentConfig?.attempts ?? "2"); setQuestions((draft.assessmentConfig?.questions ?? []).map((question) => ({ ...question, previewed: question.previewed ?? false, approved: question.approved ?? false }))); setQuestionFiles(draft.assessmentConfig?.questionFiles ?? []);
      setContentSectionId(draft.design.sections[0]?.id ?? "section-1"); setContentOutcomeIds(draft.design.outcomes[0]?.id ? [draft.design.outcomes[0].id] : []); setQuestionOutcomeIds(draft.design.outcomes[0]?.id ? [draft.design.outcomes[0].id] : []);
      setStep("details"); setPortfolioOpen(false); setLearnerPreviewOpen(false); setIllustrativeTemplateLoaded(false); setAuthoringMethod("manual"); setWorkspaceView("editor");
      setManualImportInfo(`${result.extraction?.fileName ?? manualFile.name} · ${(result.extraction?.wordCount ?? 0).toLocaleString()} words extracted${result.extraction?.usedAiExtraction ? " · scanned/image content recovered with AI" : ""}. ${result.warning ?? "Review every generated field before submission."}`);
      toast.success("Editable course draft generated", { description: "Review every stage and complete the side checks before saving or submitting." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The course manual could not be converted."); }
    finally { setImportingManual(false); }
  };
  const studioSnapshot = (): StudioAiSnapshot => ({ title:courseTitle,code:courseCode,discipline,description,design,materials,activities:courseActivities,assessmentModes,assessmentConfig:{passMark,attempts,questions:questions as unknown as Array<Record<string,unknown>>,questionFiles,wholeCourse:wholeAssessment},gateRequired,questionLimit,certificateEnabled });
  const rememberStudio = () => setStudioUndo(items=>[...items.slice(-9),{snapshot:structuredClone(studioSnapshot()),draftId,revisionId,version:draftVersion,status:draftStatus}]);
  const restoreSnapshot = (snapshot:StudioAiSnapshot) => {
    setCourseCode(snapshot.code);setCourseTitle(snapshot.title);setDiscipline(snapshot.discipline);setDescription(snapshot.description);setDesign(snapshot.design);setMaterials(snapshot.materials);setCourseActivities(applyRequiredActivityPolicy(snapshot.materials,snapshot.activities));setAssessmentModes(snapshot.assessmentModes);setPassMark(snapshot.assessmentConfig.passMark);setAttempts(snapshot.assessmentConfig.attempts);setQuestions(snapshot.assessmentConfig.questions as unknown as AssessmentQuestion[]);setQuestionFiles(snapshot.assessmentConfig.questionFiles as AssessmentSourceFile[]);setWholeAssessment(snapshot.assessmentConfig.wholeCourse);setGateRequired(snapshot.gateRequired);setQuestionLimit(snapshot.questionLimit);setCertificateEnabled(snapshot.certificateEnabled);
  };
  const undoStudioChange = () => { const previous=studioUndo.at(-1);if(!previous)return;restoreSnapshot(previous.snapshot);setDraftId(previous.draftId);setRevisionId(previous.revisionId);setDraftVersion(previous.version);setDraftStatus(previous.status);setStudioUndo(items=>items.slice(0,-1));setAiApplied(null);setAiEditorReady(false);setAiJourney(current=>current?.phase==="applied"?{...current,phase:"lessons"}:current);toast.success("Previous studio state restored. Save the draft when ready."); };
  const applyAiProposal = async (draft:CourseAiProposal["draft"],meta:CourseAiMeta,saveAfterApply = false) => {
    if (meta.targetCourseCode) {
      assertRedesignTarget(meta.targetCourseCode, courseCode);
      assertRedesignOutline(draft.design, design);
      if ((draftStatus === "active" && !revisionId) || draftStatus === "pending_review") throw new Error("Open an editable draft or controlled revision before applying this redesign.");
    }
    if (saveAfterApply && draftStatus === "active" && !revisionId) throw new Error("Open a controlled revision before saving changes to an active course.");
    const current=studioSnapshot();
    const preserve=meta.mode==="improve"||hasExistingStudioWork(current as unknown as Record<string,unknown>,Boolean(draftId||revisionId));
    const inferredPurpose = current.design.authoringPurpose ?? draft.design.authoringPurpose;
    const proposedAward = draft.design.certificate.awardType;
    const awardType = inferredPurpose === "workplace" ? current.design.certificate.awardType
      : isCpdAward(proposedAward) || proposedAward === "attendance" ? proposedAward
      : current.design.certificate.awardType;
    const next:StudioAiSnapshot=preserve?mergeAiDraft(current,draft,meta.selection,{replaceLessons:meta.replaceLessons}):{
      ...draft,
      code: aiJourney?.separate ? `UCC-AI-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : draft.code,
      design:{...draft.design,authoringPurpose:inferredPurpose ?? (isCpdAward(awardType) ? "cpd" : undefined),initialAudience:current.design.initialAudience ?? draft.design.initialAudience,priceGhs:current.design.priceGhs,certificateFeeGhs:current.design.certificateFeeGhs,certificate:{...current.design.certificate,awardType,cpdHours:isCpdAward(awardType) ? draft.design.expectedHours : current.design.certificate.cpdHours},delivery:current.design.delivery,assurance:current.design.assurance},
      assessmentModes:current.assessmentModes,gateRequired:current.gateRequired,certificateEnabled:current.certificateEnabled,
      questionLimit:Math.max(current.questionLimit,draft.assessmentConfig.questions.length),
      assessmentConfig:{...draft.assessmentConfig,passMark:current.assessmentConfig.passMark,attempts:current.assessmentConfig.attempts,questionFiles:current.assessmentConfig.questionFiles,questions:draft.assessmentConfig.questions.map(q=>({...q,approved:false,previewed:false}))},
    };
    if (next.assessmentConfig.questions.length > MAX_ASSESSMENT_BANK_SIZE && next.assessmentConfig.questions.length > current.assessmentConfig.questions.length) throw new Error("The question bank can hold 100 items. Deselect some proposed questions or remove unused drafts first.");
    const nextJourney:AiJourney={...(aiJourney||{}),phase:"applied",jobId:meta.jobId,mode:meta.mode,title:next.title,separate:aiJourney?.separate ?? !preserve,courseId:draftId,revisionId};
    const previousMaterials = new Map(current.materials.map(material => [material.id, material]));
    const revisedBlocks = preserve ? next.materials.filter(material => {
      const previous = previousMaterials.get(material.id);
      return previous && JSON.stringify(previous) !== JSON.stringify(material);
    }).length : 0;
    const nextApplied={blocks:revisedBlocks+Math.max(0,next.materials.length-(preserve?current.materials.length:0)),activities:Math.max(0,next.activities.length-(preserve?current.activities.length:0)),questions:Math.max(0,next.assessmentConfig.questions.length-(preserve?current.assessmentConfig.questions.length:0)),saved:false};
    const copy={courseTitle:next.title,courseCode:next.code,description:next.description,discipline:next.discipline,design:next.design,materials:next.materials,courseActivities:next.activities,assessmentModes:next.assessmentModes,questions:next.assessmentConfig.questions,questionFiles:next.assessmentConfig.questionFiles,wholeAssessment:next.assessmentConfig.wholeCourse,gateRequired:next.gateRequired,questionLimit:next.questionLimit,certificateEnabled:next.certificateEnabled,passMark:next.assessmentConfig.passMark,attempts:next.assessmentConfig.attempts,draftId,revisionId,draftVersion,draftStatus,aiJourney:nextJourney,aiApplied:nextApplied};
    try {
      const response=await fetch("/api/delivery",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"recovery",key:`ai-applied:${crypto.randomUUID()}`,value:copy})});
      if (!response.ok) throw new Error();
      setAiRecoveryRefresh(value=>value+1);
    } catch { toast.warning("A recovery copy could not be saved. Save the course draft before leaving this page."); }
    rememberStudio();restoreSnapshot(next);setAiJourney(nextJourney);setAiEditorReady(true);setAiApplied(nextApplied);
    setContentSectionId(next.design.sections[0]?.id||"section-1");setAuthoringMethod("ai");setLearnerPreviewOpen(false);setIllustrativeTemplateLoaded(false);
    if(meta.suggestions[0]){setQuery(meta.suggestions[0].openResourceQuery);setYoutubeSearchUrl(meta.suggestions[0].youtubeSearchUrl);}
    setWorkspaceView("editor");setStep("content");
    return saveAfterApply ? await saveCourse("draft",{snapshot:next,journey:nextJourney}) : false;
  };
  const hydrateStudioCourse = (editable: StudioDraft, originalStatus = editable.status) => {
    setActivityReview(null);
    setStudioUndo([]);
    setCourseCodeConflict(null);
    setWorkspaceView("editor");
    setAiApplied(null);
    setAiEditorReady(false);
    const hydratedDesign = editable.design ?? defaultCourseDesign();
    const editablePolicy = !["active", "pending_review"].includes(editable.status);
    const hydratedActivities = editablePolicy ? applyRequiredActivityPolicy(editable.materials ?? [], editable.activities) : editable.activities ?? [];
    const firstSection = hydratedDesign.sections?.[0];
    const firstOutcome = hydratedDesign.outcomes?.[0];
    setDraftId(editable.id); setDraftVersion(editable.versionNumber || 1); setDraftStatus(editable.status || "draft");
    setCourseCode(editable.code ?? ""); setCourseTitle(editable.title ?? ""); setDiscipline(editable.discipline ?? "Interdisciplinary"); setDescription(editable.description ?? "");
    setActivityKind("none"); setDesign(hydratedDesign); setMaterials(editable.materials ?? []); setCourseActivities(hydratedActivities); setAssessmentModes(editable.assessmentModes ?? []);
    setGateRequired(editable.gateRequired !== false); setQuestionLimit(editable.questionLimit ?? 10); setCertificateEnabled(editable.certificateEnabled !== false);
    setPassMark(editablePolicy ? FINAL_ASSESSMENT_PASS_MARK : editable.assessmentConfig?.passMark ?? 60); setAttempts(editable.assessmentConfig?.attempts ?? "3");
    setQuestions((editable.assessmentConfig?.questions ?? []).map((question) => ({ ...question, previewed: question.previewed ?? (originalStatus === "active"), approved: question.approved ?? (originalStatus === "active") })));
    setQuestionFiles(editable.assessmentConfig?.questionFiles ?? []);setWholeAssessment(editable.assessmentConfig?.wholeCourse);
    setContentSectionId(firstSection?.id ?? "section-1"); setActivitySectionId(firstSection?.id ?? "section-1"); setContentUnitTitle(firstSection?.title || "Learning unit");
    setContentOutcomeIds(firstOutcome?.id ? [firstOutcome.id] : []); setQuestionOutcomeIds(firstOutcome?.id ? [firstOutcome.id] : []);
    setMaterialEdit(null); setMaterialActivityEdit(null); setMaterialActivityEnabled(false); setPreviewMaterial(null); setPreviewQuestion(null); setEditingQuestionId(null);
    setStep("details"); setPortfolioOpen(false); setLearnerPreviewOpen(false); setIllustrativeTemplateLoaded(false); setAuthoringMethod("manual");
    requestAnimationFrame(() => document.getElementById("course-studio-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const loadDraft = async (course: StudioDraft) => {
    setRevisionId(null);
    hydrateStudioCourse(course, course.status);
    setWorkspaceView("editor");
    if (course.status === "active") toast.info("Published course loaded into all six stages", { description: "The live version is read-only. Choose Controlled revision to prepare an amendment. Only an administrator can unpublish it." });
    else toast.success(`Loaded version ${course.versionNumber}`, { description: "All six stages were populated from the saved course record and are ready for editing." });
  };
  const openControlledRevision = async (course: StudioDraft) => {
    hydrateStudioCourse(course, "active"); setRevisionId(null);
    try {
      const response = await fetch("/api/courses/revisions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ courseId: course.id }) });
      const result = await response.json() as { revision?: StudioDraft & { id: number; courseId: number; revisionNumber: number }; error?: string };
      if (!response.ok || !result.revision) throw new Error(result.error ?? "A controlled revision could not be opened.");
      if (result.revision.status === "pending_review") { toast.info("This revision is awaiting a committee decision record", { description: "The published course remains visible in all six stages, but the submitted revision is locked until it is returned or applied." }); return; }
      const editable = { ...course, ...result.revision, id: course.id, versionNumber: result.revision.revisionNumber, status: result.revision.status } as StudioDraft;
      setRevisionId(result.revision.id); hydrateStudioCourse(editable, "active");
      toast.success(`Controlled revision ${result.revision.revisionNumber} opened`, { description: "All six stages are populated and editable while the published version remains live." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "A controlled revision could not be opened.", { description: "The published version remains loaded. Contact an administrator if it needs to be unpublished." }); }
  };

  const importCourseContent = async () => {
    if (contentMode === "text" && contentText.trim().length < 20) return toast.error("Enter at least 20 characters of lesson content.");
    if (contentMode === "file" && !contentFile) return toast.error("Choose a document or media file.");
    if (contentMode === "url" && !contentUrl.trim()) return toast.error("Paste a public resource link.");
    const section = design.sections.find((item) => item.id === contentSectionId) ?? design.sections[0];
    setImportingContent(true);
    try {
      const body = new FormData(); body.append("mode", contentMode); body.append("title", contentTitle); body.append("source", contentSource); body.append("license", contentLicense); body.append("sectionId", section?.id ?? "section-1"); body.append("sectionTitle", section?.title ?? "Course content"); body.append("unitTitle", contentUnitTitle); body.append("outcomeIds", contentOutcomeIds.join(","));
      if (contentMode === "text") { body.append("text", contentText); body.append("inputFormat", contentFormat); }
      if (contentMode === "file" && contentFile) body.append("file", contentFile);
      if (contentMode === "url") { body.append("url", contentUrl); body.append("embedOnly", String(contentEmbedOnly)); }
      const response = await fetch("/api/content/ingest", { method: "POST", body }); const result = await response.json() as { material?: Material; conversionNote?: string; error?: string };
      if (!response.ok || !result.material) throw new Error(result.error ?? "The learning block could not be created.");
      setMaterials((items) => [...items, result.material!]); setContentTitle(""); setContentText(""); setContentUrl(""); setContentFile(null);
      toast.success("Learning block added", { description: result.conversionNote ?? "Placed in the structured course outline." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The learning block could not be created."); }
    finally { setImportingContent(false); }
  };
  // A saved course ID alone does not prove unsaved AI changes were restored.
  const editorOwnsJourney = aiEditorReady || Boolean(aiJourney?.phase !== "applied" && aiJourney?.courseId && aiJourney.courseId === draftId && (aiJourney.revisionId ?? null) === revisionId);
  const recoveryValue = {courseTitle,courseCode,description,discipline,design,materials,courseActivities,assessmentModes,questions,questionFiles,wholeAssessment,gateRequired,questionLimit,certificateEnabled,passMark,attempts,draftId,revisionId,draftVersion,draftStatus,aiJourney:editorOwnsJourney?aiJourney:null,aiApplied:editorOwnsJourney?aiApplied:null};
  const restoreRecovery = (value: Record<string,unknown>) => { setCourseCodeConflict(null);setCourseTitle(String(value.courseTitle||""));setCourseCode(String(value.courseCode||""));setDescription(String(value.description||""));setDiscipline(String(value.discipline||"Interdisciplinary"));setDesign(value.design as CourseDesign);setMaterials(value.materials as Material[]);setCourseActivities(applyRequiredActivityPolicy(value.materials as Material[], value.courseActivities));setAssessmentModes(value.assessmentModes as string[]);setQuestions(value.questions as AssessmentQuestion[]);setQuestionFiles(value.questionFiles as AssessmentSourceFile[]);setWholeAssessment(value.wholeAssessment as WholeCourseAssessment | undefined);setGateRequired(Boolean(value.gateRequired));setQuestionLimit(Number(value.questionLimit)||10);setCertificateEnabled(Boolean(value.certificateEnabled));setPassMark(FINAL_ASSESSMENT_PASS_MARK);setAttempts(String(value.attempts||"2"));setDraftId(value.draftId?Number(value.draftId):null);setRevisionId(value.revisionId?Number(value.revisionId):null);setDraftVersion(Number(value.draftVersion)||1);setDraftStatus(typeof value.draftStatus==="string"?value.draftStatus:value.draftId?"draft":"new");setPortfolioOpen(false);const restoredJourney=readAiJourney(value.aiJourney);if(restoredJourney)setAiJourney(restoredJourney);const restoredApplied=value.aiApplied && typeof value.aiApplied==="object" && !Array.isArray(value.aiApplied)?value.aiApplied as Record<string,unknown>:null;setAiApplied(restoredJourney && restoredApplied?{blocks:Number(restoredApplied.blocks)||0,activities:Number(restoredApplied.activities)||0,questions:Number(restoredApplied.questions)||0,saved:restoredApplied.saved===true}:null);setAiEditorReady(Boolean(restoredJourney)); };
  const approvedQuestions = questionsForAssessment({ questions, wholeCourse: wholeAssessment }, questionLimit);
  const randomizedAssessment = assuranceEnabled(design.assurance) && design.assurance.randomizeQuestions;
  const assessmentLesson = materials.find(material => material.id === assessmentLessonId) ?? materials[0];
  const choiceQuestion = questionType === "Multiple choice" || questionType === "Video question" && videoAnswerFormat === "choice";
  const writtenQuestion = ["Short answer", "Essay", "Scenario response", "Oral defence prompt", "Evidence upload prompt", "Practical assignment"].includes(questionType) || questionType === "Video question" && videoAnswerFormat === "written";
  const quality = evaluateCourseQuality({ title: courseTitle, description, design, materials, activities: applyRequiredActivityPolicy(materials, courseActivities), assessmentConfig: { passMark, attempts, questions, wholeCourse: wholeAssessment, progressionPolicy: REQUIRED_ACTIVITY_POLICY }, questionCount: approvedQuestions.length });
  const courseReviewItems = useMemo(() => drafts.map(course => {
    if (!["draft", "rejected"].includes(course.status)) return { course, missing: [] as string[], needsAttention: false, resume: "review" as StudioStepId };
    const approved=questionsForAssessment(course.assessmentConfig ?? {},course.questionLimit || 10);
    const assessmentConfig=course.assessmentConfig;
    const checks=evaluateCourseQuality({title:course.title,description:course.description,design:course.design || defaultCourseDesign(),materials:course.materials || [],activities:course.activities || [],assessmentConfig,questionCount:approved.length});
    const issues = checks.checks.filter(check => !check.passed);
    const missing = issues.map(check => check.label);
    const stages = new Set(issues.map(check => studioIssueAction("review", check.label, check.id, course.design?.credentialStructure === "broader").stage));
    const order: StudioStepId[] = ["details", "outcomes", "content", "activities", "assessment"];
    const resume = order.find(stage => stages.has(stage)) || "review";
    // Every saved draft remains in the review list until submitted, even if
    // the quality checks pass, because the six studio stages may still need work.
    return {course,missing,needsAttention:true,resume};
  }), [drafts]);
  const coursesNeedingAttention=courseReviewItems.filter(item=>item.needsAttention).length;
  const visibleCourseItems=courseReviewItems.filter(({course,needsAttention})=>courseFilter === "all" || courseFilter === "attention" && needsAttention || courseFilter === "review" && course.status === "pending_review" || courseFilter === "active" && course.status === "active");
  const sectionIds = new Set(design.sections.map((section) => section.id));
  const mappedOutcomeIds = new Set(materials.flatMap((material) => material.outcomeIds ?? []));
  const isBroaderCredential = design.credentialStructure === "broader";
  const certificateValidation = validateCertificateConfiguration(design.certificate);
  const uploadCertificateAsset = async (file: File, assetType: "partner_logo" | "partner_signature") => {
    setCertificateAssetUploading(assetType);
    try {
      const body = new FormData(); body.append("assetType", assetType); body.append("file", file);
      const response = await fetch("/api/certificate-branding", { method: "POST", body });
      const result = await response.json() as { key?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "The certificate image could not be saved.");
      setDesign((current) => ({ ...current, certificate: { ...current.certificate, [assetType === "partner_logo" ? "partnerLogoKey" : "partnerSignatureKey"]: result.key! } }));
      toast.success(assetType === "partner_logo" ? "Partner logo saved" : "Partner signature saved");
    } catch (error) { toast.error(error instanceof Error ? error.message : "The certificate image could not be saved."); }
    finally { setCertificateAssetUploading(null); }
  };
  const selectedComponentCourses = design.componentCredentialCodes.map((code) => componentCatalogue.find((course) => course.code.toUpperCase() === code.toUpperCase())).filter((course): course is StudioDraft => Boolean(course));
  const mappedBroaderOutcomeIds = new Set(design.componentOutcomeMappings.filter((mapping) => design.componentCredentialCodes.includes(mapping.componentCourseCode)).map((mapping) => mapping.broaderOutcomeId));
  const accessibilityItems = accessibilityReviewItems(materials,design.sections);
  const contentIsAccessible = isBroaderCredential ? selectedComponentCourses.length >= 2 : materials.length > 0 && accessibilityItems.length === 0;
  const practicalActivities = courseActivities.filter((activity) => activity.kind !== "inline");
  const lessonActivityIssues = lessonActivityReviewItems(materials, courseActivities);
  const activityConfigurationValid = practicalActivities.every((activity) => Boolean(activity.title.trim() && activity.instructions.trim() && activity.rubric?.trim() && activity.passMark >= 1 && activity.passMark <= 100 && activity.attemptsAllowed >= 1));
  const eligibleComponentCourses = componentCatalogue.filter((course) => course.status === "active" && course.code.toUpperCase() !== courseCode.trim().toUpperCase() && course.design.credentialStructure !== "broader");
  const changeCredentialStructure = (next: CourseDesign["credentialStructure"]) => {
    if (next === design.credentialStructure) return;
    if (next === "broader" && (materials.length > 0 || courseActivities.length > 0 || questions.length > 0 || questionFiles.length > 0)) {
      const confirmed = window.confirm("A broader credential consolidates existing approved component microcredentials instead of duplicating their content, activities or question banks. Switching will clear this draft's own learning blocks, activities and assessment items. Continue?");
      if (!confirmed) return;
      setMaterials([]); setCourseActivities([]); setQuestions([]);setWholeAssessment(undefined); setQuestionFiles([]); setAssessmentModes([]);
    }
    setDesign((current) => ({ ...current, credentialStructure: next, componentCredentialCodes: next === "broader" ? current.componentCredentialCodes : [], componentOutcomeMappings: next === "broader" ? current.componentOutcomeMappings : [], broaderCredentialCode: "", broaderCredentialTitle: "", broaderCredentialRequiredCodes: [] }));
  };
  const toggleComponentCredential = (code: string) => setDesign((current) => {
    const exists = current.componentCredentialCodes.includes(code);
    const componentCredentialCodes = exists ? current.componentCredentialCodes.filter((item) => item !== code) : [...current.componentCredentialCodes, code];
    const componentOutcomeMappings = exists ? current.componentOutcomeMappings.filter((mapping) => mapping.componentCourseCode !== code) : current.componentOutcomeMappings;
    return { ...current, componentCredentialCodes, componentOutcomeMappings };
  });
  const toggleComponentOutcomeMapping = (broaderOutcomeId: string, componentCourseCode: string, componentOutcomeId: string) => setDesign((current) => {
    const existing = current.componentOutcomeMappings.find((mapping) => mapping.broaderOutcomeId === broaderOutcomeId && mapping.componentCourseCode === componentCourseCode);
    const currentIds = existing?.componentOutcomeIds ?? [];
    const componentOutcomeIds = currentIds.includes(componentOutcomeId) ? currentIds.filter((id) => id !== componentOutcomeId) : [...currentIds, componentOutcomeId];
    const others = current.componentOutcomeMappings.filter((mapping) => !(mapping.broaderOutcomeId === broaderOutcomeId && mapping.componentCourseCode === componentCourseCode));
    return { ...current, componentOutcomeMappings: componentOutcomeIds.length ? [...others, { broaderOutcomeId, componentCourseCode, componentOutcomeIds }] : others };
  });
  const studioSteps: { id: StudioStepId; number: number; label: string; description: string; guidance: string; checks: { label: string; passed: boolean; detail: string; qualityId?: string }[] }[] = [
    {
      id: "details", number: 1, label: "Blueprint", description: "Offer, audience and delivery", guidance: "Position the course clearly before you build curriculum or assessment.", checks: [
        { label: "Course identity", passed: courseTitle.trim().length >= 8 && courseCode.trim().length >= 3 && Boolean(discipline), detail: "Add a specific title, unique code and discipline." },
        { label: "Learner-facing description", passed: description.trim().length >= 80, detail: "Explain the value and evidence in at least 80 characters." },
        { label: "Audience and entry guidance", passed: design.intendedAudience.trim().length >= 20 && design.prerequisites.trim().length >= 10, detail: "State who the offer serves and what they need before starting." },
        { label: "Delivery and accessibility", passed: design.expectedHours >= 1 && Boolean(design.language.trim()) && design.accessibilityStatement.trim().length >= 20, detail: "Confirm workload, language and the accessibility commitment." },
        { label: "Programme governance record", passed: Boolean(design.programmeInitiationSource && design.originatingUnit.trim().length >= 2 && design.programmeHome.trim().length >= 2), detail: "Record the initiation source, originating unit and programme home. This information documents the approved programme record; it does not create a separate approval workflow." },
      ],
    },
    {
      id: "outcomes", number: 2, label: "Outcomes", description: "Purpose, evidence and sections", guidance: "Write measurable outcomes, select skills and organise the syllabus.", checks: [
        { label: "Course objectives", passed: design.objectives.length >= 2 && design.objectives.every((objective) => objective.trim().length >= 10), detail: "Provide at least two clear course objectives." },
        { label: "Measurable outcomes", passed: design.outcomes.length >= 2 && design.outcomes.every((outcome) => outcome.statement.trim().length >= 10 && Boolean(outcome.skill) && Boolean(outcome.assessmentMethod)), detail: "Each outcome needs a statement, capability and assessment method." },
        { label: "Skills selected", passed: design.skills.length >= 1, detail: "Select at least one skill tag." },
        { label: isBroaderCredential ? "Component curriculum follows" : "Syllabus sections", passed: isBroaderCredential ? true : design.sections.length >= 1 && design.sections.every((section) => section.title.trim().length >= 3 && section.description.trim().length >= 10), detail: isBroaderCredential ? "Broader credentials inherit the approved section structures of their selected components after outcome mapping." : "Give every section a title and clear purpose." },
      ],
    },
    {
      id: "content", number: 3, label: "Content", description: isBroaderCredential ? "Consolidated component curriculum" : "Lessons, files and alignment", guidance: isBroaderCredential ? "Reuse the approved content of the selected component credentials. Do not rebuild or duplicate their lessons." : "Create readable learning blocks and map every outcome to the curriculum.", checks: isBroaderCredential ? [
        { label: "Existing component credentials", passed: selectedComponentCourses.length >= 2 && selectedComponentCourses.length === design.componentCredentialCodes.length, detail: "Select at least two existing active component credentials. Components must be built and approved first." },
        { label: "Broader outcome coverage", passed: design.outcomes.length > 0 && design.outcomes.every((outcome) => mappedBroaderOutcomeIds.has(outcome.id)), detail: "Map every broader outcome to one or more outcomes in the selected component credentials." },
        { label: "No duplicated curriculum", passed: materials.length === 0, detail: "The broader credential references component content dynamically rather than copying it into a second course." },
        { label: "Component accessibility inherited", passed: contentIsAccessible, detail: "Accessibility status remains with each approved component credential." },
      ] : [
        { label: "Learning sequence", passed: materials.length >= 2, detail: "Add at least two learning blocks." },
        { label: "Section placement", passed: materials.length > 0 && materials.every((material) => Boolean(material.sectionId && sectionIds.has(material.sectionId))), detail: "Place every learning block in a valid course section." },
        { label: "Outcome coverage", passed: design.outcomes.length > 0 && design.outcomes.every((outcome) => mappedOutcomeIds.has(outcome.id)), detail: "Map at least one learning block to every outcome." },
        { label: "Accessible content", passed: contentIsAccessible, detail: "Review every learning block and publish a reviewed transcript for video or audio." },
        { label: "AI teaching notes and alignment", passed: quality.checks.find(check=>check.id === "ai-review")?.passed !== false, detail: "Complete any unfinished teaching notes and confirm their links to outcomes." },
        { label: "Learning activity grading", passed: lessonActivityIssues.length === 0, detail: "Review missing questions, activity links and marking guidance together." },
      ],
    },
    {
      id: "activities", number: 4, label: "Practical tools", description: isBroaderCredential ? "Inherited practical tools" : "Set up Colab and virtual labs", guidance: isBroaderCredential ? "The broader credential references practical tools already available in its components. Add no duplicate practical tools." : "Optionally add Colab or virtual practical experiences. Section learning activities are created only inside Build Content.", checks: isBroaderCredential ? [
        { label: "Component activities inherited", passed: selectedComponentCourses.length >= 2, detail: "Required activities remain attached to their original component credentials and are recognised through component completion." },
        { label: "No duplicate activities", passed: courseActivities.length === 0, detail: "Do not rebuild component activities inside the broader credential." },
      ] : [
        { label: practicalActivities.length ? "Practical tools selected" : "No practical tools included", passed: true, detail: practicalActivities.length ? `${practicalActivities.length} practical ${practicalActivities.length === 1 ? "tool" : "tools"} added.` : "Continue if the course does not include Colab or a virtual practical." },
        { label: "Activity instructions and rubric", passed: activityConfigurationValid, detail: "Every activity needs instructions, a rubric, a valid pass mark and at least one attempt." },
        { label: "Practical activity completion rules", passed: practicalActivities.every((activity) => activity.required && activity.passMark === ACTIVITY_PASS_MARK), detail: "Learners must pass each included practical at 70% to complete its section." },
      ],
    },
    {
      id: "assessment", number: 5, label: "Assessment", description: isBroaderCredential ? "Inherited assessment evidence" : "Questions, feedback and gate", guidance: isBroaderCredential ? "The broader credential recognises assessment already passed in each component credential. Add a separate capstone only if governance requires new integrative evidence." : "Define the scored evidence that proves each learner achieved the outcomes.", checks: isBroaderCredential ? [
        { label: "Component assessments inherited", passed: selectedComponentCourses.length >= 2, detail: "Learners must earn each required component credential, including its assessment and activity requirements." },
        { label: "No duplicate question bank", passed: approvedQuestions.length === 0, detail: "Do not duplicate component assessments in the broader credential." },
        { label: "Broader outcomes evidenced", passed: design.outcomes.length > 0 && design.outcomes.every((outcome) => mappedBroaderOutcomeIds.has(outcome.id)), detail: "Each broader outcome must be supported by mapped component outcomes." },
      ] : [
        { label: "Evidence method selected", passed: !assessmentRequired(design.certificate.awardType) || assessmentModes.length >= 1, detail: "Select at least one assessment mode." },
        { label: "Question previewed and approved", passed: !assessmentRequired(design.certificate.awardType) || (wholeAssessment ? validateAssessmentForPublication({ questions, wholeCourse: wholeAssessment }, questionLimit).valid : approvedQuestions.length >= 1), detail: wholeAssessment ? "Preview and approve every item in the final assessment set." : "Preview and approve at least one valid question before it can enter the learner assessment." },
        { label: "Optional corporate controls", passed: quality.checks.find(check=>check.id==="assurance")?.passed!==false, detail: quality.checks.find(check=>check.id==="assurance")?.detail||"All new corporate controls are optional." },
        { label: "Assessment result release", passed: !assessmentRequired(design.certificate.awardType) || !assessmentReleaseIssue(design.delivery), detail: assessmentReleaseIssue(design.delivery) || "Choose immediate or scheduled result release." },
        { label: "Progression rules", passed: passMark === FINAL_ASSESSMENT_PASS_MARK, detail: "The final assessment pass mark is 80%. Set the number of permitted attempts." },
        { label: "Outcome-linked assessment", passed: !assessmentRequired(design.certificate.awardType) || approvedQuestions.length > 0 && approvedQuestions.every((question) => (question.outcomeIds ?? []).length > 0), detail: "Map every approved assessment question to one or more outcomes." },
      ],
    },
    {
      id: "review", number: 6, label: "Quality & submit", description: "Preview, verify and submit", guidance: "Resolve every quality exception, preview the learner journey and submit a governed version.", checks: quality.checks.map((check) => ({ label: check.label, passed: check.passed, detail: check.detail, qualityId: check.id })),
    },
  ];
  const currentStepIndex = studioSteps.findIndex((item) => item.id === step);
  const currentStudioStep = studioSteps[currentStepIndex] ?? studioSteps[0];
  const stepComplete = (item: (typeof studioSteps)[number]) => item.checks.every((check) => check.passed);
  const completedStudioSteps = studioSteps.filter(stepComplete).length;
  const studioProgress = Math.round((completedStudioSteps / studioSteps.length) * 100);
  const nextStudioStep = studioSteps[currentStepIndex + 1];
  const resources = onlineResources.filter((resource) => type === "All" || resource.type === type);
  const toggleMode = (mode: string) => setAssessmentModes((items) => items.includes(mode) ? items.filter((item) => item !== mode) : [...items, mode]);
  const selectActivityKind = (kind: "none" | "colab" | "virtual_lab") => { setActivityKind(kind); if (kind === "none") return; if (kind === "colab") { setActivityTitle("Guided Colab notebook activity"); setActivityInstructions("Open the notebook in free Google Colab, complete the required code and submit the notebook file or sharing link."); setActivityRubric("Assess correctness, reproducibility, interpretation, code quality and documentation."); } else { setActivityTitle("Guided virtual practical"); setActivityInstructions("Complete every guided stage, record observations and submit the practical report for facilitator assessment."); setActivityRubric("Assess completion, accuracy, interpretation, documentation and reflection."); } };
  const addVirtualActivity = () => {
    const practical = virtualPracticals.find((item) => item.id === selectedPracticalId); if (!practical) return toast.error("Choose a virtual practical.");
    if (courseActivities.some((item) => item.kind === "virtual_lab" && item.practicalId === practical.id)) return toast.error("That virtual practical is already in the programme.");
    const section = design.sections.find((item) => item.id === activitySectionId);
    setCourseActivities((items) => [...items, { id: crypto.randomUUID(), kind: "virtual_lab", title: activityTitle.trim() || practical.title, instructions: activityInstructions.trim() || practical.focus, required: true, passMark: ACTIVITY_PASS_MARK, gradingTiming: activityGradingTiming, attemptsAllowed: activityAttempts, maxMark: activityMaxMark, dueAt: activityDueAt || undefined, rubric: activityRubric.trim(), practicalId: practical.id, discipline: practical.discipline, sectionId: activitySectionId, sectionTitle: section?.title ?? "", gradingMode: activityGradingMode }]);
    toast.success("Virtual practical added to the programme sequence");
  };
  const addColabActivity = async () => {
    if (!activityTitle.trim() || !activityInstructions.trim() || !activityRubric.trim()) return toast.error("Enter the Colab activity title, instructions and rubric.");
    if (!activityNotebook) return toast.error("Upload the facilitator's .ipynb notebook template.");
    if (!activityNotebook.name.toLowerCase().endsWith(".ipynb") || activityNotebook.size > 10 * 1024 * 1024) return toast.error("Choose a valid .ipynb notebook no larger than 10 MB.");
    try { const parsed = JSON.parse(await activityNotebook.text()) as { cells?: unknown[]; nbformat?: number }; if (!Array.isArray(parsed.cells) || !Number.isInteger(parsed.nbformat)) throw new Error(); } catch { return toast.error("The uploaded file is not a readable Jupyter notebook."); }
    if (activityTemplateUrl) { try { const url = new URL(activityTemplateUrl); if (!['github.com','colab.research.google.com'].includes(url.hostname) || (url.hostname === 'github.com' && !url.pathname.toLowerCase().endsWith('.ipynb'))) throw new Error(); } catch { return toast.error("Use a GitHub .ipynb or Google Colab direct-open URL."); } }
    setAddingActivity(true);
    try {
      const body = new FormData(); body.append("file", activityNotebook); const response = await fetch("/api/uploads", { method: "POST", body }); const stored = await response.json() as { key?: string; name?: string; error?: string };
      if (!response.ok || !stored.key || !stored.name) throw new Error(stored.error ?? "The notebook could not be stored.");
      const section = design.sections.find((item) => item.id === activitySectionId);
      setCourseActivities((items) => [...items, { id: crypto.randomUUID(), kind: "colab", title: activityTitle.trim(), instructions: activityInstructions.trim(), required: true, passMark: ACTIVITY_PASS_MARK, gradingTiming: activityGradingTiming, attemptsAllowed: activityAttempts, maxMark: activityMaxMark, dueAt: activityDueAt || undefined, rubric: activityRubric.trim(), notebookKey: stored.key, notebookFileName: stored.name, templateUrl: activityTemplateUrl.trim() || undefined, sectionId: activitySectionId, sectionTitle: section?.title ?? "", gradingMode: activityGradingMode }]);
      setActivityNotebook(null); setActivityTemplateUrl(""); toast.success("Colab activity added to the programme sequence");
    } catch (error) { toast.error(error instanceof Error ? error.message : "The Colab activity could not be added."); }
    finally { setAddingActivity(false); }
  };
  const moveActivity = (index: number, direction: -1 | 1) => setCourseActivities((items) => { const practicalIndexes = items.map((item, itemIndex) => item.kind !== "inline" ? itemIndex : -1).filter((itemIndex) => itemIndex >= 0); const target = index + direction; if (target < 0 || target >= practicalIndexes.length) return items; const next = [...items]; const fromIndex = practicalIndexes[index], toIndex = practicalIndexes[target]; [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]]; return next; });
  const openColabPreview = async (activity: CourseActivity) => {
    const directUrl = (() => {
      if (!activity.templateUrl) return null;
      try {
        const url = new URL(activity.templateUrl);
        if (url.hostname === "colab.research.google.com") return url.toString();
        if (url.hostname === "github.com" && url.pathname.toLowerCase().endsWith(".ipynb")) {
          return `https://colab.research.google.com/github${url.pathname}${url.search}${url.hash}`;
        }
      } catch { /* The URL is validated before the activity is added. */ }
      return null;
    })();

    const colabWindow = window.open("about:blank", "_blank");
    if (!colabWindow) {
      toast.error("Colab could not open", { description: "Allow pop-ups for this UCC platform, then choose Open activity again." });
      return;
    }
    colabWindow.opener = null;
    colabWindow.location.href = directUrl ?? "https://colab.research.google.com/";

    if (directUrl) {
      toast.success("Colab preview opened", { description: "The facilitator-provided notebook is opening in a separate tab." });
      return;
    }
    const notebookSource = activity.notebookKey
      ? `/api/uploads?key=${encodeURIComponent(activity.notebookKey)}`
      : activity.templateUrl;
    if (!notebookSource) {
      toast.error("Notebook template unavailable", { description: "Return to Activities and upload the .ipynb template before testing the preview." });
      return;
    }

    try {
      const response = await fetch(notebookSource);
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(result.error ?? "The notebook template could not be downloaded.");
      }
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = activity.notebookFileName || "ucc-colab-template.ipynb";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1_000);
      toast.success("Colab opened and notebook downloaded", { description: "In the Colab tab, choose File → Upload notebook, then select the downloaded .ipynb file." });
    } catch (error) {
      toast.error("Colab opened, but the notebook could not be downloaded", { description: error instanceof Error ? error.message : "Return to Activities and upload the notebook again." });
    }
  };
  const openProgrammeActivityPreview = (activity: CourseActivity) => {
    if (activity.kind === "colab") {
      void openColabPreview(activity);
      return;
    }
    const practical = virtualPracticals.find((item) => item.id === activity.practicalId);
    if (!practical) {
      toast.error("Virtual practical unavailable", { description: "Return to Activities and select an approved practical before testing the preview." });
      return;
    }
    setPreviewPractical(practical);
  };
  const openResourcePreview = (resource: LearningResource) => { setPreviewResource(resource); setResourceTranscript(resource.transcript ?? ""); setTranscriptLanguage(resource.transcriptLanguage ?? "English"); setTranscriptFileName(""); setTranscriptSource(resource.transcript ? "Supplied transcript" : ""); setPublishTranscript(true); };
  const addResource = (resource: LearningResource) => {
    const transcript = resourceTranscript.trim() || resource.transcript?.trim() || "";
    if (publishTranscript && resource.source.includes("YouTube") && !transcript) return toast.error("Extract, paste or upload a transcript before choosing to publish it with the video.");
    const section = design.sections.find((item) => item.id === contentSectionId) ?? design.sections[0];
    setMaterials((items) => [...items, { id: crypto.randomUUID(), title: resource.title, kind: resource.type, source: resource.source, url: resource.url, externalUrl: resource.externalUrl, sectionId: section?.id, sectionTitle: section?.title, unitTitle: contentUnitTitle, estimatedMinutes: 10, outcomeIds: contentOutcomeIds, accessibilityChecked: false, license: resource.license, transcript: transcript || undefined, transcriptLanguage: transcript ? transcriptLanguage : undefined, transcriptSource: transcript ? transcriptSource || "Facilitator supplied" : undefined, transcriptPublished: Boolean(transcript && publishTranscript) }]);
    setPreviewResource(null); setYoutubeUrl(""); setResourceTranscript(""); setTranscriptFileName(""); setTranscriptSource("");
    toast.success("Approved resource embedded", { description: transcript && publishTranscript ? `${resource.title} and its reviewed transcript were published together.` : `${resource.title} was added without a learner-visible transcript.` });
  };
  const searchOnline = async () => {
    if (query.trim().length < 2) return toast.error("Enter at least two search characters");
    setSearching(true); setResourceSearched(true); setOnlineResources([]);
    try {
      const response = await fetch(`/api/resource-search?q=${encodeURIComponent(query.trim())}`);
      const result = await response.json() as { resources?: LearningResource[]; youtubeSearchUrl?: string; error?: string; errors?: string[] };
      if (!response.ok) throw new Error(result.error ?? "Online search could not be completed.");
      setOnlineResources(result.resources ?? []);
      setYoutubeSearchUrl(result.youtubeSearchUrl ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`);
      if (result.resources?.length) toast.success(`${result.resources.length} specific resources found`, { description: result.errors?.length ? "Some sources were temporarily unavailable." : "Review and approve a result before embedding." });
      else toast.warning("No specific resources found", { description: result.errors?.length ? "Some sources were unavailable. Try again or use different keywords." : "Try different keywords or search in the lesson resource assistant." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Online search could not be completed.");
    } finally { setSearching(false); }
  };
  const previewYoutube = async () => {
    if (!youtubeUrl.trim()) return toast.error("Paste a YouTube video URL");
    try {
      const response = await fetch(`/api/resource-search?youtubeUrl=${encodeURIComponent(youtubeUrl.trim())}`);
      const result = await response.json() as { resource?: LearningResource; error?: string };
      if (!response.ok || !result.resource) throw new Error(result.error ?? "That YouTube video could not be reviewed.");
      openResourcePreview(result.resource);
    } catch (error) { toast.error(error instanceof Error ? error.message : "That YouTube video could not be reviewed."); }
  };
  const handleTranscriptFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(txt|srt|vtt)$/i.test(file.name)) return toast.error("Choose a TXT, SRT or VTT transcript file.");
    if (file.size > 2 * 1024 * 1024) return toast.error("Transcript files must be 2 MB or smaller.");
    try { const text = await file.text(); if (!text.trim()) throw new Error("The transcript file is empty."); setResourceTranscript(text); setTranscriptFileName(file.name); setTranscriptSource(`Imported from ${file.name}`); toast.success("Transcript imported", { description: "Review and correct it before embedding the video." }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "The transcript could not be read."); }
  };
  const extractYoutubeTranscript = async () => {
    if (!previewResource?.externalUrl) return;
    setExtractingTranscript(true);
    try {
      const response = await fetch("/api/youtube-transcript", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ youtubeUrl: previewResource.externalUrl, language: transcriptLanguage }) });
      const result = await response.json() as { transcript?: string; languageCode?: string; source?: string; error?: string };
      if (!response.ok || !result.transcript) throw new Error(result.error ?? "No transcript could be extracted.");
      setResourceTranscript(result.transcript); setTranscriptSource(result.source ?? "YouTube captions"); setTranscriptFileName("");
      toast.success("Transcript extracted for review", { description: `${result.languageCode?.toUpperCase() ?? transcriptLanguage} captions are ready to edit before publishing.` });
    } catch (error) { toast.error(error instanceof Error ? error.message : "No transcript could be extracted."); }
    finally { setExtractingTranscript(false); }
  };
  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const uploaded: { name: string; size: string; type: string }[] = [];
    for (const file of Array.from(fileList)) {
      const section = design.sections.find((item) => item.id === contentSectionId) ?? design.sections[0];
      const body = new FormData(); body.append("mode", "file"); body.append("file", file); body.append("title", file.name.replace(/\.[^.]+$/, "")); body.append("source", contentSource); body.append("license", contentLicense); body.append("sectionId", section?.id ?? "section-1"); body.append("sectionTitle", section?.title ?? "Course content"); body.append("unitTitle", contentUnitTitle); body.append("outcomeIds", contentOutcomeIds.join(","));
      const response = await fetch("/api/content/ingest", { method: "POST", body });
      if (!response.ok) { toast.error(`Could not upload ${file.name}`); continue; }
      const stored = await response.json() as { material?: Material; error?: string };
      if (!stored.material) continue;
      uploaded.push({ name: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} KB`, type: file.type || "file" });
      setMaterials((items) => [...items, stored.material!]);
    }
    if (uploaded.length === 0) return;
    setFiles((items) => [...items, ...uploaded]);
    toast.success(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} added`);
  };
  const handleQuestionFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const uploaded: AssessmentSourceFile[] = [];
    for (const file of Array.from(fileList)) {
      const body = new FormData(); body.append("file", file);
      const response = await fetch("/api/uploads", { method: "POST", body });
      if (!response.ok) { toast.error(`Could not upload ${file.name}`); continue; }
      const stored = await response.json() as { key?: string; name: string; size: number; type: string };
      uploaded.push({ name: stored.name, size: `${Math.max(1, Math.round(stored.size / 1024))} KB`, type: stored.type, key: stored.key });
    }
    if (uploaded.length) { setQuestionFiles((items) => [...items, ...uploaded]); toast.success(`${uploaded.length} question file${uploaded.length === 1 ? "" : "s"} uploaded`); }
  };
  const resetQuestionEditor = () => {
    setEditingQuestionId(null); setQuestionType("Multiple choice"); setVideoAnswerFormat("choice"); setQuestionPrompt(""); setQuestionOptions(["", "", "", ""]); setCorrectOptionIndex(null); setCorrectAnswer("");
    setPairRows([{ left: "", right: "", image: "" }, { left: "", right: "", image: "" }]); setQuestionVideoUrl(""); setVideoMode("part"); setVideoStart(0); setVideoEnd(30);
    setQuestionPoints(1); setQuestionGradingMode("rule"); setQuestionResponseEntryMode("either"); setMarkingScheme(""); setEssayResponseFormat("typed"); setWhiteboardEnabled(false); setFeedbackCorrect("Well done. You have demonstrated the required understanding.");
    setFeedbackIncorrect("Review the relevant learning material and try again."); setLearnerAdvice("Focus on the key concept, compare it with the examples, and use the feedback before your next attempt.");
    setQuestionOutcomeIds(design.outcomes[0]?.id ? [design.outcomes[0].id] : []);
  };
  const jumpToAssessment = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  const startNewQuestion = () => {
    if (questionPrompt.trim() && !window.confirm("Discard the unsaved changes in the question editor and start a new question?")) return;
    resetQuestionEditor();
    jumpToAssessment("question-editor");
    requestAnimationFrame(() => document.getElementById("studio-question-format")?.focus({ preventScroll: true }));
  };
  const moveQuestionInBank = (index: number, direction: -1 | 1) => {
    const destination = index + direction;
    if (destination < 0 || destination >= questions.length) return;
    rememberStudio();
    setQuestions(items => { const next = [...items]; [next[destination], next[index]] = [next[index], next[destination]]; return next; });
  };
  const removeBankQuestion = (id: string) => {
    rememberStudio();
    setQuestions(items => items.filter(item => item.id !== id));
    if (editingQuestionId === id) resetQuestionEditor();
  };
  const addAiAssessmentQuestions = (incoming: AssessmentQuestionRecord[]) => {
    const seen = new Set(questions.map(item => assessmentPromptKey(item.prompt)));
    const additions = incoming.flatMap(question => {
      const prompt = question.prompt?.trim() || "", key = assessmentPromptKey(prompt);
      if (!prompt || seen.has(key)) return [];
      seen.add(key);
      return [{ ...question, prompt, options: question.options ?? [], points: question.points ?? 1, approved: false, previewed: false }];
    });
    if (!additions.length) return toast.info("Those questions are already in the bank.");
    if (questions.length + additions.length > MAX_ASSESSMENT_BANK_SIZE) return toast.error("Select fewer questions to fit in the bank.");
    rememberStudio();
    setQuestions(items => [...items, ...additions]);
    setAssessmentAiOpen(false);
    jumpToAssessment("assessment-bank-heading");
    toast.success(`Added ${additions.length} draft ${additions.length === 1 ? "question" : "questions"}. Preview and approve each one before use.`);
  };
  const openQuestionPreview = (question: AssessmentQuestion) => {
    const reviewed = { ...question, previewed: true };
    setQuestions((items) => items.map((item) => item.id === question.id ? reviewed : item));
    setPreviewQuestion(reviewed);
  };
  const approveQuestionForAssessment = (question: AssessmentQuestion, reviewNext = false) => {
    const issues = validateAssessmentForPublication({questions:[{...question,previewed:true,approved:true}]}).issues;
    if (issues.length) { toast.error(issues[0]); return; }
    const index = questions.findIndex(item => item.id === question.id);
    const remaining = [...questions.slice(index + 1), ...questions.slice(0, Math.max(0, index))].find(item => (!item.approved || !item.previewed) && item.id !== question.id && (!wholeAssessment || wholeAssessment.questionIds.includes(item.id)));
    setQuestions((items) => items.map((item) => item.id === question.id ? { ...item, previewed: true, approved: true } : reviewNext && item.id === remaining?.id ? { ...item, previewed: true } : item));
    setPreviewQuestion(reviewNext && remaining ? { ...remaining, previewed: true } : null);
    const approvedWithQuestion = questionsForAssessment({ questions: questions.map(item => item.id === question.id ? { ...item, approved: true, previewed: true } : item), wholeCourse: wholeAssessment }, questionLimit);
    toast.success("Question approved", { description: randomizedAssessment ? "This question can be drawn from the approved bank." : approvedWithQuestion.some(item => item.id === question.id)
      ? "This question is included in the learner assessment." : "This question is saved in the bank. Reorder the bank or increase the attempt limit to include it." });
  };
  const loadQuestionIntoEditor = (question: AssessmentQuestion) => {
    const options = question.options?.length ? [...question.options] : [];
    setEditingQuestionId(question.id); setQuestionType(question.type); setQuestionPrompt(question.prompt);
    setVideoAnswerFormat(question.type === "Video question" && options.length === 0 ? "written" : "choice");
    setQuestionOptions([...options, ...Array(Math.max(0, 4 - options.length)).fill("")]);
    setCorrectOptionIndex((question.type === "Multiple choice" || question.type === "Video question") ? Math.max(-1, options.findIndex((option) => option === question.correctAnswer)) : null);
    if ((question.type === "Multiple choice" || question.type === "Video question") && options.findIndex((option) => option === question.correctAnswer) < 0) setCorrectOptionIndex(null);
    setCorrectAnswer(question.correctAnswer ?? ""); setPairRows(question.pairs?.length ? question.pairs.map((pair) => ({ ...pair })) : [{ left: "", right: "", image: "" }, { left: "", right: "", image: "" }]);
    setQuestionVideoUrl(question.videoUrl ?? ""); setVideoMode(question.videoMode ?? "part"); setVideoStart(question.videoStart ?? 0); setVideoEnd(question.videoEnd ?? 30);
    setQuestionPoints(question.points || 1); setQuestionGradingMode(question.gradingMode ?? (question.type === "Video question" && !options.length ? "ai_auto" : ["Multiple choice", "True / false", "Fill in", "Matching", "Drag and drop", "Picture matching", "Video question"].includes(question.type) ? "rule" : "ai_auto")); setQuestionOutcomeIds(question.outcomeIds?.length ? question.outcomeIds : (design.outcomes[0]?.id ? [design.outcomes[0].id] : []));
    setMarkingScheme(question.scheme ?? ""); setEssayResponseFormat(question.essayResponseFormat ?? "typed"); setQuestionResponseEntryMode(question.responseEntryMode ?? "either"); setFeedbackCorrect(question.feedbackCorrect ?? ""); setFeedbackIncorrect(question.feedbackIncorrect ?? ""); setLearnerAdvice(question.learnerAdvice ?? ""); setWhiteboardEnabled(Boolean(question.whiteboardEnabled));
    requestAnimationFrame(() => document.getElementById("question-editor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const addQuestion = (previewAfterSave = false) => {
    if (!questionPrompt.trim()) return toast.error("Enter the assessment question");
    if (!editingQuestionId && questions.length >= MAX_ASSESSMENT_BANK_SIZE) return toast.error(`The question bank can hold ${MAX_ASSESSMENT_BANK_SIZE} items.`);
    const usesOptions = choiceQuestion || questionType === "True / false";
    const options = questionType === "True / false" ? ["True", "False"] : choiceQuestion ? questionOptions.map((item) => item.trim()).filter(Boolean) : [];
    const selectedAnswer = choiceQuestion ? (correctOptionIndex === null ? "" : questionOptions[correctOptionIndex]?.trim()) : correctAnswer.trim();
    const usesPairs = ["Matching", "Drag and drop", "Picture matching"].includes(questionType);
    const pairs = pairRows.map((pair) => ({ left: pair.left.trim(), right: pair.right.trim(), image: pair.image?.trim() })).filter((pair) => pair.left && pair.right);
    if (usesOptions && options.length < 2) return toast.error("Add at least two answer options");
    if (choiceQuestion && new Set(options.map(option => option.toLowerCase())).size !== options.length) return toast.error("Make each answer option different.");
    if (usesOptions && !selectedAnswer) return toast.error("Use the button beside an option to select the correct answer");
    if (usesPairs && pairs.length < 2) return toast.error("Add at least two complete matching pairs");
    if (questionType === "Video question" && !questionVideoUrl.trim()) return toast.error("Paste the video link for this question");
    if ((questionType === "Essay" || questionGradingMode !== "rule") && markingScheme.trim().length < 20) return toast.error("Add the scoring criteria and mark allocation before approving this question.");
    const existing = questions.find(item => item.id === editingQuestionId);
    const question: AssessmentQuestion = { essayResponseFormat: questionType === "Essay" ? essayResponseFormat : undefined, assessmentSources: existing?.assessmentSources, videoTranscript: questionType === "Video question" && existing?.videoUrl === questionVideoUrl.trim() && existing?.videoStart === videoStart && existing?.videoEnd === videoEnd ? existing.videoTranscript : undefined, id: editingQuestionId ?? crypto.randomUUID(), type: questionType, prompt: questionPrompt.trim(), options: usesPairs ? [] : options, correctAnswer: selectedAnswer, points: questionPoints, scheme: markingScheme.trim(), feedbackCorrect: feedbackCorrect.trim(), feedbackIncorrect: feedbackIncorrect.trim(), learnerAdvice: learnerAdvice.trim(), outcomeIds: questionOutcomeIds, pairs: usesPairs ? pairs : undefined, videoUrl: questionType === "Video question" ? questionVideoUrl.trim() : undefined, videoMode: questionType === "Video question" ? videoMode : undefined, videoStart: questionType === "Video question" ? videoStart : undefined, videoEnd: questionType === "Video question" ? videoEnd : undefined, whiteboardEnabled, gradingMode: questionGradingMode, responseEntryMode: questionType === "Essay" ? "type" : questionResponseEntryMode, previewed: previewAfterSave, approved: false };
    rememberStudio();
    setQuestions((items) => editingQuestionId ? items.map((item) => item.id === editingQuestionId ? question : item) : [...items, question]);
    const wasEditing = Boolean(editingQuestionId); resetQuestionEditor();
    if (previewAfterSave) setPreviewQuestion(question);
    toast.success(wasEditing ? "Assessment question updated. Review and approve it again." : "Question added to bank. Preview and approve it before assessment use.");
  };
  const extractSuggestedActivity = (html?: string) => {
    if (!html || typeof document === "undefined") return "";
    const container = document.createElement("div"); container.innerHTML = html;
    const text = container.innerText.replace(/\r/g, "").trim();
    const match = text.match(/(?:^|\n)\s*Activity\s*(?:\n|:)\s*([\s\S]+)/i);
    return (match?.[1] ?? "").trim().slice(0, 12000);
  };
  const openMaterialEditor = (material: Material, review?: LessonActivityReviewItem, focusGrading = false) => {
    const index = materials.indexOf(material); if (index < 0) return;
    const materialId = String(material.id ?? `material-${index + 1}`);
    const editableMaterial = { ...material, id: materialId, outcomeIds: [...(material.outcomeIds ?? [])] };
    const existingActivity = review?.activity ?? courseActivities.find((activity) => activity.kind === "inline" && activity.materialId === materialId);
    const suggestedActivity = extractSuggestedActivity(editableMaterial.readableHtml);
    setMaterialPictureUrl("");
    setMaterialMediaSelected(false);
    setMaterialEdit({ index, material: editableMaterial, gradingNotes: review?.reasons ?? (focusGrading ? ["Check the task instructions, criteria and marks before saving the activity."] : undefined) });
    setMaterialActivityEnabled(Boolean(existingActivity || suggestedActivity));
    setMaterialActivityEdit(existingActivity ? { ...existingActivity } : {
      id: `inline-${materialId}`,
      kind: "inline",
      materialId,
      sectionId: editableMaterial.sectionId,
      sectionTitle: editableMaterial.sectionTitle,
      title: `${editableMaterial.title} learning activity`,
      instructions: suggestedActivity || "Complete the learning activity described in this section and submit your evidence.",
      required: true,
      passMark: ACTIVITY_PASS_MARK,
      gradingTiming: "delayed",
      attemptsAllowed: 3,
      maxMark: 100,
      responseType: "long_text",
      responseEntryMode: "either",
      gradingMode: "ai_auto",
      rubric: "",
      correctAnswer: "",
      feedbackCorrect: "Well done. You have met the required standard for this activity.",
      feedbackIncorrect: "The required standard has not yet been met. Use the feedback below and try again if another attempt is available.",
      learnerAdvice: "Use the rubric feedback to improve the specific criteria that did not yet meet the required standard.",
    });
  };
  const removeDraftMaterial = (material: Material) => {
    if (!editableDraft) { toast.info("Open an editable draft or controlled revision to remove a learning block."); return; }
    const index = materials.indexOf(material);
    if (index < 0) return;
    const materialId = material.id ?? `material-${index + 1}`;
    const linked = courseActivities.filter(activity => activity.kind === "inline" && activity.materialId === materialId);
    if (linked.length && !window.confirm(`Remove “${material.title}” and ${linked.length === 1 ? "its linked activity" : "its linked activities"} from this draft? You can undo this before saving.`)) return;
    rememberStudio();
    setMaterials(items => items.filter(item => item !== material));
    if (linked.length) setCourseActivities(items => items.filter(activity => !linked.includes(activity)));
  };
  const applyLessonActivity = (activity: CourseActivity) => {
    rememberStudio();
    setCourseActivities(items => items.some(item => item.id === activity.id)
      ? items.map(item => item.id === activity.id ? activity : item)
      : [...items.filter(item => item.kind !== "inline" || item.materialId !== activity.materialId), activity]);
    setActivityReview(null);
  };
  const syncMaterialEditorHtml = () => {
    const editor = materialEditorRef.current;
    if (!editor) return;
    const clone = editor.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(".editor-selected-media").forEach((node) => node.classList.remove("editor-selected-media"));
    const html = clone.innerHTML;
    setMaterialEdit((current) => current ? { ...current, material: { ...current.material, readableHtml: html } } : current);
  };
  const runMaterialEditorCommand = (command: string, value?: string) => { materialEditorRef.current?.focus(); document.execCommand(command, false, value); syncMaterialEditorHtml(); };
  const insertMaterialEditorHtml = (html: string) => { materialEditorRef.current?.focus(); document.execCommand("insertHTML", false, html); syncMaterialEditorHtml(); };
  const insertMaterialHyperlink = () => { const raw = window.prompt("Paste the HTTP or HTTPS link for the selected words:", "https://"); if (!raw) return; try { const parsed = new URL(raw); if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error(); runMaterialEditorCommand("createLink", parsed.toString()); } catch { toast.error("Use a complete HTTP or HTTPS link."); } };
  const insertMaterialPictureUrl = () => { try { const parsed = new URL(materialPictureUrl); if (parsed.protocol !== "https:") throw new Error(); insertMaterialEditorHtml(`<figure class="media-center"><img class="media-large" src="${parsed.toString().replace(/"/g, "&quot;")}" alt="Learning picture or diagram"><figcaption>Learning picture or diagram</figcaption></figure>`); setMaterialPictureUrl(""); } catch { toast.error("Use a complete HTTPS image address."); } };
  const uploadMaterialPicture = async (image: File) => { if (!image.type.startsWith("image/")) return toast.error("Choose a browser-readable image file."); try { const body = new FormData(); body.append("file", image); const response = await fetch("/api/uploads", { method: "POST", body }); const result = await response.json() as { key?: string; name?: string; error?: string }; if (!response.ok || !result.key) throw new Error(result.error ?? "The picture could not be uploaded."); const source = `/api/course-materials?key=${encodeURIComponent(result.key)}`; const safeAlt = (result.name || image.name || "Learning illustration").replace(/[<>"']/g, ""); insertMaterialEditorHtml(`<figure class="media-center"><img class="media-large" src="${source}" alt="${safeAlt}"><figcaption>${safeAlt}</figcaption></figure>`); setMaterialEdit((current) => current ? { ...current, material: { ...current.material, inlineAssetKeys: [...new Set([...(current.material.inlineAssetKeys ?? []), result.key!])] } } : current); } catch (error) { toast.error(error instanceof Error ? error.message : "The picture could not be uploaded."); } };
  const selectMaterialMedia = (target: EventTarget | null) => {
    const editor = materialEditorRef.current;
    if (!editor || !(target instanceof Element)) return;
    editor.querySelectorAll("figure.editor-selected-media").forEach((node) => node.classList.remove("editor-selected-media"));
    const figure = target.closest("figure");
    if (figure && editor.contains(figure)) { figure.classList.add("editor-selected-media"); setMaterialMediaSelected(true); }
    else setMaterialMediaSelected(false);
  };
  const selectedMaterialFigure = () => materialEditorRef.current?.querySelector("figure.editor-selected-media") as HTMLElement | null;
  const placeSelectedMaterialMedia = (placement: "left" | "center" | "right" | "full") => {
    const figure = selectedMaterialFigure(); if (!figure) return toast.error("Select an image in the lesson first.");
    figure.classList.remove("media-left", "media-center", "media-right", "media-full"); figure.classList.add(`media-${placement}`); syncMaterialEditorHtml();
  };
  const sizeSelectedMaterialMedia = (size: "small" | "medium" | "large" | "full") => {
    const figure = selectedMaterialFigure(); const image = figure?.querySelector("img"); if (!image) return toast.error("Select an image in the lesson first.");
    image.classList.remove("media-small", "media-medium", "media-large", "media-full"); image.classList.add(`media-${size}`); syncMaterialEditorHtml();
  };
  const moveSelectedMaterialMedia = (direction: "up" | "down") => {
    const figure = selectedMaterialFigure(); const parent = figure?.parentElement; if (!figure || !parent) return toast.error("Select an image in the lesson first.");
    if (direction === "up") { const previous = figure.previousElementSibling; if (previous) parent.insertBefore(figure, previous); }
    else { const next = figure.nextElementSibling; if (next) parent.insertBefore(next, figure); }
    syncMaterialEditorHtml();
  };
  const uploadActivityPromptImage = async (image: File) => {
    if (!image.type.startsWith("image/")) return toast.error("Choose a browser-readable image file.");
    try {
      const body = new FormData(); body.append("file", image); const response = await fetch("/api/uploads", { method: "POST", body });
      const result = await response.json() as { key?: string; name?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "The activity image could not be uploaded.");
      const source = `/api/course-materials?key=${encodeURIComponent(result.key)}`; const alt = (result.name || image.name || "Activity illustration").replace(/[<>"']/g, "");
      setMaterialActivityEdit((current) => current ? { ...current, promptImageUrl: source, promptImageAlt: alt, promptImagePlacement: current.promptImagePlacement ?? "above", promptImageSize: current.promptImageSize ?? "medium" } : current);
      setMaterialEdit((current) => current ? { ...current, material: { ...current.material, inlineAssetKeys: [...new Set([...(current.material.inlineAssetKeys ?? []), result.key!])] } } : current);
    } catch (error) { toast.error(error instanceof Error ? error.message : "The activity image could not be uploaded."); }
  };
  const saveMaterialEditor = () => {
    if (!materialEdit) return;
    const title = materialEdit.material.title.trim(); if (!title) return toast.error("Give the learning block a title.");
    if (materialActivityEnabled) {
      if (!materialActivityEdit) return toast.error("Configure the learning activity before saving.");
      if (!materialActivityEdit.title.trim() || !materialActivityEdit.instructions.trim()) return toast.error("Give the learning activity a title and learner instructions.");
      if (["file", "image"].includes(materialActivityEdit.responseType ?? "") && materialActivityEdit.gradingMode === "rule") return toast.error("Choose facilitator or automated rubric grading for uploaded evidence.");
      if (!Number.isFinite(Number(materialActivityEdit.maxMark)) || Number(materialActivityEdit.maxMark) < 1) return toast.error("Set a valid maximum mark for the activity.");
      if (!Number.isFinite(Number(materialActivityEdit.attemptsAllowed)) || Number(materialActivityEdit.attemptsAllowed) < 1) return toast.error("Allow at least one activity attempt.");
      if (materialActivityEdit.gradingMode === "rule" && !materialActivityEdit.interactive && !materialActivityEdit.correctAnswer?.trim()) return toast.error("Rule-based grading requires an approved correct answer.");
      if (["ai_auto", "ai_luna", "ai_terra"].includes(String(materialActivityEdit.gradingMode)) && (materialActivityEdit.rubric?.trim().length ?? 0) < 20) return toast.error("AI grading requires a facilitator-approved rubric with enough detail to apply consistently.");
    }
    rememberStudio();
    const savedMaterial = { ...materialEdit.material, title, suppressEmbeddedActivity: !materialActivityEnabled };
    setMaterials((items) => items.map((item, index) => index === materialEdit.index ? savedMaterial : item));
    setCourseActivities((items) => {
      const withoutCurrent = items.filter((activity) => !(activity.kind === "inline" && activity.materialId === savedMaterial.id));
      if (!materialActivityEnabled || !materialActivityEdit) return withoutCurrent;
      return [...withoutCurrent, { ...materialActivityEdit, required: true, passMark: ACTIVITY_PASS_MARK, materialId: savedMaterial.id, sectionId: savedMaterial.sectionId, sectionTitle: savedMaterial.sectionTitle, title: materialActivityEdit.title.trim(), instructions: materialActivityEdit.instructions.trim(), rubric: materialActivityEdit.rubric?.trim(), correctAnswer: materialActivityEdit.correctAnswer?.trim(), maxMark: Math.max(1, Math.floor(Number(materialActivityEdit.maxMark) || 100)), attemptsAllowed: Math.min(20, Math.max(1, Math.floor(Number(materialActivityEdit.attemptsAllowed) || 1))) }];
    });
    setMaterialEdit(null); setMaterialActivityEdit(null); setMaterialActivityEnabled(false); setMaterialMediaSelected(false);
    toast.success("Learning content and activity updated", { description: materialActivityEnabled ? "The learner activity now has a saved grading, feedback and section-completion rule." : "Preview the block again before submitting the course." });
  };
  const saveCourse = async (submissionMode: "draft" | "review", override?: {snapshot:StudioAiSnapshot;journey:AiJourney}) => {
    if (saving || aiBackupBusy) { toast.info("Please wait for the current action to finish before saving."); return false; }
    const current = override?.snapshot ?? studioSnapshot();
    if (!current.title.trim() || !current.code.trim() || !current.discipline) { toast.error("Course title, code and discipline are required"); return false; }
    if (submissionMode === "review" && completedStudioSteps !== studioSteps.length) { toast.error("Complete all six studio stages before submitting for institutional approval."); return false; }
    setSaving(true);
    try {
      const response = await fetch(revisionId ? "/api/courses/revisions" : "/api/courses", {
        method: revisionId ? "PUT" : draftId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: draftId, revisionId, expectedVersion: draftVersion, submissionMode, code: current.code, title: current.title, discipline: current.discipline, description: current.description, design: current.design, materials: current.materials, activities: applyRequiredActivityPolicy(current.materials, current.activities), assessmentModes:current.assessmentModes, gateRequired:current.gateRequired, questionLimit:current.questionLimit, certificateEnabled:current.certificateEnabled, assessmentConfig: current.assessmentConfig }),
      });
      const result = await response.json() as { error?: string; errorCode?: string; course?: { id: number; status: string; versionNumber: number }; revision?: { id: number; status: string; revisionNumber: number } };
      if (!response.ok && response.status === 409 && result.errorCode === "COURSE_CODE_IN_USE" && !draftId && !revisionId) {
        setCourseCodeConflict(current.code.trim().toUpperCase());
        void refreshDrafts();
        toast.error("This course code is already in use", { description: "Choose a different code or open the saved course using the options at the top of the editor." });
        window.setTimeout(() => document.getElementById("course-code-conflict")?.scrollIntoView({behavior:"smooth",block:"center"}), 200);
        return false;
      }
      if (!response.ok) throw new Error(result.error ?? "Could not save the course draft.");
      setCourseCodeConflict(null);
      if (result.course) { setDraftId(result.course.id); setDraftVersion(result.course.versionNumber); setDraftStatus(result.course.status); }
      if (result.revision) { setRevisionId(result.revision.id); setDraftVersion(result.revision.revisionNumber); setDraftStatus(result.revision.status); }
      await refreshDrafts();setStudioUndo([]);setAiApplied(current=>current?{...current,saved:true}:null);
      if (override) {
        setAiJourney({...override.journey,phase:"saved",courseId:result.course?.id ?? draftId,revisionId:result.revision?.id ?? revisionId,title:current.title});
      } else if (aiJourney && ((aiEditorReady && aiJourney.phase === "applied") || (aiJourney.phase !== "applied" && draftId !== null && aiJourney.courseId === draftId && (aiJourney.revisionId ?? null) === revisionId))) {
        setAiJourney(journey=>journey?{...journey,phase:submissionMode === "review" ? "submitted" : "saved",courseId:result.course?.id ?? draftId,revisionId:result.revision?.id ?? revisionId,title:current.title}:journey);
      }
      toast.success(submissionMode === "review" ? "Submitted for institutional approval" : revisionId ? "Revision saved" : "Draft saved", { description: submissionMode === "review" ? `${current.title} is now locked while the formal committee decision is processed. Once decided, an authorised officer records the decision in Course review & publishing. The currently published course remains live until an approved amendment is recorded.` : `Version ${result.course?.versionNumber ?? result.revision?.revisionNumber ?? draftVersion} is safely stored.` });
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the course draft.");
      return false;
    } finally {
      setSaving(false);
    }
  };
  const startNewCourse = (purpose: CourseAuthoringPurpose = "course", employeesOnly = false) => {
    setActivityReview(null);
    setStudioUndo([]);
    setCourseCodeConflict(null);
    setAiApplied(null);
    setAiEditorReady(false);
    const nextDesign = courseDesignForPurpose(purpose, employeesOnly); setActivityKind("none"); setDraftId(null); setRevisionId(null); setDraftVersion(1); setDraftStatus("new"); setCourseTitle(""); setCourseCode(""); setDescription(""); setDiscipline("Interdisciplinary"); setDesign(nextDesign); setMaterials([]); setCourseActivities([]); setQuestions([]);setWholeAssessment(undefined); setQuestionFiles([]); setAssessmentModes(["Objective quiz"]); setGateRequired(true); setQuestionLimit(MAX_ASSESSMENT_BANK_SIZE); setCertificateEnabled(purpose !== "workplace"); setPassMark(FINAL_ASSESSMENT_PASS_MARK); setAttempts("3"); setContentSectionId(nextDesign.sections[0].id); setActivitySectionId(nextDesign.sections[0].id); setContentOutcomeIds([nextDesign.outcomes[0].id]); setQuestionOutcomeIds([nextDesign.outcomes[0].id]); setStep("details"); setPortfolioOpen(false); setIllustrativeTemplateLoaded(false); setAuthoringMethod("manual");
  };

  const removeCourseFromStudio = (course: StudioDraft) => {
    setDrafts(items => items.filter(item => item.id !== course.id));
    setAiRecoveryRefresh(value => value + 1);
    setStudioUndo(items => items.filter(item => item.draftId !== course.id));
    if (aiJourney?.courseId === course.id) setAiJourney(null);
    if (draftId === course.id) {
      startNewCourse();
      setLearnerPreviewOpen(false);
      setPortfolioOpen(true);
      setWorkspaceView("courses");
    }
    toast.success("Course draft deleted");
  };

  // Preserve the open editor before switching to an unrelated AI proposal.
  const preserveWorkingCopy = async () => {
    if (!hasExistingStudioWork(studioSnapshot() as unknown as Record<string,unknown>, Boolean(draftId || revisionId))) return;
    const response = await fetch("/api/delivery", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"recovery",key:`before-ai-start:${crypto.randomUUID()}`,value:recoveryValue})});
    if (!response.ok) throw new Error("The current working copy could not be saved. Save your course draft and try again.");
    setAiRecoveryRefresh(value => value + 1);
  };
  const openConflictingCourse = async () => {
    if (!courseCodeConflict || aiBackupBusy || saving) return;
    const course = drafts.find(item => item.code.trim().toUpperCase() === courseCodeConflict);
    if (!course) { toast.error("This course is not available in your saved courses. Choose another code for the current work."); return; }
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      await loadDraft(course);
      setAiJourney({phase:"saved",courseId:course.id,revisionId:null,title:course.title}); setAiEditorReady(true);
      toast.info("The saved course is open", {description:"Your previous work is available under Restore a saved working copy."});
    } catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed."); }
    finally { setAiBackupBusy(false); }
  };
  const openSavedCourseForReview = async (course: StudioDraft) => {
    if (aiBackupBusy || saving) return;
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      await loadDraft(course);
      setStep(course.status === "active" ? "details" : courseReviewItems.find(item => item.course.id === course.id)?.resume ?? "review");
    } catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed."); }
    finally { setAiBackupBusy(false); }
  };
  const openSavedRevision = async (course: StudioDraft) => {
    if (aiBackupBusy || saving) return;
    setAiBackupBusy(true);
    try { await preserveWorkingCopy(); await openControlledRevision(course); }
    catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed."); }
    finally { setAiBackupBusy(false); }
  };
  const startManualCourse = async (purpose: CourseAuthoringPurpose = "course", employeesOnly = false) => {
    if (aiBackupBusy || saving) return;
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      startNewCourse(purpose, employeesOnly); setWorkspaceView("editor");
      setIssueDestination(studioIssueAction("details", "Course identity"));
    }
    catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed."); }
    finally { setAiBackupBusy(false); }
  };
  const reviewAiJob = (job: SavedCourseAiJob) => {
    if (!job.proposal) return;
    setWorkspaceView("create");
    setAiJourney(current=>({...(current||{}),phase:job.proposal?.stage === "outline" ? "outline" : "lessons",jobId:job.id,mode:job.mode,title:job.proposal?.draft.title,outlineApproved:Boolean(job.outlineApproved || (current?.jobId === job.id && current.outlineApproved))}));
    setAiReviewRequest({token:++aiReviewSequence.current,id:job.id,proposal:job.proposal});
  };
  const startSeparateAiCourse = async (job?: SavedCourseAiJob, purpose: CourseAuthoringPurpose = "course", employeesOnly = false) => {
    if (aiBackupBusy) return;
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      const previous = {snapshot:structuredClone(studioSnapshot()),draftId,revisionId,version:draftVersion,status:draftStatus};
      const offering = job?.proposal?.draft.design;
      const chosenPurpose = offering?.authoringPurpose ?? purpose;
      const restricted = employeesOnly || offering?.initialAudience === "private";
      startNewCourse(chosenPurpose, restricted); setStudioUndo([previous]); setAuthoringMethod("ai");setWorkspaceView("create");setAiJourney({phase:"describe",separate:true,purpose:chosenPurpose,employeesOnly:restricted,courseId:null,revisionId:null});setAiEditorReady(true);
      if (job) reviewAiJob(job);
      else openAiArea();
    } catch (error) { toast.error(error instanceof Error?error.message:"The current working copy could not be saved."); }
    finally { setAiBackupBusy(false); }
  };
  const openAiArea = (area: "agent" | "brief" | "requests" = "agent") => {
    setAuthoringMethod("ai"); setWorkspaceView("create");
    requestAnimationFrame(() => {
      const target = document.getElementById(area === "requests" ? "ai-saved-requests" : area === "brief" ? "ai-course-brief" : "course-agent-title");
      if (target instanceof HTMLDetailsElement) target.open = true;
      target?.scrollIntoView({behavior:"smooth",block:"start"});
      if(area === "agent")document.getElementById("course-agent-message")?.focus({preventScroll:true});
    });
  };
  const startCourseRedesign = (courseId: number | null, openRevisionId: number | null, title: string) => {
    setAiJourney({phase:"brief",mode:"improve",separate:false,courseId,revisionId:openRevisionId,title});
    setAiEditorReady(true);setRedesignRequest(value=>value+1);openAiArea("brief");
  };
  const reviewSavedAiProposal = async (job: SavedCourseAiJob) => {
    const target = job.proposal?.targetCourseCode;
    if (target && (!draftId || target.trim().toUpperCase() !== courseCode.trim().toUpperCase())) {
      const course = drafts.find(item => item.code.trim().toUpperCase() === target.trim().toUpperCase());
      if (!course) { toast.error(`Open ${target} from Saved courses before reviewing its redesign.`); return; }
      if (course.status === "active" || course.status === "pending_review") {
        setWorkspaceView("courses");setCourseFilter(course.status === "active" ? "active" : "review");
        toast.info(course.status === "active" ? "Open a controlled revision before reviewing this redesign." : "This course is awaiting academic review and cannot be edited yet.");return;
      }
      setAiBackupBusy(true);
      try { await preserveWorkingCopy(); await loadDraft(course); }
      catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed.");return; }
      finally { setAiBackupBusy(false); }
      setAiJourney({phase:"lessons",mode:"improve",separate:false,courseId:course.id,revisionId:null,title:course.title,jobId:job.id,outlineApproved:true});
    } else {
      if (target && ((draftStatus === "active" && !revisionId) || draftStatus === "pending_review")) { toast.info("Open an editable draft or controlled revision before reviewing this redesign.");return; }
      setAiJourney({phase:job.proposal?.stage === "outline"?"outline":"lessons",separate:!hasExistingStudioWork(studioSnapshot() as unknown as Record<string,unknown>,Boolean(draftId||revisionId)),courseId:draftId,revisionId});
    }
    setAiEditorReady(true);setAuthoringMethod("ai");reviewAiJob(job);
  };
  const openSavedCourseForRedesign = async (course: StudioDraft) => {
    if (aiBackupBusy || saving) return;
    setAiBackupBusy(true);
    try { await preserveWorkingCopy(); await loadDraft(course); startCourseRedesign(course.id,null,course.title); }
    catch (error) { toast.error(error instanceof Error ? error.message : "The working copy could not be saved. The editor was not changed."); }
    finally { setAiBackupBusy(false); }
  };
  const restoreWorkingCopy = async (value: Record<string,unknown>) => {
    if (aiBackupBusy) return;
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      const previous = {snapshot:structuredClone(studioSnapshot()),draftId,revisionId,version:draftVersion,status:draftStatus};
      restoreRecovery(value); setStudioUndo([previous]); setStep("details");
      toast.success("Working copy restored. Save the draft when ready.");
    } catch (error) { toast.error(error instanceof Error?error.message:"The current working copy could not be saved."); }
    finally { setAiBackupBusy(false); }
  };
  const showStudioStage = (next: StudioStepId) => {
    setWorkspaceView("editor"); setStep(next);
    requestAnimationFrame(() => document.querySelector(".studio-current-stage")?.scrollIntoView({behavior:"smooth",block:"start"}));
  };
  const saveAccessibilityReview = (change: {accessibilityChecked:boolean;transcript?:string;transcriptPublished?:boolean}) => {
    if (!accessibilityReview) return;
    const {index,material}=accessibilityReview;
    if (materials[index] !== material) { setAccessibilityReview(null);toast.error("This learning block changed. Open its accessibility review again.");return; }
    rememberStudio();
    setMaterials(items=>items.map((item,itemIndex)=>itemIndex===index?{...item,...change}:item));
    setAccessibilityReview(null);
    toast.success("Accessibility review updated",{description:"Select Save draft to keep this change in the course."});
  };
  const activityIssuesForCheck = (check: { label: string; qualityId?: string }) => {
    if (isBroaderCredential) return [];
    if (check.label === "Learning activity grading" || check.qualityId === "activities") return lessonActivityIssues;
    if (check.qualityId === "lesson-questions") return lessonActivityIssues.filter(item => item.activity.interactive || item.activity.passMark !== ACTIVITY_PASS_MARK || !item.activity.required);
    return [];
  };
  const reviewLessonActivity = (item: LessonActivityReviewItem) => {
    if (!editableDraft) { toast.info("Open an editable draft or controlled revision to fix the activity."); return; }
    setWorkspaceView("editor");
    if (step !== "review") setStep("content");
    if (item.lesson && (item.editor === "marking" || item.editor === "lab")) openMaterialEditor(item.lesson, item);
    else setActivityReview(item);
  };
  const openSavedActivityMarking = (activity: CourseActivity) => {
    if (activity.kind !== "inline") { setStep("activities"); setIssueDestination({stage:"activities",selector:".programme-activity-sequence",label:"Review practical settings"}); return; }
    const lesson = activity.materialId ? materials.find(material => material.id === activity.materialId) : undefined;
    const pending = lessonActivityIssues.find(item => item.activity.id === activity.id);
    reviewLessonActivity(pending ? { ...pending, activity } : { activity, lesson, reasons: [], editor: !lesson ? "unlinked" : activity.lti ? "connected" : activity.interactive ? "assessment" : "marking" });
  };
  const navigateStudioIssue = (source: StudioStepId, check: { label: string; qualityId?: string }) => {
    if (activityIssuesForCheck(check).length) {
      setWorkspaceView("editor"); setStep("review");
      setIssueDestination({stage:"review",selector:"#studio-marking-review",label:"Review activities and assessments"});
      return;
    }
    let action = studioIssueAction(source, check.label, check.qualityId, isBroaderCredential);
    if (check.qualityId === "identity" && courseTitle.trim().length >= 8 && description.trim().length < 80) action = { ...action, selector: "#studio-course-description" };
    if (source === "details" && check.label === "Delivery and accessibility" && !design.language.trim()) action = { ...action, selector: "#studio-course-identity" };
    setWorkspaceView("editor"); setStep(action.stage);
    if (action.material === "accessibility") {
      if (accessibilityItems[0]) { setAccessibilityReview(accessibilityItems[0]); return; }
      if (!design.accessibilityStatement.trim()) { setStep("details");setIssueDestination({stage:"details",selector:"#studio-accessibility-commitment",label:"Complete accessibility commitment"});return; }
    }
    if (action.material) {
      const candidate = materials.find(material => action.material === "development" ? material.developmentPending || material.alignmentConfirmed === false
        : !material.sectionId || !sectionIds.has(material.sectionId));
      if (candidate) { openMaterialEditor(candidate); return; }
    }
    setIssueDestination({ ...action });
  };
  useEffect(() => {
    if (!issueDestination || step !== issueDestination.stage || workspaceView !== "editor") return;
    const frame = requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(issueDestination.selector);
      if (!target) { document.querySelector<HTMLElement>(".studio-current-stage")?.scrollIntoView({behavior:"smooth",block:"start"}); setIssueDestination(null); return; }
      for (let detail = target.closest("details"); detail; detail = detail.parentElement?.closest("details") ?? null) { if (!detail.open) detail.open = true; }
      requestAnimationFrame(() => {
        target.scrollIntoView({behavior:"smooth",block:"center"});
        const control = target.querySelector<HTMLElement>('[aria-invalid="true"]') || target.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select, button');
        (control || target).focus({preventScroll:true});
      });
      setIssueDestination(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [issueDestination,step,workspaceView]);
  const journeyEditorReady = editorOwnsJourney;
  const showWorkingCopies = () => {
    const target = document.getElementById("ai-working-copies") as HTMLDetailsElement | null;
    if (!target) { toast.info("No working copy is available yet. Review the saved proposal again below.");document.getElementById("studio-ai-saved-title")?.scrollIntoView({behavior:"smooth",block:"start"});return; }
    target.open = true; target.scrollIntoView({behavior:"smooth",block:"start"});
    toast.info("Choose the working copy for this course, then continue with the next step.");
  };
  const prepareJourneyEditor = async () => {
    if (journeyEditorReady) return true;
    if (!aiJourney) return false;
    if (aiJourney.revisionId) { showWorkingCopies(); return false; }
    if (aiJourney.courseId && loadingDrafts) { toast.info("Saved courses are still loading. Please try again in a moment.");return false; }
    const savedCourse = aiJourney.courseId ? drafts.find(item => item.id === aiJourney.courseId) : undefined;
    if (aiJourney.courseId && !savedCourse) { toast.error("The saved course could not be found. Open it from Saved courses or restore a working copy.");return false; }
    if (!savedCourse && !aiJourney.separate) { showWorkingCopies(); return false; }
    setAiBackupBusy(true);
    try {
      await preserveWorkingCopy();
      const previous={snapshot:structuredClone(studioSnapshot()),draftId,revisionId,version:draftVersion,status:draftStatus};
      if (savedCourse) await loadDraft(savedCourse); else startNewCourse(aiJourney.purpose, aiJourney.employeesOnly);
      setStudioUndo([previous]);setAiJourney(aiJourney);setAiEditorReady(true);
      return true;
    } catch (error) { toast.error(error instanceof Error?error.message:"The current working copy could not be saved.");return false; }
    finally { setAiBackupBusy(false); }
  };
  const nextAiStep = async (next: AiNext, job?: SavedCourseAiJob) => {
    if (aiBackupBusy || saving) return;
    if (next === "start") { await startSeparateAiCourse();return; }
    if (next === "restore") { showWorkingCopies();return; }
    if (next === "requests") { openAiArea("requests");return; }
    if (next === "save") { if(draftStatus === "active" && !revisionId){toast.info("Open a controlled revision before saving changes to an active course.");return;}await saveCourse("draft");return; }
    if (next === "course_review") { showStudioStage("review");return; }
    const wasReady=journeyEditorReady, designerWasOpen=authoringMethod === "ai";
    if (!await prepareJourneyEditor()) return;
    if (next === "open_course" || next === "done") { showStudioStage("review");return; }
    if (next === "review" && job) { setAuthoringMethod("ai");reviewAiJob(job);return; }
    if (next === "agent_reply" || next === "brief") {
      if (aiJourney?.agentId && (!wasReady || !designerWasOpen || next === "agent_reply")) setAiAgentResume({token:++aiAgentSequence.current,id:aiJourney.agentId,applyBrief:next === "brief",mode:aiJourney.mode === "improve" ? "improve" : "idea"});
      openAiArea(next === "brief" ? "brief" : "agent");return;
    }
    openAiArea("agent");
  };

  const firstIssue = currentStudioStep.checks.find(check => !check.passed);
  const editableDraft = draftStatus !== "pending_review" && (draftStatus !== "active" || Boolean(revisionId));
  const reviewActivities = step === "review" ? applyRequiredActivityPolicy(materials, courseActivities) : courseActivities;
  const lessonLinkSuggestions = step === "review" && editableDraft ? suggestActivityLessonLinks(materials, reviewActivities, design.sections) : [];
  const applyActivityLessonLinks = (links: { activityId: string; lesson: Material }[]) => {
    if (!editableDraft) return;
    const occupied = new Set(reviewActivities.filter(activity => activity.kind === "inline").map(activity => activity.materialId));
    const updates = new Map<string, Material>();
    for (const { activityId, lesson } of links) {
      const target = lesson.id && materials.find(material => material.id === lesson.id);
      const unlinked = lessonActivityIssues.some(item => item.activity.id === activityId && !item.lesson);
      if (!target || !unlinked || updates.has(activityId) || occupied.has(target.id)) continue;
      updates.set(activityId, target);
      occupied.add(target.id);
    }
    if (!updates.size) { toast.info("That lesson is no longer available. Review the remaining choices."); return; }
    rememberStudio();
    setCourseActivities(items => items.map(activity => {
      const lesson = updates.get(activity.id);
      return lesson ? linkActivityToLesson(activity, lesson) : activity;
    }));
    setActivityReview(null);
    toast.success(updates.size === 1 ? "Lesson link applied" : `${updates.size} lesson links applied`, { description: "Select Save draft to keep your changes." });
  };
  const addActivityUpload = (quiz: CourseActivity, draft: ActivityUploadDraft) => {
    if (!editableDraft || !quiz.interactive || courseActivities.some(activity => activity.uploadForActivityId === quiz.id)) return false;
    const lesson = materials.find(material => material.id && material.id === quiz.materialId);
    if (!lesson?.id || !lesson.sectionId) { toast.error("Link the quiz to its lesson before adding an upload task."); return false; }
    const title = draft.title.trim(), instructions = learnerActivityInstructions(draft.instructions), rubric = reviewedRubric(draft.rubric);
    if (!title || !instructions || !rubric) { toast.error("Enter learner instructions and a marking rubric for the upload."); return false; }
    const material: Material = {
      id: crypto.randomUUID(), title, kind: "Activity", source: "Course author", sectionId: lesson.sectionId, sectionTitle: lesson.sectionTitle,
      unitTitle: "Submit your evidence", estimatedMinutes: 5, outcomeIds: lesson.outcomeIds, required: true,
      accessibilityChecked: draft.accessibilityChecked, alignmentConfirmed: lesson.alignmentConfirmed,
    };
    const activity: CourseActivity = {
      id: crypto.randomUUID(), kind: "inline", materialId: material.id, sectionId: material.sectionId, sectionTitle: material.sectionTitle,
      title, instructions, rubric, uploadForActivityId: quiz.id, responseType: "file",
      gradingMode: draft.gradingMode, gradingTiming: draft.gradingMode === "ai_auto" ? draft.gradingTiming : "delayed",
      maxMark: 100, passMark: ACTIVITY_PASS_MARK, attemptsAllowed: quiz.attemptsAllowed || 3, required: true,
    };
    rememberStudio();
    setMaterials(items => items.flatMap(item => item.id === lesson.id ? [item, material] : [item]));
    setCourseActivities(items => [...items, activity]);
    toast.success("Required upload task added", { description: "Save draft to keep the new submission, then review the course as a learner." });
    return true;
  };
  const awardLabel = certificateAwardOptions.find(option => option.value === design.certificate.awardType)?.label || "Course certificate";
  const purposeLabel = design.authoringPurpose === "workplace" ? "Workplace training" : design.authoringPurpose === "cpd" ? "CPD course" : "Course";

  return <div className={`authoring-shell workspace-view-${workspaceView}`} id="course-studio-editor">
    <section className="authoring-main page-panel">
      <section className="studio-command-bar" hidden={workspaceView === "start"}>
        <div><p className="eyebrow">CURRENT COURSE</p><h2>{courseTitle || (purposeLabel === "Course" ? "New course draft" : `New ${purposeLabel.toLowerCase()} draft`)}</h2><p>{purposeLabel} · {courseCode || "Course code not set"} · Version {draftVersion}</p></div>
        <div className="studio-command-actions"><span className={`draft-state ${draftStatus}`}>{draftStatus.replaceAll("_", " ")}</span><button className="secondary-action" onClick={() => setLearnerPreviewOpen(true)}><Eye /> Preview as student</button>{workspaceView === "editor" && (draftId || revisionId) && draftStatus !== "active" && draftStatus !== "pending_review" && <button type="button" className="secondary-action" onClick={() => startCourseRedesign(draftId,revisionId,courseTitle)}><Sparkles /> Redesign with AI</button>}{draftStatus === "active" && draftId && !revisionId && <button className="secondary-action" onClick={() => { const current = drafts.find((item) => item.id === draftId); if (current) void openControlledRevision(current); }}><Pencil /> Controlled revision</button>}<button className="dialog-primary" disabled={saving || !editableDraft} onClick={() => void saveCourse("draft")}><FileCheck2 /> {saving ? "Saving…" : revisionId ? "Save revision" : "Save draft"}</button></div>
      </section>

      <nav className="studio-workspace-tabs" aria-label="Facilitator workspace">
        <button type="button" aria-pressed={workspaceView === "start"} onClick={() => setWorkspaceView("start")}>New course</button>
        <button type="button" aria-pressed={workspaceView === "editor"} onClick={() => setWorkspaceView("editor")}>Course editor</button>
        <button type="button" aria-pressed={workspaceView === "create"} onClick={() => setWorkspaceView("create")}>AI &amp; import</button>
        <button type="button" aria-pressed={workspaceView === "courses"} onClick={() => {setWorkspaceView("courses");setPortfolioOpen(true);}}>Saved courses <span>{coursesNeedingAttention} need attention</span></button>
        <button type="button" aria-pressed={workspaceView === "help"} onClick={() => setWorkspaceView("help")}>Help &amp; examples</button>
      </nav>

      {courseCodeConflict && <section className="studio-code-conflict" id="course-code-conflict" role="alert" aria-labelledby="course-code-conflict-title">
        <h3 id="course-code-conflict-title">Choose how to continue</h3>
        <p>The code <strong>{courseCodeConflict}</strong> belongs to an existing course. Your current work is still in this editor.</p>
        <label>New course code<input value={courseCode} maxLength={80} onChange={event => setCourseCode(event.target.value.toUpperCase())} /></label>
        <p>For a separate course, enter a different code and save. Opening the existing course first keeps your current work as a recoverable working copy.</p>
        <div className="studio-inline-actions"><button type="button" className="dialog-primary" disabled={saving || aiBackupBusy || !courseCode.trim() || courseCode.trim().toUpperCase() === courseCodeConflict} onClick={() => void saveCourse("draft")}>{saving ? "Saving…" : "Save with new code"}</button>{drafts.some(item => item.code.trim().toUpperCase() === courseCodeConflict) && <button type="button" className="secondary-action" disabled={saving || aiBackupBusy} onClick={() => void openConflictingCourse()}>{aiBackupBusy ? "Keeping a working copy…" : "Open existing saved course"}</button>}</div>
      </section>}

      {studioUndo.length > 0 && <div className="studio-inline-actions studio-global-undo"><button type="button" onClick={undoStudioChange}><Undo2 /> Undo last studio change</button></div>}

      {aiApplied && <section className="studio-ai-applied" aria-live="polite">
        <div><h3>AI changes added to {courseTitle || "the open course"}</h3><p>{aiApplied.blocks} learning blocks, {aiApplied.activities} activities and {aiApplied.questions} assessment questions added. {aiApplied.saved ? "The AI additions were saved as a draft. Save any further edits too." : "These changes are not saved yet. Save the draft to find this course under Saved courses."}</p></div>
        <div className="studio-ai-applied-actions"><button type="button" onClick={() => showStudioStage("content")}>Review lessons</button><button type="button" onClick={() => showStudioStage("assessment")}>Review assessment</button><button type="button" disabled={saving || (draftStatus === "active" && !revisionId)} onClick={() => void saveCourse("draft")}>{saving ? "Saving…" : "Save draft"}</button>{studioUndo.length>0 && <button type="button" onClick={undoStudioChange}>Undo changes</button>}</div>
      </section>}

      {workspaceView === "start" && <section className="studio-entry" aria-labelledby="studio-entry-title">
        <header><h2 id="studio-entry-title">Create a course</h2><p>Choose the offering, then start with AI or build it yourself.</p></header>
        <fieldset className="studio-purpose-options"><legend>What are you creating?</legend>
          <label><input type="radio" name="studio-new-purpose" checked={newCoursePurpose === "course"} onChange={() => setNewCoursePurpose("course")} /> Short course or microcredential</label>
          <label><input type="radio" name="studio-new-purpose" checked={newCoursePurpose === "cpd"} onChange={() => setNewCoursePurpose("cpd")} /> CPD course</label>
          <label><input type="radio" name="studio-new-purpose" checked={newCoursePurpose === "workplace"} onChange={() => setNewCoursePurpose("workplace")} /> Workplace training</label>
          <a href="/programmes">Full certificate or degree programme <ChevronRight size={15} aria-hidden="true" /></a>
        </fieldset>
        {newCoursePurpose === "cpd" && <div className="studio-purpose-note"><p>Starts with an assessed CPD award and recorded learning hours. You can choose CPD participation in award settings.</p><label><input type="checkbox" checked={privateCpd} onChange={event => setPrivateCpd(event.target.checked)} /> Restrict this CPD course to employee groups</label></div>}
        {newCoursePurpose === "workplace" && <p className="studio-purpose-note">Starts private, with facilitator marking and an optional certificate. Save the draft, then assign eligible employee groups. An administrator sets the fee and payer.</p>}

        <div className="studio-entry-paths">
          <article><Sparkles aria-hidden="true" /><h3>Start with AI</h3><p>Describe your course or attach teaching materials. Review the outline before developing lessons, activities and assessment questions.</p><button type="button" className="dialog-primary" disabled={aiBackupBusy || saving} onClick={() => void startSeparateAiCourse(undefined, newCoursePurpose, newCoursePurpose === "cpd" && privateCpd)}>Start with AI <ChevronRight aria-hidden="true" /></button></article>
          <article><Pencil aria-hidden="true" /><h3>Build without AI</h3><p>Start with a blank course. The guide shows what to complete at each stage before submission.</p><button type="button" className="secondary-action" disabled={aiBackupBusy || saving} onClick={() => void startManualCourse(newCoursePurpose, newCoursePurpose === "cpd" && privateCpd)}>Start manually <ChevronRight aria-hidden="true" /></button></article>
        </div>
        <p className="studio-entry-steps">Course brief → Outcomes → Lessons and practice → Final assessment → Certificate and approval</p>
        <div className="studio-entry-links"><button type="button" className="secondary-action" onClick={() => { setWorkspaceView("courses"); setPortfolioOpen(true); }}>Continue a saved course</button><button type="button" className="secondary-action" onClick={() => setWorkspaceView("create")}>Import teaching materials or resume AI work</button></div>
      </section>}

      <div className="studio-view-panel" hidden={workspaceView !== "create"}>
      <AiStudioHome journey={aiJourney} editorReady={journeyEditorReady} onNext={(next,job) => void nextAiStep(next,job)} onStartNew={() => void startSeparateAiCourse()} onOpenAgent={() => {setAiJourney({phase:"describe",separate:!hasExistingStudioWork(studioSnapshot() as unknown as Record<string,unknown>,Boolean(draftId||revisionId)),courseId:draftId,revisionId,title:courseTitle});setAiEditorReady(true);openAiArea();}} onOpenRequests={() => openAiArea("requests")} onReview={(job,separate) => {if(separate) void startSeparateAiCourse(job);else void reviewSavedAiProposal(job);}} onRestore={value => void restoreWorkingCopy(value)} backupBusy={aiBackupBusy||saving} refreshToken={aiRecoveryRefresh} />
      </div>

      <section className={`course-portfolio compact ${portfolioOpen ? "open" : ""}`} hidden={workspaceView !== "courses"}>
        <header><div><p className="eyebrow">SAVED COURSES</p><h3>Review your courses</h3><p>Choose a course to see its current status and continue editing.</p></div><div className="portfolio-header-actions"><button className="portfolio-new" type="button" disabled={aiBackupBusy || saving} onClick={() => setWorkspaceView("start")}><BookOpen /> Create course</button><button className="portfolio-toggle" type="button" aria-expanded={portfolioOpen} onClick={() => setPortfolioOpen(open => !open)}>{portfolioOpen ? "Hide courses" : `Open courses (${drafts.length})`} <ChevronDown /></button></div></header>
        {portfolioOpen && <><nav className="studio-course-filters" aria-label="Filter saved courses"><button type="button" aria-pressed={courseFilter === "attention"} onClick={() => setCourseFilter("attention")}>Needs attention ({coursesNeedingAttention})</button><button type="button" aria-pressed={courseFilter === "all"} onClick={() => setCourseFilter("all")}>All courses ({drafts.length})</button><button type="button" aria-pressed={courseFilter === "review"} onClick={() => setCourseFilter("review")}>Awaiting review</button><button type="button" aria-pressed={courseFilter === "active"} onClick={() => setCourseFilter("active")}>Published</button></nav>
        {loadingDrafts ? <div className="empty-state">Loading course versions…</div> : <div>{visibleCourseItems.map(({course,missing,needsAttention}) => <article key={course.id} className={`${draftId === course.id ? "selected" : ""} clickable-course-card`}><span className={`portfolio-status ${course.status}`}>{course.status.replaceAll("_", " ")}</span><div><b>{course.title}</b><small>{course.code} · version {course.versionNumber} · {course.updatedAt ? new Date(course.updatedAt).toLocaleDateString() : "recently updated"}</small>{needsAttention ? <p className="course-attention">{course.status === "rejected" ? "Returned for revision. " : ""}{missing.length ? `${missing.length} quality ${missing.length === 1 ? "check needs" : "checks need"} attention: ${missing.slice(0,2).join(", ")}${missing.length > 2 ? ` and ${missing.length - 2} more` : ""}.` : course.status === "rejected" ? "Review the feedback before resubmitting." : "No quality checks are outstanding. Review all stages before submission."}</p> : course.status === "draft" ? <small>No quality checks are outstanding. Open the course to review all stages.</small> : <small className="course-open-hint">{course.status === "pending_review" ? "Awaiting academic review" : course.status === "active" ? "Published course" : "Open in Course Studio"}</small>}</div><div className="portfolio-actions"><button type="button" disabled={aiBackupBusy || saving} onClick={() => void openSavedCourseForReview(course)}>{course.status === "active" ? "Load six stages" : "Review and continue"}</button>{(course.status === "draft" || course.status === "rejected") && <button type="button" disabled={aiBackupBusy || saving} onClick={() => void openSavedCourseForRedesign(course)}>Redesign with AI</button>}{course.status === "active" && <button type="button" disabled={aiBackupBusy || saving} onClick={() => void openSavedRevision(course)}>Controlled revision</button>}{course.canDelete && <DeleteStudioDraft kind="course" id={course.id} title={course.title} code={course.code} version={course.versionNumber} disabled={aiBackupBusy || saving} onDeleted={() => removeCourseFromStudio(course)} />}</div>{course.reviewComment && <p className="review-feedback"><MessageSquareText /> <span><b>{course.status === "rejected" ? "Changes requested" : "Review note"}</b>{course.reviewComment}</span></p>}</article>)}{visibleCourseItems.length === 0 && <div className="empty-state">{courseFilter === "attention" ? "No saved drafts currently need attention. Choose All courses to see the rest." : "No courses match this view."}</div>}</div>}</>}
      </section>

      <div className="studio-view-panel" hidden={workspaceView !== "create"}>
      <section className="course-authoring-method">
        <header><div><p className="eyebrow">COURSE DESIGN METHOD</p><h2>Choose how you want to build or import this course</h2><p>Both methods populate the same six-stage Course Studio. You can switch methods without publishing or deleting the course currently open.</p></div><span><ShieldCheck /> Facilitator verification and formal UCC committee approval always apply</span></header>
        <div className="course-authoring-options">
          <button type="button" className={authoringMethod === "manual" ? "active" : ""} aria-pressed={authoringMethod === "manual"} onClick={() => setAuthoringMethod("manual")}><span><Pencil /></span><div><b>Design or import manually</b><p>Start with the guided blank course or import PDF, PowerPoint, Word and text-based manuals. Normal text extraction is used first; scanned/image-based documents use AI extraction only when needed.</p><small>All six stages remain fully editable</small></div><CheckCircle2 /></button>
          <button type="button" className={authoringMethod === "ai" ? "active" : ""} aria-pressed={authoringMethod === "ai"} onClick={() => {if(!aiJourney || !journeyEditorReady){setAiJourney({phase:"describe",separate:!hasExistingStudioWork(studioSnapshot() as unknown as Record<string,unknown>,Boolean(draftId||revisionId)),courseId:draftId,revisionId,title:courseTitle});setAiEditorReady(true);}setAuthoringMethod("ai");}}><span><Sparkles /></span><div><b>Use the AI Course Design Agent</b><p>Discuss your course with the agent, then generate an outline or improve the draft using your idea, manual, video or audio.</p><small>Nothing is applied before your approval</small></div><CheckCircle2 /></button>
        </div>
      </section>

      {authoringMethod === "ai" ? <AiCourseDesigner key={design.authoringPurpose ?? "course"} currentDraft={studioSnapshot() as unknown as Record<string,unknown>} hasSavedCourse={Boolean(draftId||revisionId)} canSaveDraft={(draftStatus !== "active" || Boolean(revisionId)) && draftStatus !== "pending_review"} redesignRequest={redesignRequest} reviewRequest={aiReviewRequest} onReviewOpened={() => setAiReviewRequest(null)} agentResume={aiAgentResume} onAgentResumed={() => setAiAgentResume(null)} onJourney={updateAiJourney} onApprove={applyAiProposal} onUseManual={() => setAuthoringMethod("manual")} onFindResources={() => {setWorkspaceView("editor");setStep("content");requestAnimationFrame(() => document.getElementById("lesson-resource-title")?.scrollIntoView({behavior:"smooth",block:"start"}));}} /> : <section className="manual-import-card">
        <div className="manual-import-icon"><Pencil /></div>
        <div><p className="eyebrow">MANUAL DESIGN OR IMPORT</p><h2>Build every stage yourself or extract an editable starting draft</h2><p>Use the blank guided Studio for full manual control, or import PDF, PowerPoint, DOCX, TXT, Markdown, HTML or RTF. Searchable files use local extraction first; scanned/image-based PDF or slide content falls back to AI document extraction so the result is still editable.</p><div className="manual-import-notes"><span><CheckCircle2 /> All six design stages</span><span><CheckCircle2 /> Self-enrolment and free by default</span><span><ShieldCheck /> Facilitator review remains compulsory</span></div></div>
        <div className="manual-import-actions"><button className="secondary-action" type="button" onClick={() => void startManualCourse()}><BookOpen /> Start a blank guided course</button><label><Upload /><b>{manualFile?.name ?? "Or choose a course manual"}</b><small>Supported document formats · maximum 25 MB</small><input type="file" accept=".pdf,.ppt,.pptx,.docx,.txt,.md,.html,.htm,.rtf" onChange={(event) => { setManualFile(event.target.files?.[0] ?? null); setManualImportInfo(""); }} /></label><button className="dialog-primary" disabled={!manualFile || importingManual} onClick={() => void createCourseFromManual()}>{importingManual ? "Extracting all course stages…" : "Import & extract"}</button></div>
        {manualImportInfo && <div className="manual-import-result"><CheckCircle2 /><p><b>Editable manual draft generated</b>{manualImportInfo}</p></div>}
      </section>}
      </div>

      <div className="studio-view-panel" hidden={workspaceView !== "help"}>
      <section className="illustrative-guide-card">
        <div className="illustrative-guide-icon"><GraduationCap /></div>
        <div className="illustrative-guide-copy">
          <p className="eyebrow">FACILITATOR TUTORIAL · COMPLETE ILLUSTRATIVE COURSE</p>
          <h2>Learn the Studio from a course that fills every field</h2>
          <p>Load a safe, unsaved example with a complete blueprint, measurable outcomes, mapped HTML/PDF/Word/video content, Colab and virtual-lab activities, all assessment formats, accessibility evidence, rubrics, progression rules and the UCC QR-certificate gate.</p>
          <div className="illustrative-coverage" aria-label="Illustrative course coverage"><span><CheckCircle2 /> Required fields</span><span><CheckCircle2 /> Optional enhancements</span><span><CheckCircle2 /> 13 question types</span><span><CheckCircle2 /> 100% readiness example</span></div>
        </div>
        <div className="illustrative-guide-actions">
          <button className="dialog-primary" disabled={loadingIllustrativeCourse} onClick={() => void loadIllustrativeCourse()}><BookOpen /> {loadingIllustrativeCourse ? "Preparing example…" : "Load complete example"}</button>
          <button className="secondary-action" onClick={() => setTutorialOpen(true)}><Eye /> Open guided tutorial</button>
          <div><a href="/tutorials/UCC-Facilitator-Course-Studio-Annotated-Guide.pdf" download><FileText /> Download PDF guide</a><a href="/tutorials/UCC-Facilitator-Course-Studio-Annotated-Guide.docx" download><FileCheck2 /> Download Word guide</a></div>
        </div>
      </section>
      </div>

      <div className="studio-editor-view" hidden={workspaceView !== "editor"}>
      {illustrativeTemplateLoaded && <section className="illustrative-loaded-banner"><ShieldCheck /><div><b>Illustrative template loaded — not yet saved</b><p>Explore every stage and use Preview as student. Before saving for real delivery, replace the example code, title, dates, external links, files and local case evidence.</p></div><button onClick={() => setTutorialOpen(true)}>View annotations</button></section>}

      <section className="studio-roadmap" aria-label="Course creation progress">
        <header><div><p className="eyebrow">GUIDED COURSE CREATION</p><h2>Six stages from idea to approval-ready programme</h2><p>Select a stage to edit it. Green ticks confirm that every check in that stage has passed.</p></div><span><b>{completedStudioSteps} of {studioSteps.length}</b> stages complete</span></header>
        <div className="studio-progress-line"><Progress value={studioProgress} /><b>{studioProgress}% complete</b></div>
        <nav className="studio-stepper">
          {studioSteps.map((item) => {
            const remaining = item.checks.filter((check) => !check.passed).length;
            const complete = stepComplete(item);
            return <button key={item.id} className={`${step === item.id ? "active" : ""} ${complete ? "complete" : "needs-attention"}`} onClick={() => setStep(item.id)} aria-current={step === item.id ? "step" : undefined}><span className="studio-step-number">{complete ? <CheckCircle2 /> : item.number}</span><span className="studio-step-copy"><b>{item.label}</b><small>{item.description}</small><em>{complete ? "Complete" : `${remaining} ${remaining === 1 ? "check" : "checks"} remaining`}</em></span><ChevronRight /></button>;
          })}
        </nav>
      </section>

      {hasExistingStudioWork(studioSnapshot() as unknown as Record<string,unknown>, Boolean(draftId || revisionId)) && <StudioRecovery key={revisionId ? `revision:${revisionId}` : draftId ? `draft:${draftId}` : "new"} draftKey={revisionId?`revision:${revisionId}`:draftId?`draft:${draftId}`:"new"} value={recoveryValue} onRestore={restoreRecovery}/>}
      <section className={`studio-current-stage ${stepComplete(currentStudioStep) ? "complete" : "in-progress"}`}>
        <span>STEP {currentStudioStep.number} OF {studioSteps.length}</span><div><b>{currentStudioStep.label}</b><p>{currentStudioStep.guidance}</p></div><em>{stepComplete(currentStudioStep) ? <><CheckCircle2 /> Stage complete</> : <><Clock3 /> In progress</>}</em>
      </section>

      {!editableDraft ? <p className="studio-primary-next">{draftStatus === "pending_review" ? "Submitted for academic review. You can preview this version while awaiting the administrator’s decision." : "This version is published. Use Controlled revision to prepare changes, or contact an administrator if it needs to come offline."}</p>
        : <div className="studio-primary-next"><span>{firstIssue ? firstIssue.detail : nextStudioStep ? "This stage is complete. Continue when you are ready." : "Preview the learner journey and confirm the assessment and award settings before submission."}</span>
          <button type="button" className="dialog-primary" onClick={() => {
            if (firstIssue) navigateStudioIssue(step, firstIssue);
            else if (nextStudioStep) showStudioStage(nextStudioStep.id);
            else setLearnerPreviewOpen(true);
          }}>{firstIssue ? `Next: ${studioIssueAction(step, firstIssue.label, firstIssue.qualityId, isBroaderCredential).label}` : nextStudioStep ? `Next: ${nextStudioStep.label}` : "Next: Preview as student"} <ChevronRight aria-hidden="true" /></button>
        </div>}

      {currentStudioStep.checks.some(check => !check.passed) && <section className="studio-stage-issues" aria-label={`Items needing attention in ${currentStudioStep.label}`}>
        <h3><AlertTriangle aria-hidden="true" /> Needs attention in {currentStudioStep.label}</h3>
        <p>Choose an action to go to the place where you can complete it.</p>
        <div>{currentStudioStep.checks.filter(check => !check.passed).map(check => {
          const action = studioIssueAction(step,check.label,check.qualityId,isBroaderCredential);
          const accessible=!isBroaderCredential && (check.label === "Accessible content" || check.qualityId === "accessible");
          const development=!isBroaderCredential && (check.label === "AI teaching notes and alignment" || check.qualityId === "ai-review");
          const placement=!isBroaderCredential && check.label === "Section placement";
          const coverage=!isBroaderCredential && (check.label === "Outcome coverage" || check.qualityId === "alignment");
          const activityIssues=activityIssuesForCheck(check);
          const flagged=development ? materials.map((material,index)=>({material,index,reasons:[...(material.developmentPending?["Complete the teaching notes and worked example."]:[]),...(material.alignmentConfirmed===false?["Confirm the lesson’s outcome links."]:[])]})).filter(item=>item.reasons.length) : placement ? materials.map((material,index)=>({material,index,reasons:!material.sectionId||!sectionIds.has(material.sectionId)?["Choose a valid course section."]:[]})).filter(item=>item.reasons.length) : [];
          const uncovered=coverage ? design.outcomes.filter(outcome=>!mappedOutcomeIds.has(outcome.id)) : [];
          return <article key={check.qualityId || check.label}><div><b>{check.label}</b><p>{check.detail}</p>
            {accessible && accessibilityItems.length > 0 && <AccessibilityReviewList items={accessibilityItems} onReview={setAccessibilityReview} />}
            {accessible && !materials.length && <p>Add a learning block before reviewing accessibility.</p>}
            {accessible && !design.accessibilityStatement.trim() && <p>Add the accessibility commitment in Blueprint.</p>}
            {flagged.length > 0 && <ul className="studio-specific-notes">{flagged.map(({material,index,reasons})=><li key={index}><div><strong>{material.title || "Untitled learning block"}</strong><small>{design.sections.find(section=>section.id===material.sectionId)?.title || "Section not assigned"} · Block {index+1}</small><span>{reasons.join(" ")}</span></div><button type="button" onClick={()=>openMaterialEditor(material)} aria-label={`Review ${material.title}, block ${index+1}`}>Review this block</button></li>)}</ul>}
            {uncovered.length > 0 && <ul className="studio-specific-notes">{uncovered.map(outcome=><li key={outcome.id}><span>Link a learning block to: {outcome.statement}</span></li>)}</ul>}
            {activityIssues.length > 0 && <p><strong>{activityIssues.length} {activityIssues.length === 1 ? "activity needs" : "activities need"} review.</strong> Use AI to draft missing questions or choose a lesson for an unlinked activity.</p>}
          </div><button type="button" onClick={() => navigateStudioIssue(step,check)}>{activityIssues.length ? "Review activities and assessments" : action.label}<ChevronRight aria-hidden="true" /></button></article>;
        })}</div>
      </section>}

      <nav className="studio-edit-navigation" aria-label="Move between Course Studio stages">
        <button type="button" className="secondary-action" disabled={currentStepIndex <= 0} onClick={() => currentStepIndex > 0 && setStep(studioSteps[currentStepIndex - 1].id)}><ArrowLeft /> Previous</button>
        <label><span>Jump to any stage</span><select value={step} onChange={(event) => setStep(event.target.value as StudioStepId)}>{studioSteps.map((item) => <option key={item.id} value={item.id}>{item.number}. {item.label}</option>)}</select></label>
        <button type="button" className="secondary-action" disabled={!nextStudioStep} onClick={() => nextStudioStep && setStep(nextStudioStep.id)}>Next stage <ChevronRight /></button>
      </nav>

      {step === "details" && <div className="authoring-form commercial-blueprint-form">
        <div className="studio-section-heading"><div><p className="eyebrow">PRODUCT BLUEPRINT</p><h3>Position the learning offer</h3><p>Define the audience, workload, access model and institutional promise before authoring content.</p></div><Gauge /></div>
        <div className="form-grid" id="studio-course-identity"><label>Offering purpose<select aria-label="Offering purpose" value={design.offeringType} onChange={event => setDesign(current => ({ ...current, offeringType: event.target.value as CourseDesign["offeringType"], enrolmentMode: event.target.value === "microcredential" ? "open" : current.enrolmentMode }))}><option value="microcredential">Microcredential or short course</option><option value="programme_course">Course within a full certificate or degree programme</option></select></label>{design.offeringType === "programme_course" && <label>Programme course access<select aria-label="Programme course access" value={design.enrolmentMode} onChange={event => setDesign(current => ({ ...current, enrolmentMode: event.target.value as CourseDesign["enrolmentMode"] }))}><option value="open">Open course enrolment</option><option value="programme">Registration through an admitted programme only</option></select><span>Set individual course certificate issuance separately. Programme awards follow the registry decision.</span></label>}<label>Course title<input aria-invalid={courseTitle.trim().length < 8} value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} placeholder="A clear, market-facing course title" /></label><label>Unique course code<input aria-invalid={courseCode.trim().length < 3} value={courseCode} onChange={(event) => setCourseCode(event.target.value.toUpperCase())} placeholder="UCC-MC-101" /></label><label>Discipline of learning<select value={discipline} onChange={(event) => setDiscipline(event.target.value)}>{disciplines.map((item) => <option key={item}>{item}</option>)}</select></label><label>Microcredential category<select value={design.category} onChange={(event) => setDesign((current) => ({ ...current, category: event.target.value as CourseDesign["category"] }))}><option value="credit">Credit-bearing microcredential</option><option value="professional">Professional development</option><option value="rpl">Advanced standing / RPL</option></select></label><label>Delivery pattern<select value={design.deliveryPattern} onChange={(event) => setDesign((current) => ({ ...current, deliveryPattern: event.target.value as CourseDesign["deliveryPattern"] }))}><option value="asynchronous">Asynchronous</option><option value="synchronous">Synchronous</option><option value="blended">Blended</option></select></label><label>Competence band<select value={design.level} onChange={(event) => setDesign((current) => ({ ...current, level: event.target.value as CourseDesign["level"] }))}><option value="foundation">Foundation practitioner</option><option value="applied">Applied practitioner</option><option value="advanced">Advanced practitioner</option></select></label><label>Expected learning hours<input type="number" value={design.expectedHours} min="1" max="500" onChange={(event) => setDesign((current) => { const expectedHours = Math.max(1, Number(event.target.value)); return { ...current, expectedHours, certificate: isCpdAward(current.certificate.awardType) && current.certificate.cpdHours === current.expectedHours ? { ...current.certificate, cpdHours: expectedHours } : current.certificate }; })} /></label><label>Credit value<input type="number" value={design.creditValue} min="0" max="60" onChange={(event) => setDesign((current) => ({ ...current, creditValue: Math.min(60, Math.max(0, Number(event.target.value))) }))} /></label><label>Primary language<input aria-invalid={!design.language.trim()} value={design.language} onChange={(event) => setDesign((current) => ({ ...current, language: event.target.value }))} /></label><div className="self-enrolment-policy"><CheckCircle2 /><span><b>{design.enrolmentMode === "programme" ? "Programme registration selected" : "Self-enrolment enabled"}</b>{design.enrolmentMode === "programme" ? "An admitted learner registers for this course through the approved programme curriculum." : "Open courses support learner self-enrolment. Paid offerings unlock after verified payment."}</span></div><div className="self-enrolment-policy"><span><b>Fees are set by the administrator</b>Current enrolment fee: GHS {design.priceGhs.toFixed(2)} · Certificate fee: GHS {design.certificateFeeGhs.toFixed(2)}. Save the course, then use Catalogue audience to set access. Administrators manage fees under Organisations and fees.</span></div></div>
        {design.initialAudience === "private" && <aside className="studio-purpose-note"><b>Employee group access</b><p>This course starts private. It can be assigned to approved employee groups through Catalogue audience. Fees and payer arrangements are set by an administrator.</p>{draftId && <a href="/?view=catalogue_management">Set catalogue audience</a>}</aside>}
        <section className="programme-governance-metadata" id="studio-governance-record"><div className="studio-section-heading compact"><div><p className="eyebrow">PROGRAMME GOVERNANCE RECORD</p><h3>Record where the programme originated and its programme home</h3><p>These fields are institutional metadata documented through the normal committee approval process. They do not create a separate electronic approval pathway.</p></div><ShieldCheck /></div><div className="governance-record-grid"><label>Programme initiation source<select value={design.programmeInitiationSource} onChange={(event) => setDesign((current) => ({ ...current, programmeInitiationSource: event.target.value as CourseDesign["programmeInitiationSource"] }))}><option value="code">CoDE initiated</option><option value="academic_unit">Academic-unit initiated</option><option value="joint">Joint / interdisciplinary</option><option value="external_need">External / industry need</option><option value="existing_record">Existing programme record</option><option value="other">Other</option></select></label><label>Originating unit<input aria-invalid={design.originatingUnit.trim().length < 2} value={design.originatingUnit} onChange={(event) => setDesign((current) => ({ ...current, originatingUnit: event.target.value }))} placeholder="College, Faculty, School, Department or CoDE" /></label><label>Programme home<input aria-invalid={design.programmeHome.trim().length < 2} value={design.programmeHome} onChange={(event) => setDesign((current) => ({ ...current, programmeHome: event.target.value }))} placeholder="Academic unit with continuing programme responsibility" /></label><label>Contributing units<input value={design.contributingUnits.join(", ")} onChange={(event) => setDesign((current) => ({ ...current, contributingUnits: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) }))} placeholder="Optional; separate units with commas" /></label><label className="wide-record-field">Identified need / source note<textarea value={design.identifiedNeed} onChange={(event) => setDesign((current) => ({ ...current, identifiedNeed: event.target.value }))} placeholder="Optional record of the grey area, labour-market need, strategic opportunity or other origin of the programme." /></label></div></section>
        <section className="programme-governance-metadata certificate-issuance-editor">
          <div className="studio-section-heading compact"><div><p className="eyebrow">CERTIFICATE ISSUANCE</p><h3>Choose the award and institutional relationship</h3><p>The certificate shows only the essential award facts. Course code, delivery mode, credit, criteria and governance evidence remain available in the verification portal.</p></div><Award /></div>
          <div className="governance-record-grid">
            <label>Award type<select value={design.certificate.awardType} onChange={(event) => { const awardType = event.target.value as CourseDesign["certificate"]["awardType"]; setDesign((current) => ({ ...current, certificate: { ...current.certificate, awardType, cpdHours: isCpdAward(awardType) && current.certificate.cpdHours <= 0 ? current.expectedHours : current.certificate.cpdHours } })); }}>{certificateAwardOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><span>{certificateAwardOptions.find((option) => option.value === design.certificate.awardType)?.description}</span></label>
            <label>Issuance relationship<select value={design.certificate.issuanceModel} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, issuanceModel: event.target.value as CourseDesign["certificate"]["issuanceModel"] } }))}>{certificateIssuanceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><span>{certificateIssuanceOptions.find((option) => option.value === design.certificate.issuanceModel)?.description}</span></label>
            {requiresPartner(design.certificate.issuanceModel) && <><label>Partner / sponsor institution<input value={design.certificate.partnerName} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, partnerName: event.target.value } }))} placeholder="Full legal or approved public name" /></label><label className="certificate-asset-upload">Partner logo <span>{design.certificate.partnerLogoKey ? "Logo uploaded" : requiresPartnerSignatory(design.certificate.issuanceModel) ? "Required for this issuance model" : "Optional"}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={Boolean(certificateAssetUploading)} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadCertificateAsset(file, "partner_logo"); event.currentTarget.value = ""; }} /></label></>}
            {isCpdAward(design.certificate.awardType) && <><label>Verified CPD learning hours<input type="number" min="0.5" max="2000" step="0.5" value={design.certificate.cpdHours} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, cpdHours: Math.max(0, Number(event.target.value)) } }))} /></label><label>Approved CPD points (optional)<input type="number" min="0" max="2000" step="0.5" value={design.certificate.cpdPoints} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, cpdPoints: Math.max(0, Number(event.target.value)) } }))} /><span>Only enter points formally approved by the named body.</span></label></>}
            {requiresPartnerSignatory(design.certificate.issuanceModel) && <><label>Partner authorised signatory<input value={design.certificate.partnerSignatoryName} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, partnerSignatoryName: event.target.value } }))} /></label><label>Partner signatory title<input value={design.certificate.partnerSignatoryTitle} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, partnerSignatoryTitle: event.target.value } }))} /></label><label className="certificate-asset-upload wide-record-field">Authorised partner signature <span>{design.certificate.partnerSignatureKey ? "Signature uploaded" : "PNG, JPEG or WebP; maximum 2 MB"}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={Boolean(certificateAssetUploading)} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadCertificateAsset(file, "partner_signature"); event.currentTarget.value = ""; }} /></label></>}
            {(design.certificate.awardType === "professional_certification" || design.certificate.cpdPoints > 0) && <><label>Approving professional / regulatory body<input value={design.certificate.approvalBody} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, approvalBody: event.target.value } }))} /></label><label>Approval / accreditation reference<input value={design.certificate.approvalReference} onChange={(event) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, approvalReference: event.target.value } }))} /></label></>}
            {!requiresPartnerSignatory(design.certificate.issuanceModel) && <label className="certificate-academic-lead wide-record-field"><Switch checked={design.certificate.showAcademicLead} onCheckedChange={(showAcademicLead) => setDesign((current) => ({ ...current, certificate: { ...current.certificate, showAcademicLead } }))} /><span><b>Add the course academic lead as a second signatory</b><small>The facilitator’s approved signature will be snapshotted when the credential is issued.</small></span></label>}
          </div>
          <div className={`certificate-model-check ${certificateValidation.valid ? "valid" : "invalid"}`}>{certificateValidation.valid ? <CheckCircle2 /> : <AlertTriangle />}<div><b>{certificateValidation.valid ? "Certificate model complete" : "Complete the certificate model before submission"}</b>{certificateValidation.issues.map((issue) => <span key={issue}>{issue}</span>)}</div></div>
        </section>
        <section className="programme-governance-metadata credential-pathway-editor"><div className="studio-section-heading compact"><div><p className="eyebrow">CREDENTIAL STRUCTURE</p><h3>Choose whether this is an individual or broader credential</h3><p>Build and approve individual microcredentials first. A broader credential is then created as a consolidation layer over those existing components; their lessons, activities and assessments are referenced rather than copied.</p></div><Award /></div><div className="governance-record-grid"><label className="wide-record-field">Credential structure<select value={design.credentialStructure} onChange={(event) => changeCredentialStructure(event.target.value as CourseDesign["credentialStructure"])}><option value="standalone">Individual microcredential</option><option value="component">Individual component microcredential</option><option value="broader">Broader credential · consolidate existing microcredentials</option></select><span>{isBroaderCredential ? "After defining the broader objectives and outcomes, select at least two already-active component microcredentials and map their outcomes." : "This credential can later be selected by one or more broader credentials. The relationship is shown in the learner portal, not printed on the individual certificate."}</span></label></div></section>
        <label id="studio-course-description">Commercial course description <span>{description.length}/5000</span><textarea aria-invalid={description.trim().length < 80} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Explain the value, capability and evidence a learner will gain." /></label>
        <div className="editor-form-grid" id="studio-course-audience"><label>Intended audience<textarea aria-invalid={design.intendedAudience.trim().length < 20} value={design.intendedAudience} onChange={(event) => setDesign((current) => ({ ...current, intendedAudience: event.target.value }))} /></label><label>Prerequisites and entry guidance<textarea aria-invalid={design.prerequisites.trim().length < 10} value={design.prerequisites} onChange={(event) => setDesign((current) => ({ ...current, prerequisites: event.target.value }))} /></label></div>
        <label id="studio-accessibility-commitment">Accessibility commitment<textarea aria-invalid={design.accessibilityStatement.trim().length < 20} value={design.accessibilityStatement} onChange={(event) => setDesign((current) => ({ ...current, accessibilityStatement: event.target.value }))} /></label>
        <details className="studio-advanced-delivery"><summary>Advanced delivery and completion settings</summary><DeliveryCourseSettings design={design} onChange={setDesign} activities={courseActivities} /></details>
        <button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[0])} onClick={() => setStep("outcomes")}>Define objectives and outcomes <ChevronRight /></button>
      </div>}

      {step === "outcomes" && <div className="outcome-authoring">
        <div className="studio-section-heading"><div><p className="eyebrow">OUTCOME-LED DESIGN</p><h3>Connect purpose, evidence and curriculum</h3><p>Every outcome carries a skill and assessment method, then maps to learning blocks in the next step.</p></div><ShieldCheck /></div>
        <OutcomeDesignEditor design={design} onChange={setDesign} hideSections={isBroaderCredential} />
        {isBroaderCredential && <section className="broader-component-designer"><div className="studio-section-heading compact"><div><p className="eyebrow">COMPONENT CREDENTIAL CONSOLIDATION</p><h3>Select existing approved microcredentials</h3><p>The component credentials must already be active. Their approved learning content, required activities and assessments remain in the original credentials and are referenced by this broader award.</p></div><Layers3 /></div>
          <div className="component-credential-grid">{eligibleComponentCourses.map((course) => { const selected = design.componentCredentialCodes.includes(course.code); return <label key={course.id} className={selected ? "selected" : ""}><input type="checkbox" checked={selected} onChange={() => toggleComponentCredential(course.code)} /><div><b>{course.code} · {course.title}</b><span>{course.design.outcomes.length} outcomes · {course.materials.length} learning blocks · {course.activities.length} activities · {(course.assessmentConfig.questions ?? []).filter((question) => question.approved).length} approved questions</span><small>{selected ? "Included in this broader credential" : "Select as a component"}</small></div></label>; })}{eligibleComponentCourses.length === 0 && <div className="empty-state">No eligible active individual microcredentials are available yet. Build, approve and activate the component credentials before creating this broader credential.</div>}</div>
          {selectedComponentCourses.length >= 2 && <div className="broader-outcome-matrix"><header><div><p className="eyebrow">OUTCOME COVERAGE MATRIX</p><h3>Map broader outcomes to component evidence</h3><p>For each broader outcome, select the existing component outcomes that collectively provide its learning and assessment evidence.</p></div><span>{mappedBroaderOutcomeIds.size}/{design.outcomes.length} mapped</span></header>{design.outcomes.map((broaderOutcome, broaderIndex) => <article key={broaderOutcome.id}><div className="broader-outcome-title"><span>BO {broaderIndex + 1}</span><div><b>{broaderOutcome.statement}</b><small>{mappedBroaderOutcomeIds.has(broaderOutcome.id) ? "Coverage selected" : "Select supporting component outcomes"}</small></div></div>{selectedComponentCourses.map((component) => <section key={`${broaderOutcome.id}-${component.code}`}><h4>{component.code} · {component.title}</h4><div>{component.design.outcomes.map((componentOutcome, outcomeIndex) => { const mapping = design.componentOutcomeMappings.find((item) => item.broaderOutcomeId === broaderOutcome.id && item.componentCourseCode === component.code); const checked = Boolean(mapping?.componentOutcomeIds.includes(componentOutcome.id)); return <label key={componentOutcome.id} className={checked ? "selected" : ""}><input type="checkbox" checked={checked} onChange={() => toggleComponentOutcomeMapping(broaderOutcome.id, component.code, componentOutcome.id)} /><span>LO {outcomeIndex + 1}</span>{componentOutcome.statement}</label>; })}</div></section>)}</article>)}</div>}
        </section>}
        <button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[1])} onClick={() => { if (!isBroaderCredential && !design.sections.some((item) => item.id === contentSectionId)) setContentSectionId(design.sections[0]?.id ?? "section-1"); setStep("content"); }}>{isBroaderCredential ? "Review consolidated curriculum" : "Build learning content"} <ChevronRight /></button>
      </div>}

      {step === "content" && (isBroaderCredential ? <div className="broader-inherited-stage"><div className="studio-section-heading"><div><p className="eyebrow">CONSOLIDATED COMPONENT CURRICULUM</p><h3>Reuse the approved learning journey — do not rebuild it</h3><p>This broader credential references the live approved curriculum of each component. If a component is revised through governance, the broader pathway points to the updated approved version without copying its content.</p></div><Layers3 /></div><div className="component-curriculum-summary">{selectedComponentCourses.map((component, index) => <article key={component.id}><header><span>{index + 1}</span><div><small>{component.code}</small><h3>{component.title}</h3><p>{component.design.outcomes.length} outcomes · {component.materials.length} learning blocks · {component.activities.length} activities · {(component.assessmentConfig.questions ?? []).filter((question) => question.approved).length} approved assessment questions</p></div><CheckCircle2 /></header><div className="component-section-list">{component.design.sections.map((section, sectionIndex) => { const blocks = component.materials.filter((material) => material.sectionId === section.id); return <div key={section.id}><b>{sectionIndex + 1}. {section.title}</b><span>{blocks.length} learning block{blocks.length === 1 ? "" : "s"}</span></div>; })}</div></article>)}</div>{selectedComponentCourses.length < 2 && <div className="empty-state">Return to Outcomes and select at least two active component microcredentials before continuing.</div>}<div className="inherited-content-rule"><ShieldCheck /><div><b>Source-of-truth rule</b><p>Learning content, files, videos, required activities and assessments stay owned by the component credentials. This broader credential stores only its objectives, outcome mappings and component references.</p></div></div><button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[2])} onClick={() => setStep("activities")}>Review inherited activities <ChevronRight /></button></div> : <div className="content-authoring commercial-content-authoring">
        <LearningLabAuthor design={design} materials={materials} activities={courseActivities} onApply={(material, activity) => { rememberStudio(); setMaterials(items => items.map(m => m.id === material.id ? material : m)); setCourseActivities(items => [...items.filter(a => !(a.kind === "inline" && a.materialId === activity.materialId)), activity]); }} />
        <LessonStudioTools courseCode={courseCode} design={design} materials={materials} activities={courseActivities} onReviewGrading={lesson=>{const activity=courseActivities.find(item=>item.kind==="inline"&&item.materialId===lesson.id);if(activity)openSavedActivityMarking(activity);else if(editableDraft){openMaterialEditor(lesson,undefined,true);setMaterialActivityEnabled(true);}else toast.info("Open an editable draft or controlled revision to draft a marking rubric.");}} onMaterial={(updated)=>{rememberStudio();setMaterials(items=>items.map(m=>m.id===updated.id?updated:m));}} onAddMaterial={(material)=>{rememberStudio();setMaterials(items=>[...items,material]);}} onActivity={applyLessonActivity} onMove={(id,delta)=>{const index=materials.findIndex(m=>m.id===id);if(index<0||index+delta<0||index+delta>=materials.length)return;rememberStudio();setMaterials(items=>{const next=[...items];[next[index],next[index+delta]]=[next[index+delta],next[index]];return next;});}} onDuplicate={(id)=>{const material=materials.find(m=>m.id===id);if(!material)return;rememberStudio();const newId=crypto.randomUUID();setMaterials(items=>[...items,{...structuredClone(material),id:newId,title:`${material.title} (copy)`}]);const linked=courseActivities.find(a=>a.materialId===id);if(linked)setCourseActivities(items=>[...items,{...structuredClone(linked),id:crypto.randomUUID(),materialId:newId}]);}} /><section className="section-content-builder"><div className="studio-section-heading"><div><p className="eyebrow">SECTION-BY-SECTION COURSE BUILDING</p><h3>Add, preview and revise learning content beneath each section</h3><p>Open a section, then upload a document, paste a rich lesson with diagrams or pictures, or embed a teaching video. AI-assisted and manual content use the same editable review workspace.</p></div><BookOpen /></div><div className="content-section-jump"><label><span>Jump to a section to revise</span><select value={contentSectionId} onChange={(event) => { const id = event.target.value; setContentSectionId(id); requestAnimationFrame(() => { const target = document.getElementById(`content-section-${id}`) as HTMLDetailsElement | null; if (target) { target.open = true; target.scrollIntoView({ behavior: "smooth", block: "start" }); } }); }}>{design.sections.map((section, index) => <option key={section.id} value={section.id}>Section {index + 1}: {section.title}</option>)}</select></label><button type="button" className="secondary-action" onClick={() => setLearnerPreviewOpen(true)}><Eye /> Preview whole course as learner</button></div><div className="section-content-workspace-list">{design.sections.map((section, index) => <SectionContentWorkspace key={section.id} section={section} number={index + 1} outcomes={design.outcomes} materials={materials.filter((material) => material.sectionId === section.id)} onAdded={(material) => setMaterials((items) => [...items, material])} onRemove={removeDraftMaterial} onPreview={setPreviewMaterial} onEdit={openMaterialEditor} />)}</div></section>
        <details className="advanced-content-ingestion"><summary><span><Settings /></span><div><b>Advanced content placement and outcome mapping</b><small>Use this when a block needs a custom unit label, source, licence or selected outcomes.</small></div><ChevronDown /></summary><section className="content-ingestion-studio"><div className="studio-section-heading"><div><p className="eyebrow">ADVANCED MULTI-FORMAT CONTENT INGESTION</p><h3>Control placement, rights and outcome alignment</h3><p>Author text, upload protected originals or import a public link with detailed metadata.</p></div><FileText /></div>
          <div className="content-mode-tabs">{(["text", "file", "url"] as const).map((mode) => <button key={mode} className={contentMode === mode ? "active" : ""} onClick={() => setContentMode(mode)}>{mode === "text" ? <Pencil /> : mode === "file" ? <Upload /> : <Search />}<span>{mode === "text" ? "Write or paste" : mode === "file" ? "Upload document" : "Import public link"}</span></button>)}</div>
          <div className="content-placement-grid"><label>Learning-block title<input value={contentTitle} onChange={(event) => setContentTitle(event.target.value)} placeholder="A concise learner-facing title" /></label><label>Course section<select value={contentSectionId} onChange={(event) => setContentSectionId(event.target.value)}>{design.sections.map((section) => <option value={section.id} key={section.id}>{section.title}</option>)}</select></label><label>Unit / lesson label<input value={contentUnitTitle} onChange={(event) => setContentUnitTitle(event.target.value)} /></label><label>Author or source<input value={contentSource} onChange={(event) => setContentSource(event.target.value)} /></label><label>Licence / rights note<input value={contentLicense} onChange={(event) => setContentLicense(event.target.value)} /></label></div>
          <div className="outcome-mapping"><b>Align to learning outcomes</b><div>{design.outcomes.map((outcome, index) => <label key={outcome.id} className={contentOutcomeIds.includes(outcome.id) ? "selected" : ""}><input type="checkbox" checked={contentOutcomeIds.includes(outcome.id)} onChange={() => setContentOutcomeIds((items) => items.includes(outcome.id) ? items.filter((id) => id !== outcome.id) : [...items, outcome.id])} /><span>LO {index + 1}</span>{outcome.statement}</label>)}</div></div>
          {contentMode === "text" && <div className="text-content-editor"><label>Input format<select value={contentFormat} onChange={(event) => setContentFormat(event.target.value as "text" | "html")}><option value="text">Plain text / Markdown-style</option><option value="html">Sanitised HTML</option></select></label><label>Lesson content<textarea value={contentText} onChange={(event) => setContentText(event.target.value)} placeholder="# Lesson heading&#10;&#10;Paste or write the complete lesson. Headings, lists and emphasis become readable HTML." /></label></div>}
          {contentMode === "file" && <label className="upload-zone commercial-single-upload"><Upload /><b>{contentFile?.name ?? "Choose PDF, PowerPoint, DOCX or learning media"}</b><span>Protected original · readable-text conversion · scanned PDF/slide AI extraction when needed · 25 MB maximum</span><input type="file" accept=".pdf,.doc,.docx,.txt,.md,.html,.htm,.rtf,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.webp,.mp3,.wav,.mp4,.webm" onChange={(event) => setContentFile(event.target.files?.[0] ?? null)} /></label>}
          {contentMode === "url" && <div className="url-content-import"><label>Public source URL<input type="url" value={contentUrl} onChange={(event) => setContentUrl(event.target.value)} placeholder="https://…" /></label><label className="embed-choice"><Switch checked={contentEmbedOnly} onCheckedChange={setContentEmbedOnly} /><span><b>Embed rather than convert</b>Use for interactive tools or pages whose content should remain at the source.</span></label></div>}
          <button className="dialog-primary" disabled={importingContent || contentOutcomeIds.length === 0} onClick={() => void importCourseContent()}><FileText /> {importingContent ? "Building readable lesson…" : "Add learning block to course"}</button>
        </section></details>
        <section className="structured-content-outline"><header><div><p className="eyebrow">STRUCTURED COURSE OUTLINE</p><h3>{materials.length} learning block{materials.length === 1 ? "" : "s"}</h3></div><span>{design.sections.length} section{design.sections.length === 1 ? "" : "s"}</span></header>{design.sections.map((section) => <article key={section.id}><div className="outline-section-title"><BookOpen /><div><b>{section.title}</b><span>{section.description}</span></div></div>{materials.filter((material) => material.sectionId === section.id).map((material) => <div className="outline-material" key={material.id ?? material.title}><span>{material.kind}</span><div><b>{material.title}</b><small>{material.unitTitle} · {material.estimatedMinutes ?? 5} min · {(material.outcomeIds ?? []).length} outcomes</small></div>{material.kind === "Watch" ? <details className="outline-transcript"><summary>{material.transcriptPublished && material.transcript ? "Transcript ready" : "Add transcript"}</summary><textarea value={material.transcript ?? ""} onChange={(event) => setMaterials((items) => items.map((item) => item === material ? { ...item, transcript: event.target.value, transcriptLanguage: item.transcriptLanguage ?? "English", transcriptSource: "Facilitator supplied" } : item))} placeholder="Paste or type the complete reviewed transcript…" /><label><input type="checkbox" checked={Boolean(material.transcriptPublished)} onChange={(event) => setMaterials((items) => items.map((item) => item === material ? { ...item, transcriptPublished: event.target.checked } : item))} /> Publish reviewed transcript</label><label><input type="checkbox" checked={Boolean(material.accessibilityChecked)} onChange={(event) => setMaterials((items) => items.map((item) => item === material ? { ...item, accessibilityChecked: event.target.checked } : item))} /> Accessibility and transcript reviewed</label></details> : <label title="Confirm the material has been reviewed for accessibility"><input type="checkbox" checked={Boolean(material.accessibilityChecked)} onChange={(event) => setMaterials((items) => items.map((item) => item === material ? { ...item, accessibilityChecked: event.target.checked } : item))} /> Accessible</label>}<button onClick={() => removeDraftMaterial(material)}>Remove</button></div>)}</article>)}</section>
        <div className="authoring-tabs"><section><p className="eyebrow">BATCH FILE IMPORT</p><h3>Documents and media</h3><p>Add several files using the placement and outcome settings above.</p><label className="upload-zone"><FileText /><b>Choose files to upload</b><span>Multiple files supported · protected delivery</span><input type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.html,.rtf,.csv,.jpg,.jpeg,.png,.mp3,.mp4" onChange={(event) => handleFiles(event.target.files)} /></label>{files.length > 0 && <div className="uploaded-files">{files.map((file, index) => <article key={`${file.name}-${index}`}><FileText /><div><b>{file.name}</b><span>{file.size} · {file.type}</span></div><button onClick={() => { setFiles((items) => items.filter((_, itemIndex) => itemIndex !== index)); toast.success("File removed from import summary"); }}>Remove</button></article>)}</div>}</section>
        <section><p className="eyebrow">YOUTUBE DISCOVERY</p><h3>Find, preview and approve video</h3><p>Search YouTube by the course keywords, then paste a selected video URL to review it in-frame before embedding.</p><div className="youtube-actions"><button onClick={() => window.open(youtubeSearchUrl, "_blank", "noopener,noreferrer")}><Search /> Search YouTube for “{query || "course topic"}”</button><div className="url-adder"><input value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="Paste selected YouTube URL" /><button onClick={previewYoutube}><Video /> Review</button></div></div></section></div>
        <section className="online-library"><div><p className="eyebrow">LIVE OPEN-RESOURCE SEARCH</p><h3>Search the web, then review before embedding</h3><p>Search live open-access research and public learning collections. Results open in a frame for quality, relevance, licence and accessibility judgement.</p></div><div className="oer-search"><label><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && searchOnline()} placeholder="Type keywords, e.g. climate adaptation" /></label><button disabled={searching} onClick={searchOnline}><Search /> {searching ? "Searching…" : "Search online"}</button></div><div className="filter-row">{["All", "Watch", "Read", "Code"].map((filter) => <button key={filter} className={type === filter ? "active" : ""} onClick={() => setType(filter)}>{filter}</button>)}</div><div className="resource-results compact">{resources.map((resource) => { const Icon = resource.type === "Watch" ? Video : resource.type === "Code" ? Code2 : FileText; return <article key={`${resource.title}-${resource.url}`}><span className={`resource-type ${resource.type.toLowerCase()}`}><Icon /></span><div><small>{resource.type} · {resource.license}</small><h3>{resource.title}</h3><p>{resource.source}</p></div><button onClick={() => openResourcePreview(resource)}>Review <ChevronRight /></button></article>; })}{!searching && resources.length === 0 && <div className="empty-state">{resourceSearched ? "No specific results in this category. Try different keywords or select All." : "Enter a topic to find specific books, articles and videos."}</div>}</div></section><button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[2])} onClick={() => setStep("activities")}>Continue to optional practical tools <ChevronRight /></button></div>)}

      {step === "activities" && (isBroaderCredential ? <div className="broader-inherited-stage"><div className="studio-section-heading"><div><p className="eyebrow">INHERITED PRACTICAL TOOLS</p><h3>Practical experiences remain with each component</h3><p>Colab and Virtual Lab tools stay with the original component credentials. Required lesson learning activities remain inside each component&apos;s Build Content stage.</p></div><CheckCircle2 /></div><div className="inherited-evidence-grid">{selectedComponentCourses.map((component) => { const requiredActivities = component.activities.filter((activity) => activity.kind === "inline" && activity.required); return <article key={component.id}><header><div><small>{component.code}</small><h3>{component.title}</h3></div><b>{requiredActivities.length} required</b></header>{requiredActivities.length ? <div>{requiredActivities.map((activity) => <p key={activity.id}><CheckCircle2 /><span><b>{activity.title}</b><small>Pass {activity.passMark}% · {activity.gradingMode === "ai_luna" ? "Standard AI" : activity.gradingMode === "ai_terra" ? "AI for complex work" : activity.gradingMode === "ai_auto" ? "Automatic AI" : activity.gradingMode === "rule" ? "Rule based" : "Facilitator"} grading · feedback required before completion</small></span></p>)}</div> : <p className="muted-evidence">No separate required activity is configured for this component.</p>}</article>; })}</div><button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[3])} onClick={() => setStep("assessment")}>Review inherited assessments <ChevronRight /></button></div> : <div className="programme-activities-builder">
        <div className="programme-activity-heading"><div><p className="eyebrow">PRACTICAL TOOLS</p><h3>Add Colab or interactive virtual practice when useful</h3><p>Every practical you add needs a passing result. Use Build Content for activities within individual lessons.</p></div><span><Code2 /> Colab <b>+</b> <FlaskConical /> Virtual labs</span></div>
        {practicalActivities.length === 0 && <div className="practical-skip"><p>Skip this step if the course has no practical activity. Learners must pass every practical you add.</p><button type="button" className="dialog-primary" disabled={addingActivity} onClick={() => { setActivityKind("none"); setStep("assessment"); }}>Skip practical activities <ChevronRight /></button></div>}
        <div className="working-lab-callout"><div><b>Need a working lab rather than protocol practice?</b><p>Create a lesson lab for code, CSV analysis, model experiments, security logs or scientific measurements. The catalogue below contains guided protocol and introductory simulation exercises.</p></div><button type="button" onClick={() => { setStep("content"); requestAnimationFrame(() => document.getElementById("working-lab-author")?.scrollIntoView({ block: "start", behavior: "smooth" })); }}>Create a working learning lab</button></div>
        <div className="activity-kind-tabs" role="group" aria-label="Practical activity types"><button type="button" className={activityKind === "none" ? "active" : ""} aria-pressed={activityKind === "none"} disabled={addingActivity} onClick={() => selectActivityKind("none")}><CheckCircle2 /><div><b>{practicalActivities.length ? "No additional practical activity" : "No practical activity"}</b><p>{practicalActivities.length ? "Keep saved practicals and continue without adding another." : "Continue with your lessons and assessments. You can add a practical later."}</p></div></button><button type="button" className={activityKind === "virtual_lab" ? "active" : ""} aria-pressed={activityKind === "virtual_lab"} disabled={addingActivity} onClick={() => selectActivityKind("virtual_lab")}><FlaskConical /><div><b>Interactive virtual practical</b><p>Select from approved science, nursing, medicine and engineering simulations.</p></div></button><button type="button" className={activityKind === "colab" ? "active" : ""} aria-pressed={activityKind === "colab"} disabled={addingActivity} onClick={() => selectActivityKind("colab")}><Code2 /><div><b>Google Colab coding activity</b><p>Upload a notebook template for Python, R or data-analysis work.</p></div></button></div>
        <div className="activity-design-grid">{activityKind === "none" ? <section className="activity-config practical-none"><CheckCircle2 /><h3>{practicalActivities.length ? "No additional practical activity selected" : "No practical activity selected"}</h3><p>{practicalActivities.length ? "Your saved practical tools remain in the programme sequence. Remove them individually if they are no longer needed." : "This course can be saved and submitted for review without a Colab or virtual practical."}</p><p>Learning activities configured in Build Content and assessment requirements still apply.</p></section> : <section className="activity-config"><div className="form-grid"><label>Activity title<input value={activityTitle} onChange={(event) => setActivityTitle(event.target.value)} /></label><label>Course section<select value={activitySectionId} onChange={(event) => setActivitySectionId(event.target.value)}>{design.sections.map((section, index) => <option key={section.id} value={section.id}>Section {index + 1}: {section.title}</option>)}</select></label><label>Marking method<select value={activityGradingMode} onChange={(event) => setActivityGradingMode(event.target.value as typeof activityGradingMode)}><option value="ai_auto">Automatic AI marking</option><option value="ai_luna">Standard AI marking</option><option value="ai_terra">AI marking for complex work</option><option value="facilitator">Facilitator marks manually</option></select></label>{activityGradingMode !== "facilitator" && <label>Automated marking timing<select value={activityGradingTiming ?? "delayed"} onChange={event => setActivityGradingTiming(event.target.value as CourseActivity["gradingTiming"])}><option value="delayed">Delayed automated marking</option><option value="instant">Instant automated marking</option></select></label>}<div className="optional-practical-lock"><FlaskConical /><div><b>Required for course completion</b><span>Learners must pass at 70% and receive feedback.</span></div></div><label>Pass mark (%)<input aria-label="Practical pass mark (%)" type="number" value={ACTIVITY_PASS_MARK} readOnly /></label><label>Permitted attempts<select value={activityAttempts} onChange={(event) => setActivityAttempts(Number(event.target.value))}>{[1,2,3,4,5].map((value) => <option key={value}>{value}</option>)}</select></label><label>Maximum mark<input type="number" min="1" max="1000" value={activityMaxMark} onChange={(event) => setActivityMaxMark(Math.min(1000, Math.max(1, Number(event.target.value))))} /></label><label>Due date and time<input type="datetime-local" value={activityDueAt} onChange={(event) => setActivityDueAt(event.target.value)} /></label></div><label>Learner instructions<textarea value={activityInstructions} onChange={(event) => setActivityInstructions(event.target.value)} placeholder="Explain what the learner must complete and submit…" /></label><label>Marking rubric<textarea value={activityRubric} onChange={(event) => setActivityRubric(event.target.value)} placeholder="State the evidence and allocation of marks…" /></label>
          {activityKind === "virtual_lab" ? <div className="virtual-practical-picker"><div className="form-grid"><label>Laboratory discipline<select value={activityDiscipline} onChange={(event) => { const value = event.target.value as LabDiscipline | "All"; setActivityDiscipline(value); const first = virtualPracticals.find((item) => value === "All" || item.discipline === value); if (first) { setSelectedPracticalId(first.id); setActivityTitle(first.title); setActivityInstructions(first.focus); } }}><option>All</option>{labDisciplines.map((item) => <option key={item}>{item}</option>)}</select></label><label>Approved practical<select value={selectedPracticalId} onChange={(event) => { setSelectedPracticalId(event.target.value); const practical = virtualPracticals.find((item) => item.id === event.target.value); if (practical) { setActivityTitle(practical.title); setActivityInstructions(practical.focus); } }}>{virtualPracticals.filter((item) => activityDiscipline === "All" || item.discipline === activityDiscipline).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label></div>{(() => { const practical = virtualPracticals.find((item) => item.id === selectedPracticalId); const reviewed = practical ? previewedPracticalIds.includes(practical.id) : false; return practical ? <article className="practical-design-preview"><VirtualLabIcon discipline={practical.discipline} /><div><b>{practical.discipline} · {practical.mode} simulation</b><p>{practical.focus}</p><span>{practical.objectives.length} objectives · safety gate · data report · debrief</span></div><button className={reviewed ? "previewed" : ""} onClick={() => setPreviewPractical(practical)}>{reviewed ? <CheckCircle2 /> : <Eye />} {reviewed ? "Preview reviewed" : "Preview full practical"}</button></article> : null; })()}</div> : <div className="colab-course-activity"><label className={activityNotebook ? "upload-zone selected" : "upload-zone"}><Code2 /><b>{activityNotebook?.name || "Upload master .ipynb notebook"}</b><span>Notebook template · maximum 10 MB · stored with the course draft</span><input type="file" accept=".ipynb,application/x-ipynb+json,application/json" onChange={(event) => setActivityNotebook(event.target.files?.[0] ?? null)} /></label><label>Optional GitHub or Colab direct-open URL<input type="url" value={activityTemplateUrl} onChange={(event) => setActivityTemplateUrl(event.target.value)} placeholder="https://github.com/…/notebook.ipynb" /></label></div>}
          <button className="dialog-primary" disabled={addingActivity} onClick={activityKind === "colab" ? addColabActivity : addVirtualActivity}>{activityKind === "colab" ? <Code2 /> : <FlaskConical />} {addingActivity ? "Storing notebook…" : `Add ${activityKind === "colab" ? "Colab" : "virtual-lab"} activity`}</button></section>}
          <section className="programme-activity-sequence"><div><p className="eyebrow">PROGRAMME SEQUENCE</p><h3>{practicalActivities.length} practical activit{practicalActivities.length === 1 ? "y" : "ies"}</h3><p>Only Colab and Virtual Lab practical tools appear here. Graded section learning activities remain in Build Content.</p></div>{practicalActivities.map((activity, index) => <article key={activity.id}><span className={activity.kind}><GripVertical /></span><div><small>{index + 1} · {activityKindLabel(activity)}</small><h4>{activity.title}</h4><p>Required · {activity.sectionTitle || "Course section"} · pass mark {activity.passMark}% · {activity.gradingMode === "ai_luna" ? "standard AI marking" : activity.gradingMode === "ai_terra" ? "AI marking for complex work" : activity.gradingMode === "ai_auto" ? "automatic AI marking" : "facilitator mark"} · {activity.attemptsAllowed} attempt{activity.attemptsAllowed === 1 ? "" : "s"}</p></div><div className="sequence-actions"><button disabled={index === 0} onClick={() => moveActivity(index, -1)}>Move up</button><button disabled={index === practicalActivities.length - 1} onClick={() => moveActivity(index, 1)}>Move down</button><button className="remove" onClick={() => setCourseActivities((items) => items.filter((item) => item.id !== activity.id))}>Remove</button></div></article>)}{practicalActivities.length === 0 && <div className="empty-state">No practical tools added. You can continue without one, or choose Colab or a virtual practical above.</div>}</section></div>
        <button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[3])} onClick={() => setStep("assessment")}>{practicalActivities.length ? "Continue to assessment design" : "Continue without practical activity"} <ChevronRight /></button>
      </div>)}

      {step === "assessment" && (isBroaderCredential ? <div className="broader-inherited-stage"><div className="studio-section-heading"><div><p className="eyebrow">INHERITED ASSESSMENT EVIDENCE</p><h3>Recognise assessment already passed in the components</h3><p>Each component remains responsible for its own pass mark, attempts, approved question bank, rubric feedback and certificate gate. The broader credential is awarded only after every required component credential has been earned.</p></div><ShieldCheck /></div><div className="inherited-evidence-grid">{selectedComponentCourses.map((component) => { const approved = (component.assessmentConfig.questions ?? []).filter((question) => question.approved); return <article key={component.id}><header><div><small>{component.code}</small><h3>{component.title}</h3></div><b>Pass {component.assessmentConfig.passMark ?? 60}%</b></header><div className="component-assessment-facts"><span>{approved.length} approved question{approved.length === 1 ? "" : "s"}</span><span>{component.assessmentConfig.attempts ?? "Configured"} attempt setting</span><span>{component.activities.filter((activity) => activity.required).length} required activit{component.activities.filter((activity) => activity.required).length === 1 ? "y" : "ies"}</span></div></article>; })}</div><div className="inherited-content-rule"><Award /><div><b>Broader award gate</b><p>No duplicate final assessment is created here. The learner earns this broader credential when all selected component credentials are present in the verified credential register.</p></div></div><button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[4])} onClick={() => setStep("review")}>Review broader credential <ChevronRight /></button></div> : <div className="assessment-builder">
        <header className="studio-assessment-header">
          <div><p className="eyebrow">ASSESSMENT BUILDER</p><h3>Build your final assessment</h3><p>Add your own questions alongside the AI drafts. Choose the questions per attempt in Assessment settings.</p></div>
          <div className="studio-assessment-actions">
            <button type="button" className="dialog-primary" disabled={questions.length >= MAX_ASSESSMENT_BANK_SIZE} onClick={startNewQuestion}>Add question</button>
            <button type="button" className="secondary-action" onClick={() => setAssessmentAiOpen(true)}><Sparkles /> Generate more with AI</button>
            <button type="button" className="secondary-action" onClick={() => jumpToAssessment("studio-assessment-settings")}>Assessment settings</button>
          </div>
        </header>
        {assessmentRequired(design.certificate.awardType) && <section className="studio-whole-assessment-callout">
          <div><p className="eyebrow">AFTER CONTENT REVIEW</p><h3>Whole-course final assessment</h3>
            <p>{wholeAssessment ? `${approvedQuestions.length} of ${wholeAssessment.questionIds.length} final questions approved. Existing questions stay in the bank.` : "Generate 10 to 30 questions across the reviewed text, uploads and video transcripts. Approve each item before submitting the course."}</p></div>
          <div className="studio-assessment-actions">
            <button type="button" className="dialog-primary" disabled={saving} onClick={async () => { if (await saveCourse("draft")) setWholeAssessmentOpen(true); }}>Save draft and review final assessment sources</button>
            {wholeAssessment && <button type="button" className="secondary-action" onClick={() => {
              const next=questions.find(question=>wholeAssessment.questionIds.includes(question.id)&&(!question.approved||!question.previewed));
              if(next)openQuestionPreview(next);else jumpToAssessment("assessment-bank-heading");
            }}>Review final questions</button>}
            {wholeAssessment && <button type="button" className="secondary-action" onClick={()=>{rememberStudio();setWholeAssessment(undefined);}}>Use the regular question bank</button>}
          </div>
        </section>}
        {wholeAssessmentOpen && <StudioWholeAssessment courseCode={courseCode} revisionId={revisionId} initialCount={wholeAssessment?.questionIds.length}
          onClose={()=>setWholeAssessmentOpen(false)} onReviewContent={()=>{setWholeAssessmentOpen(false);showStudioStage("content");}}
          onApply={(items, selection)=>{
            const existing=new Set(questions.map(question=>question.id));
            const additions=items.filter(question=>!existing.has(question.id)).map(question=>({...question,prompt:question.prompt||"",options:question.options||[],points:question.points||1,approved:false,previewed:false}));
            if(questions.length+additions.length>MAX_ASSESSMENT_BANK_SIZE)return toast.error("Make room in the question bank without removing questions you want to keep.");
            rememberStudio();setQuestions(current=>[...current,...additions]);setWholeAssessment(selection);setQuestionLimit(selection.questionIds.length);setWholeAssessmentOpen(false);
            jumpToAssessment("assessment-bank-heading");toast.success("Final assessment added for question review", {description:"Preview and approve the questions, then save the draft."});
          }} />}
        <StudioQuestionBank questions={questions} wholeCourse={wholeAssessment} limit={questionLimit} randomized={randomizedAssessment} onPreview={openQuestionPreview}
          onEdit={loadQuestionIntoEditor} onMove={moveQuestionInBank} onRemove={removeBankQuestion} onUseAll={() => setQuestionLimit(MAX_ASSESSMENT_BANK_SIZE)} />
        {assessmentAiOpen && <StudioAssessmentAi key={courseCode} courseCode={courseCode} title={courseTitle} outcomes={design.outcomes} materials={materials} questions={questions}
          onAdd={addAiAssessmentQuestions} onClose={() => setAssessmentAiOpen(false)} />}
        <section id="question-editor" className="question-editor">{editingQuestionId && <div className="question-editing-banner"><Pencil /><div><b>Editing an existing question</b><span>The accepted question and answers have been loaded below. Change any field, then save the update.</span></div><button type="button" onClick={resetQuestionEditor}>Cancel edit</button></div>}<div className="editor-heading"><div><p className="eyebrow">QUESTION EDITOR</p><h3>{editingQuestionId ? "Edit the selected question" : "Write a question and its grading guidance"}</h3></div><label>Question type<select id="studio-question-format" aria-label="Question type" value={questionType} onChange={(event) => { const nextType = event.target.value; setQuestionType(nextType); setVideoAnswerFormat("choice"); setQuestionGradingMode(["Multiple choice", "True / false", "Fill in", "Matching", "Drag and drop", "Picture matching", "Video question"].includes(nextType) ? "rule" : "ai_auto"); setCorrectAnswer(""); setCorrectOptionIndex(null); }}><optgroup label="Knowledge checks"><option>Multiple choice</option><option>True / false</option><option>Fill in</option></optgroup><optgroup label="Interactive"><option>Matching</option><option>Drag and drop</option><option>Picture matching</option><option>Video question</option></optgroup><optgroup label="Written responses"><option>Short answer</option><option>Essay</option><option>Scenario response</option><option value="Oral defence prompt">Oral defence preparation</option><option value="Evidence upload prompt">Evidence reflection (text)</option><option value="Practical assignment">Practical response (text)</option></optgroup></select></label></div><label>Question or task<textarea value={questionPrompt} onChange={(event) => setQuestionPrompt(event.target.value)} placeholder="Enter the question exactly as the learner should see it…" /></label><div className="outcome-mapping compact"><b>Outcomes assessed by this question</b><div>{design.outcomes.map((outcome, index) => <label key={outcome.id} className={questionOutcomeIds.includes(outcome.id) ? "selected" : ""}><input type="checkbox" checked={questionOutcomeIds.includes(outcome.id)} onChange={() => setQuestionOutcomeIds((items) => items.includes(outcome.id) ? items.filter((id) => id !== outcome.id) : [...items, outcome.id])} /><span>LO {index + 1}</span>{outcome.statement}</label>)}</div></div>
        {questionType === "Video question" && <label>Video answer format<select aria-label="Video answer format" value={videoAnswerFormat}
          onChange={event => { const format = event.target.value as "choice" | "written"; setVideoAnswerFormat(format); setCorrectAnswer(""); setCorrectOptionIndex(null); setQuestionGradingMode(format === "choice" ? "rule" : "ai_auto"); }}>
          <option value="choice">Multiple choice</option><option value="written">Written response with rubric</option></select></label>}
        {choiceQuestion && <section className="studio-answer-choices" aria-label="Answer options">
          <h4>Answer options</h4><p>Add at least two different choices and select one correct answer.</p>
          {questionOptions.map((option, index) => <div className="studio-answer-choice" key={index}>
            <label><input type="radio" name="correct-option" aria-label={"Option " + (index + 1) + " is correct"} checked={correctOptionIndex === index} onChange={() => setCorrectOptionIndex(index)} />Correct</label>
            <input aria-label={"Answer option " + (index + 1)} value={option} onChange={event => setQuestionOptions(items => items.map((item, i) => i === index ? event.target.value : item))}
              placeholder={"Answer option " + (index + 1)} />
            <button type="button" className="secondary-action" aria-label={"Remove option " + (index + 1)} disabled={questionOptions.length <= 2}
              onClick={() => { setQuestionOptions(items => items.filter((_, i) => i !== index)); setCorrectOptionIndex(current => current === index ? null : current !== null && current > index ? current - 1 : current); }}>Remove</button>
          </div>)}
          <button type="button" className="secondary-action" disabled={questionOptions.length >= 8} onClick={() => setQuestionOptions(items => [...items, ""])}>Add answer option</button>
        </section>}
        {questionType === "True / false" && <div className="truth-selector"><label><input type="radio" name="correct-truth" checked={correctAnswer === "True"} onChange={() => setCorrectAnswer("True")} /> True is correct</label><label><input type="radio" name="correct-truth" checked={correctAnswer === "False"} onChange={() => setCorrectAnswer("False")} /> False is correct</label></div>}
        {(questionType === "Fill in" || writtenQuestion) && <label>{questionType === "Fill in" ? "Exact accepted answer" : "Model answer / key points"}<textarea value={correctAnswer} onChange={(event) => setCorrectAnswer(event.target.value)} placeholder={questionType === "Fill in" ? "Type the word or phrase accepted as correct" : "Enter the correct response or model answer…"} /></label>}
        {["Matching", "Drag and drop", "Picture matching"].includes(questionType) && <div className="pair-editor"><div><b>Matching pairs</b><span>Enter the prompt and its correct match. Picture matching also accepts an image URL.</span></div>{pairRows.map((pair, index) => <article key={index}>{questionType === "Picture matching" && <label>Picture URL<input value={pair.image ?? ""} onChange={(event) => setPairRows((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, image: event.target.value } : row))} placeholder="https://…/image.jpg" /></label>}<label>{questionType === "Picture matching" ? "Picture label" : "Prompt"}<input value={pair.left} onChange={(event) => setPairRows((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, left: event.target.value } : row))} /></label><label>Correct match<input value={pair.right} onChange={(event) => setPairRows((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, right: event.target.value } : row))} /></label><button onClick={() => setPairRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}>Remove</button></article>)}<button className="secondary-action" onClick={() => setPairRows((rows) => [...rows, { left: "", right: "", image: "" }])}>Add matching pair</button></div>}
        {questionType === "Video question" && <div className="video-question-editor"><label>Video link<input value={questionVideoUrl} onChange={(event) => setQuestionVideoUrl(event.target.value)} placeholder="Paste YouTube or direct video link" /></label><label>Required viewing<select value={videoMode} onChange={(event) => setVideoMode(event.target.value as typeof videoMode)}><option value="whole">Whole video</option><option value="part">Selected part</option><option value="pause">Pause and answer</option></select></label><label>Start at second<input type="number" min="0" value={videoStart} onChange={(event) => setVideoStart(Math.max(0, Number(event.target.value)))} /></label><label>Questions appear at second<input type="number" min="1" value={videoEnd} onChange={(event) => setVideoEnd(Math.max(videoStart + 1, Number(event.target.value)))} /></label><p><Video /> The learner must finish the configured whole video or segment before this question becomes visible.</p></div>}
        <div className={`whiteboard-setting ${whiteboardEnabled ? "enabled" : ""}`}><span><Sigma /></span><div><b>Mathematical working whiteboard</b><p>Add a drawing board to this question. Learners can write calculations, convert supported handwriting to editable text and correct the transcription before submitting.</p></div><Switch checked={whiteboardEnabled} onCheckedChange={setWhiteboardEnabled} /></div>
        <div className="editor-form-grid">{writtenQuestion ? <label>Question grading<select aria-label="Question grading" value={questionGradingMode} onChange={(event) => setQuestionGradingMode(event.target.value as typeof questionGradingMode)}><option value="rule">Exact accepted text</option><option value="ai_auto">AI marks against the rubric</option><option value="ai_luna">Standard rubric marking</option><option value="ai_terra">Rubric marking for complex work</option></select><span>The course marking workflow controls whether the facilitator confirms or marks the result.</span></label> : <p>Automatic checks use the answer key.</p>}<label>Text-response entry<select value={questionResponseEntryMode} onChange={(event) => setQuestionResponseEntryMode(event.target.value as ResponseEntryMode)}><option value="either">Learner may type or paste</option><option value="type">Learner must type · paste blocked</option><option value="paste">Learner must paste prepared response</option></select><span>Applies to assessment questions that use a text response.</span></label><label className="points-field">Marks / points<input type="number" value={questionPoints} onChange={(event) => setQuestionPoints(Math.max(1, Number(event.target.value)))} min="1" /></label></div>
        {questionType === "Essay" && <label>Essay response format<select value={essayResponseFormat} onChange={event => setEssayResponseFormat(event.target.value as "typed" | "upload")}><option value="typed">Type the response (pasting blocked)</option><option value="upload">Upload a PDF, DOCX or TXT response</option></select></label>}
        {questionType === "Essay" && <StudioEssayRubric key={editingQuestionId || "new-essay"} courseCode={courseCode} title={courseTitle} prompt={questionPrompt}
          points={questionPoints} outcomes={design.outcomes.filter(outcome => questionOutcomeIds.includes(outcome.id))} lesson={assessmentLesson?.plainText}
          onApply={(rubric, modelAnswer) => { setMarkingScheme(rubric); if (modelAnswer) setCorrectAnswer(modelAnswer); }} />}
        <label>Marking scheme or rubric<textarea value={markingScheme} onChange={(event) => setMarkingScheme(event.target.value)} placeholder="State the criteria, expected evidence and allocation of marks…" /></label><div className="editor-form-grid"><label>Feedback when correct<textarea value={feedbackCorrect} onChange={(event) => setFeedbackCorrect(event.target.value)} /></label><label>Feedback when incorrect<textarea value={feedbackIncorrect} onChange={(event) => setFeedbackIncorrect(event.target.value)} /></label></div><label>Learner advice and next-step guidance<textarea value={learnerAdvice} onChange={(event) => setLearnerAdvice(event.target.value)} placeholder="Explain what the learner should review or practise next…" /></label><div className="question-editor-actions">{editingQuestionId && <button type="button" className="secondary-action" onClick={resetQuestionEditor}><X /> Cancel edit</button>}<button className="secondary-action add-question" disabled={!editingQuestionId && questions.length >= MAX_ASSESSMENT_BANK_SIZE} onClick={() => addQuestion(false)}><FileCheck2 /> {editingQuestionId ? "Save question changes" : questions.length >= MAX_ASSESSMENT_BANK_SIZE ? "Question bank is full" : "Save question as draft"}</button><button type="button" className="dialog-primary" disabled={!editingQuestionId && questions.length >= MAX_ASSESSMENT_BANK_SIZE} onClick={() => addQuestion(true)}><Eye /> Save and preview for approval</button></div></section>
        <StudioAssessmentSettings design={design} onDesign={setDesign} limit={questionLimit} onLimit={setQuestionLimit} bankSize={questions.length}
          passMark={passMark} attempts={attempts} onAttempts={setAttempts} randomized={randomizedAssessment} finalCount={wholeAssessment?.questionIds.length}
          certificate={certificateEnabled} onCertificate={setCertificateEnabled} />
        <section className="studio-graded-activity">
          <div><p className="eyebrow">ADDITIONAL ASSESSMENT</p><h3>Assess work during a lesson</h3><p>Use a graded lesson activity for uploaded evidence, a portfolio, a practical task or a knowledge check alongside the final assessment.</p></div>
          {assessmentLesson && <label>Lesson for the activity<select aria-label="Lesson for the activity" value={assessmentLesson.id || ""} onChange={event => setAssessmentLessonId(event.target.value)}>
            {materials.map((material, index) => <option key={material.id || index} value={material.id || ""}>{material.title}</option>)}</select></label>}
          <button type="button" className="secondary-action" onClick={() => {
            showStudioStage("content");
            if (assessmentLesson) { openMaterialEditor(assessmentLesson, undefined, true); setMaterialActivityEnabled(true); }
          }}>{assessmentLesson ? "Set up graded lesson activity" : "Add a lesson first"}</button>
        </section>
        <details className="studio-other-assessment" open={assessmentModes.length === 0 || undefined}><summary>Evidence methods, corporate controls and source files</summary>
          <p>Evidence methods describe your course design. Select each graded question type separately in the question editor.</p>
        <div className="mode-grid">{[["Objective quiz", "Multiple choice, fill-in and randomized knowledge checks"], ["Video watch + answer", "Require viewing before a question unlocks"], ["Pause check", "Pause the video or lesson at a checkpoint and answer before continuing"], ["Short answer", "Brief constructed response with rubric"], ["Essay / reflection", "Analytical response tied to a local case or personal evidence"], ["Practical assignment", "Upload project, workplace, lab or portfolio evidence"], ["Viva / oral defence", "Facilitator-led oral verification of the learner's submitted work"], ["Authentic evidence", "Require calculations, screenshots, field data, source files or process evidence"]].map(([mode, detail]) => <button key={mode} className={assessmentModes.includes(mode) ? "selected" : ""} onClick={() => toggleMode(mode)}><span>{assessmentModes.includes(mode) ? <CheckCircle2 /> : <FileCheck2 />}</span><div><b>{mode}</b><p>{detail}</p></div></button>)}</div>
          <CorporateAssessmentSettings design={design} onChange={setDesign} />
          <div className="assessment-source-grid"><section><p className="eyebrow">ASSESSMENT SOURCE FILES</p><h3>Attach reference questions or marking material</h3><p>Upload CSV, Excel, Word, PDF or text files. Attachments are kept for staff review. Use Add question to turn a reference item into a graded question.</p><label className="upload-zone compact-upload"><FileCheck2 /><b>Choose assessment files</b><span>CSV · XLSX · DOCX · PDF · TXT</span><input type="file" multiple accept=".csv,.xls,.xlsx,.doc,.docx,.pdf,.txt" onChange={(event) => handleQuestionFiles(event.target.files)} /></label>{questionFiles.length > 0 && <div className="uploaded-files">{questionFiles.map((file, index) => { const fileHref = file.key ? `/api/uploads?key=${encodeURIComponent(file.key)}` : file.url; return <article key={`${file.name}-${index}`}><FileCheck2 /><div><b>{file.name}</b><span>{file.size} · assessment source</span></div>{fileHref && <a href={fileHref} target="_blank" rel="noreferrer">Open</a>}<button onClick={() => setQuestionFiles((items) => items.filter((_, itemIndex) => itemIndex !== index))}>Remove</button></article>; })}</div>}</section></div>
        </details>
        <button className="dialog-primary align-right" disabled={!stepComplete(studioSteps[4])} onClick={() => setStep("review")}>Review course structure <ChevronRight /></button>
      </div>)}

      {step === "review" && <div className="course-review commercial-quality-review">
        <div className="review-hero"><span>{courseCode || "COURSE CODE"} · VERSION {draftVersion}</span><h3>{courseTitle || "Untitled microcredential"}</h3><p>{description || "Add a learner-facing course description."}</p><div>{isBroaderCredential ? <><b>{design.outcomes.length}</b> broader outcomes <b>{selectedComponentCourses.length}</b> component credentials <b>{selectedComponentCourses.reduce((total, course) => total + course.materials.length, 0)}</b> inherited learning blocks <b>{selectedComponentCourses.reduce((total, course) => total + course.activities.filter((activity) => activity.required).length, 0)}</b> inherited required activities</> : <><b>{design.outcomes.length}</b> learning outcomes <b>{design.sections.length}</b> syllabus sections <b>{materials.length}</b> learning blocks <b>{courseActivities.filter((activity) => activity.required).length}</b> required activities <b>{questions.length}</b> drafted questions · <b>{approvedQuestions.length}</b> approved</>}</div></div>
        <section className={`quality-score-card ${quality.ready ? "ready" : "needs-work"}`}><div><span>{quality.score}%</span><Progress value={quality.score} /></div><div><p className="eyebrow">PUBLISH READINESS</p><h3>{quality.ready ? "Ready for institutional approval" : "Complete the remaining quality checks"}</h3><p>{quality.ready ? "The blueprint, alignment, accessibility and assessment checks are complete." : "Save this version as a draft or return to the indicated studio step."}</p></div>{quality.ready ? <CheckCircle2 /> : <Gauge />}</section>
        <section className="studio-award-check" aria-label="Final assessment and certification">
          <div><p className="eyebrow">LEARNER COMPLETION</p><h3>Final assessment and certification</h3>
            <p>{isBroaderCredential ? "Learners earn the approved component credentials." : assessmentRequired(design.certificate.awardType) ? `Learners complete the required work and pass the approved final assessment at ${passMark}%. ${approvedQuestions.length} approved ${approvedQuestions.length === 1 ? "question" : "questions"}.` : "This award uses recorded learning or participation rather than a final assessment pass."}</p>
            <p>{certificateEnabled ? `${awardLabel}. Issuance requires administrator approval and completion of the applicable award requirements.` : "No certificate is configured for this course."}</p>
          </div>
          <div><button type="button" className="secondary-action" onClick={() => showStudioStage("assessment")}>Review final assessment</button><button type="button" className="secondary-action" onClick={() => { setStep("details"); setIssueDestination(studioIssueAction("review", "Certificate", "certificate")); }}>Review award settings</button></div>
        </section>
        <CourseDevelopmentReview design={design} materials={materials} activities={courseActivities} questions={questions} checks={quality.checks} onNavigate={setStep} />
        {!isBroaderCredential && <StudioMarkingReview key={courseCode} courseCode={courseCode} outcomes={design.outcomes} activities={reviewActivities} materials={materials} activityIssues={lessonActivityIssues} lessonSuggestions={lessonLinkSuggestions} questions={questions}
          onActivity={editableDraft?openSavedActivityMarking:undefined} onQuestion={editableDraft?openQuestionPreview:undefined}
          onUseLessonLinks={editableDraft?applyActivityLessonLinks:undefined} onAddUpload={editableDraft?addActivityUpload:undefined}
          onUseDrafts={editableDraft?drafts=>{
            rememberStudio();
            setCourseActivities(items=>items.map(activity=>drafts.find(draft=>draft.id===activity.id)??activity));
            toast.success("Draft questions applied", {description:"Select Save draft when you finish your review."});
          }:undefined} />}
        <div className="quality-check-grid">{quality.checks.map((check) => <article className={check.passed ? "passed" : "missing"} key={check.id}>{check.passed ? <CheckCircle2 /> : <Clock3 />}<div><b>{check.label}</b><p>{check.passed ? "Quality check complete" : check.detail}</p></div></article>)}</div>
        <div className="review-columns"><section><p className="eyebrow">{isBroaderCredential ? "CONSOLIDATED COMPONENTS" : "LEARNER PREVIEW · COURSE OUTLINE"}</p>{isBroaderCredential ? selectedComponentCourses.map((component, index) => <article className="review-programme-activity" key={component.id}><span>{index + 1}</span><div><b>{component.code} · {component.title}</b><p>{component.materials.length} learning blocks · {component.activities.filter((activity) => activity.required).length} required activities · {(component.assessmentConfig.questions ?? []).filter((question) => question.approved).length} approved assessment questions</p></div><CheckCircle2 /></article>) : <>{design.sections.map((section, sectionIndex) => <div className="review-section" key={section.id}><h3>{sectionIndex + 1}. {section.title}</h3>{materials.filter((material) => material.sectionId === section.id).map((material, index) => <article key={material.id ?? `${material.title}-${index}`}><span>{index + 1}</span><div><b>{material.title}</b><p>{material.kind} · {material.unitTitle} · {(material.outcomeIds ?? []).length} mapped outcomes</p></div><button onClick={() => removeDraftMaterial(material)}>Remove</button></article>)}</div>)}{courseActivities.map((activity, index) => <article className="review-programme-activity" key={activity.id}><span>{materials.length + index + 1}</span><div><b>{activity.title}</b><p>{activity.kind === "inline" ? "Section learning activity" : activity.kind === "colab" ? "Colab coding" : `${activity.discipline} virtual practical`} · {activity.required ? "required" : "optional"} · pass {activity.passMark}%</p></div><button onClick={() => setCourseActivities((items) => items.filter((item) => item.id !== activity.id))}>Remove</button></article>)}</>}</section><section><p className="eyebrow">ASSESSMENT & CREDENTIAL GATE</p>{design.outcomes.map((outcome, index) => <article key={outcome.id}><span>{index + 1}</span><div><b>{outcome.statement}</b><p>{outcome.skill} · {outcome.assessmentMethod}</p></div></article>)}{isBroaderCredential ? <article><span><Layers3 /></span><div><b>Component completion is the award evidence</b><p>Every selected component credential must be earned. Their existing activity, assessment and feedback rules remain authoritative; no duplicate assessment is created here.</p></div></article> : <article><span><FileCheck2 /></span><div><b>{questions.length} drafted questions · {approvedQuestions.length} approved</b><p>{questionFiles.length} source files · {attempts} attempts · pass mark {passMark}%</p></div></article>}<article className="ucc-certificate-review"><span><Award /></span><div><b>University of Cape Coast digital certificate</b><p>{certificateEnabled ? isBroaderCredential ? "Created once all required component credentials are present in the verified credential register." : "Generated after the approved award requirements, recorded attendance when applicable, and verified identity. Includes a live verification QR." : "Certificate generation is disabled for this course."}</p></div></article></section></div>
        <div className="publish-actions"><button className="secondary-action" onClick={() => setStep("assessment")}>Return to editing</button><button className="secondary-action" disabled={saving || (draftStatus === "active" && !revisionId)} onClick={() => void saveCourse("draft")}><FileCheck2 /> {saving ? "Saving…" : "Save as draft"}</button><button className="dialog-primary" disabled={saving || !editableDraft || !quality.ready} onClick={() => void saveCourse("review")}><ShieldCheck /> {saving ? "Submitting…" : "Submit version for UCC review"}</button></div>
      </div>}
      </div>
    </section>

    <button type="button" className="studio-guide-toggle" hidden={workspaceView !== "editor"} aria-controls="course-studio-guide" aria-expanded={mobileGuideOpen} onClick={() => setMobileGuideOpen(open => !open)}><ClipboardCheck aria-hidden="true" /> {mobileGuideOpen ? "Close course guide" : "Open course guide"} <span>{studioSteps.length - completedStudioSteps} stages left</span></button>
    <aside id="course-studio-guide" className={`studio-assurance-panel ${mobileGuideOpen ? "mobile-guide-open" : ""}`} aria-label="Course guide" hidden={workspaceView !== "editor"} onKeyDown={(event) => { if (event.key === "Escape" && mobileGuideOpen) setMobileGuideOpen(false); }}>
      <header className="studio-guide-header"><div><span>YOUR DESIGN COMPANION</span><h2>Course guide</h2></div><button type="button" className="studio-guide-close" aria-label="Close course guide" onClick={() => setMobileGuideOpen(false)}><X aria-hidden="true" /></button></header>
      <section className="studio-overall-progress"><div><p className="eyebrow">COURSE PROGRESS</p><span>{studioProgress}%</span></div><h2>{completedStudioSteps === studioSteps.length ? "All stages complete" : `${completedStudioSteps} of ${studioSteps.length} stages complete`}</h2><p>{completedStudioSteps === studioSteps.length ? "Your course checks are complete. Review your draft before submitting." : `${studioSteps.length - completedStudioSteps} ${studioSteps.length - completedStudioSteps === 1 ? "stage needs" : "stages need"} attention. Select a stage below to continue.`}</p><Progress value={studioProgress} /></section>

      <section className="studio-guide-current" aria-label={`Guide for ${currentStudioStep.label}`}>
        <header><div><span>STEP {currentStudioStep.number} OF {studioSteps.length}</span><h3>{currentStudioStep.label}</h3></div><b>{currentStudioStep.checks.filter(check => check.passed).length}/{currentStudioStep.checks.length} done</b></header>
        {currentStudioStep.checks.some(check => !check.passed) ? <><p className="studio-guide-instruction">What is left to do</p><div className="studio-guide-pending">{currentStudioStep.checks.filter(check => !check.passed).map(check => {
          const issues = activityIssuesForCheck(check);
          const next = issues[0];
          return <article key={check.label}><b>{check.label}</b>
            {next ? <p>{issues.length} {issues.length === 1 ? "activity needs" : "activities need"} review. Check them in one place.</p> : <p>{check.detail}</p>}
            {check.label === "Accessible content" && accessibilityItems.length > 0 && <p>{accessibilityItems.length} learning {accessibilityItems.length === 1 ? "block needs" : "blocks need"} review.</p>}
            <button type="button" onClick={() => {setMobileGuideOpen(false);navigateStudioIssue(step,check);}}>{next ? "Review activities and assessments" : studioIssueAction(step,check.label,check.qualityId,isBroaderCredential).label} <ChevronRight aria-hidden="true" /></button>
          </article>;
        })}</div></> : <p className="studio-guide-all-done"><CheckCircle2 aria-hidden="true" /> This stage is complete.</p>}
        {currentStudioStep.checks.some(check => check.passed) && <details className="studio-guide-complete"><summary>Completed in this stage ({currentStudioStep.checks.filter(check => check.passed).length})</summary><ul>{currentStudioStep.checks.filter(check => check.passed).map(check => <li key={check.label}><CheckCircle2 aria-hidden="true" /> {check.label}</li>)}</ul></details>}
      </section>

      <details className="studio-guide-stages"><summary>All course stages <span>{completedStudioSteps}/{studioSteps.length} complete</span></summary><ol>{studioSteps.map(item => { const remaining = item.checks.filter(check => !check.passed).length;const status = remaining ? `${remaining} ${remaining === 1 ? "check" : "checks"} left` : "Complete";return <li key={item.id}><button type="button" aria-current={item.id === step ? "step" : undefined} aria-label={`Go to ${item.label}, ${status}`} onClick={() => {setMobileGuideOpen(false);showStudioStage(item.id);}}><span>{item.number}. {item.label}</span><b className={remaining ? "pending" : "complete"}>{status}</b></button></li>; })}</ol></details>
      <p className="studio-guide-save-note">The guide reflects your current editor. Select Save draft to keep your changes.</p>

      <div className="studio-side-actions">
        <button className="secondary-action" onClick={() => {setMobileGuideOpen(false);setLearnerPreviewOpen(true);}}><Eye /> Preview as student</button>
        {nextStudioStep ? <button className="dialog-primary" disabled={!stepComplete(currentStudioStep)} onClick={() => {setMobileGuideOpen(false);showStudioStage(nextStudioStep.id);}}>Continue to {nextStudioStep.label} <ChevronRight /></button> : <button className="dialog-primary" disabled={saving || completedStudioSteps !== studioSteps.length} onClick={() => void saveCourse("review")}><ShieldCheck /> {saving ? "Submitting…" : "Submit for UCC review"}</button>}
        <button className="studio-quiet-action" disabled={saving || (draftStatus === "active" && !revisionId)} onClick={() => void saveCourse("draft")}><FileCheck2 /> {revisionId ? "Save revision" : "Save draft"}</button>
      </div>

      <details className="studio-outline-disclosure">
        <summary><BookOpen /><span><b>Course outline</b><small>{materials.length + courseActivities.length} learning items</small></span><ChevronDown /></summary>
        <div className="sequence-list">{materials.map((material, index) => <article key={`${material.title}-${index}`} className={material.kind.includes("check") ? "gate" : ""}><span>{material.kind === "Watch" ? <Video /> : material.kind === "Code" ? <Code2 /> : <FileText />}</span><div><b>{index + 1} · {material.kind}</b><p>{material.title}</p></div><CheckCircle2 /></article>)}{courseActivities.map((activity, index) => <article key={activity.id} className="programme-activity"><span>{activity.kind === "inline" ? <FileCheck2 /> : activity.kind === "colab" ? <Code2 /> : <FlaskConical />}</span><div><b>{materials.length + index + 1} · {activity.kind === "inline" ? "Section activity" : activity.kind === "colab" ? "Colab" : "Virtual lab"}</b><p>{activity.title}</p></div>{activity.required ? <ShieldCheck /> : <CheckCircle2 />}</article>)}{assessmentModes.length > 0 && <article className="gate"><span><FileCheck2 /></span><div><b>{materials.length + courseActivities.length + 1} · Assessment</b><p>{assessmentModes.join(" · ")}</p></div><ShieldCheck /></article>}</div>
        <div className="release-rule"><ShieldCheck /><p><b>Progress rule</b>{assessmentRequired(design.certificate.awardType) ? "Learners must pass the final assessment to meet the award requirements." : "This award uses participation or attendance evidence."}</p></div>
      </details>
    </aside>

    <Dialog open={tutorialOpen} onOpenChange={setTutorialOpen}><DialogContent className="studio-tutorial-dialog"><DialogHeader><p className="eyebrow">ANNOTATED FACILITATOR TUTORIAL</p><DialogTitle>Build an approval-ready UCC microcredential in six stages</DialogTitle><DialogDescription>Use the example to see what “complete” looks like. Green checks are generated from the same rules used before institutional approval.</DialogDescription></DialogHeader>
      <div className="studio-tutorial-callout"><ShieldCheck /><div><b>Safe to explore</b><p>Loading the example replaces only the unsaved editor state. Nothing enters your portfolio until you choose Save draft.</p></div></div>
      <div className="studio-tutorial-steps">{[
        ["1", "Blueprint", "Define the offer", "Complete the title, unique code, 80+ character value statement, audience, prerequisites, workload, language, delivery, pricing and accessibility commitment."],
        ["2", "Outcomes", "Align purpose and evidence", "Write at least two objectives and observable outcomes. Select a skill and assessment method for each, then organise the syllabus into purposeful sections."],
        ["3", "Content", "Build an accessible sequence", "Add text or readable HTML, files and approved links. Place every block in a section, map all outcomes, and provide a reviewed transcript for each video."],
        ["4", "Activities", "Require authentic practice", "Configure Colab or virtual-lab work with instructions, rubric, pass mark, attempts, due date and a clear required/optional certificate-gate decision."],
        ["5", "Assessment", "Collect defensible evidence", "Choose evidence modes, map every question to outcomes, add correct answers or criteria, marks, feedback and learner advice, then set attempts and pass mark."],
        ["6", "Quality & submit", "Test before governance", "Resolve every readiness exception, open each lesson and activity in Preview as student, save the draft, then submit the governed version for UCC review."],
      ].map(([number, title, lead, detail]) => <article key={number}><span>{number}</span><div><p>{title}</p><b>{lead}</b><small>{detail}</small></div></article>)}</div>
      <section className="studio-tutorial-key"><p className="eyebrow">HOW TO READ THE INDICATORS</p><div><span className="complete"><CheckCircle2 /></span><p><b>Green tick</b>Every required check in the stage is complete.</p></div><div><span className="pending"><Clock3 /></span><p><b>Clock</b>The side panel names the exact field or evidence still needed.</p></div><div><span className="optional"><Gauge /></span><p><b>Optional</b>Useful enrichment may be omitted, but any activity you add must be fully configured.</p></div></section>
      <footer className="studio-tutorial-actions"><div><a href="/tutorials/UCC-Facilitator-Course-Studio-Annotated-Guide.pdf" download><FileText /> PDF guide</a><a href="/tutorials/UCC-Facilitator-Course-Studio-Annotated-Guide.docx" download><FileCheck2 /> Editable Word guide</a></div><button className="dialog-primary" disabled={loadingIllustrativeCourse} onClick={() => { setTutorialOpen(false); void loadIllustrativeCourse(); }}><BookOpen /> {loadingIllustrativeCourse ? "Preparing…" : "Load the example now"}</button></footer>
    </DialogContent></Dialog>

    <Dialog open={learnerPreviewOpen} onOpenChange={setLearnerPreviewOpen}><DialogContent className="learner-preview-dialog"><DialogHeader><p className="eyebrow">LEARNER PORTAL PREVIEW</p><DialogTitle>{courseTitle || "Untitled microcredential"}</DialogTitle><DialogDescription>This is the learner-facing experience using the current unsaved studio state. Test lessons, Colab notebooks and virtual practicals before submission.</DialogDescription></DialogHeader><PublishedCourseExperience course={{ code: courseCode || "DRAFT", title: courseTitle || "Untitled microcredential", school: "Facilitator preview", progress: 0, modules: `${materials.length + courseActivities.length} learning activities`, accent: "teal", next: "Preview", discipline, description, materials, activities: courseActivities, assessmentConfig: { passMark, attempts, questions: approvedQuestions }, design, certificateEnabled, status: "preview", facilitatorName: "Course facilitator" }} onOpenActivity={openProgrammeActivityPreview} preview /></DialogContent></Dialog>

    <VideoTranscriptDialog key={`${courseCode}:${previewMaterial?.id ?? previewMaterial?.title ?? "none"}`} material={previewMaterial} courseCode={courseCode || "DRAFT"} preview activity={previewMaterial ? courseActivities.find((activity) => activity.kind === "inline" && activity.materialId === previewMaterial.id) ?? null : null} onClose={() => setPreviewMaterial(null)} />

    {accessibilityReview && <AccessibilityReviewDialog key={`${accessibilityReview.index}:${accessibilityReview.material.id || "block"}`} item={accessibilityReview} onClose={()=>setAccessibilityReview(null)} onSave={saveAccessibilityReview} />}

    {activityReview && <LessonActivityReviewDialog key={activityReview.activity.id} item={activityReview} courseCode={courseCode} outcomes={design.outcomes}
      availableLessons={materials.filter(lesson => lesson.id && !reviewActivities.some(activity => activity.kind === "inline" && activity.materialId === lesson.id))}
      suggestedLessonId={lessonLinkSuggestions.find(suggestion => suggestion.activityId === activityReview.activity.id)?.lesson.id}
      onApply={applyLessonActivity} onClose={() => setActivityReview(null)}
      onRelink={lesson => applyActivityLessonLinks([{ activityId: activityReview.activity.id, lesson }])}
      onRemove={() => {
        const activityId = activityReview.activity.id;
        rememberStudio(); setCourseActivities(items => items.filter(activity => activity.id !== activityId)); setActivityReview(null);
        toast.success("Activity removed from this draft", { description: "Save the draft to keep this change, or use Undo to restore the activity." });
      }} />}

    <Dialog open={Boolean(materialEdit)} onOpenChange={(open) => { if (!open) { setMaterialEdit(null); setMaterialActivityEdit(null); setMaterialActivityEnabled(false); setMaterialMediaSelected(false); } }}><DialogContent className="material-edit-dialog" onOpenAutoFocus={event => {
      if (!materialEdit?.gradingNotes) return;
      event.preventDefault();
      requestAnimationFrame(() => {
        const target = document.getElementById("material-activity-settings");
        target?.scrollIntoView({ block: "start" });
        target?.focus({ preventScroll: true });
      });
    }}><DialogHeader><p className="eyebrow">FACILITATOR CONTENT EDITOR</p><DialogTitle>{materialEdit?.gradingNotes ? "Edit activity grading" : "Edit learning content"}</DialogTitle><DialogDescription>Changes remain in the course draft until you save the course. Preview again before submission.</DialogDescription></DialogHeader>{materialEdit && <div className="material-edit-form"><div className="editor-form-grid"><label>Learning-block title<input value={materialEdit.material.title} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, title: event.target.value } } : current)} /></label><label>Section<select value={materialEdit.material.sectionId ?? ""} onChange={(event) => { const section = design.sections.find((item) => item.id === event.target.value); setMaterialEdit((current) => current ? { ...current, material: { ...current.material, sectionId: event.target.value, sectionTitle: section?.title ?? current.material.sectionTitle } } : current); }}><option value="">Choose section</option>{design.sections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}</select></label><label>Author / source<input value={courseAuthorSource(materialEdit.material.source)} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, source: event.target.value } } : current)} /></label><label>Estimated minutes<input type="number" min="1" value={materialEdit.material.estimatedMinutes ?? 5} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, estimatedMinutes: Math.max(1, Number(event.target.value) || 1) } } : current)} /></label></div><fieldset className="studio-outcome-review"><legend>Lesson outcome alignment</legend>{materialEdit.material.alignmentReason && <p>AI rationale: {materialEdit.material.alignmentReason}</p>}{design.outcomes.map(o=><label key={o.id}><input type="checkbox" checked={materialEdit.material.outcomeIds?.includes(o.id)||false} onChange={event=>setMaterialEdit(current=>current?{...current,material:{...current.material,outcomeIds:event.target.checked?[...(current.material.outcomeIds||[]),o.id]:(current.material.outcomeIds||[]).filter(id=>id!==o.id),alignmentConfirmed:false}}:current)}/>{o.statement}</label>)}<label><input type="checkbox" checked={materialEdit.material.alignmentConfirmed!==false} onChange={event=>setMaterialEdit(current=>current?{...current,material:{...current.material,alignmentConfirmed:event.target.checked}}:current)}/>I confirm these outcome links</label>{materialEdit.material.developmentPending&&<label><input type="checkbox" onChange={event=>setMaterialEdit(current=>current?{...current,material:{...current.material,developmentPending:!event.target.checked}}:current)}/>This outline block is now fully developed</label>}</fieldset><label>Licence / rights note<input value={materialEdit.material.license ?? ""} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, license: event.target.value } } : current)} /></label>{materialEdit.material.readableHtml !== undefined && <label>Editable learner text<div className="material-edit-toolbar" aria-label="Learner text formatting"><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runMaterialEditorCommand("bold")}><b>B</b> Bold</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runMaterialEditorCommand("italic")}><i>I</i> Italic</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runMaterialEditorCommand("formatBlock", "h2")}>H2</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => runMaterialEditorCommand("insertUnorderedList")}>• List</button><label className="material-toolbar-upload"><FileText /> Insert picture / drawing / chart<input type="file" accept="image/*" onChange={(event) => { const image = event.target.files?.[0]; if (image) void uploadMaterialPicture(image); event.currentTarget.value = ""; }} /></label></div><div className="material-link-tools"><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={insertMaterialHyperlink}>🔗 Add hyperlink to selected text</button><input type="url" value={materialPictureUrl} onChange={(event) => setMaterialPictureUrl(event.target.value)} placeholder="Or paste an HTTPS image address" /><button type="button" onClick={insertMaterialPictureUrl}>Insert image</button></div>{materialMediaSelected && <div className="media-placement-toolbar" aria-label="Selected image placement controls"><span><GripVertical /> Selected image</span><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => moveSelectedMaterialMedia("up")}>Move up</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => moveSelectedMaterialMedia("down")}>Move down</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => placeSelectedMaterialMedia("left")}>Left</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => placeSelectedMaterialMedia("center")}>Centre</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => placeSelectedMaterialMedia("right")}>Right</button><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => placeSelectedMaterialMedia("full")}>Full row</button><select aria-label="Selected image size" defaultValue="large" onChange={(event) => sizeSelectedMaterialMedia(event.target.value as "small" | "medium" | "large" | "full")}><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option><option value="full">Full width</option></select></div>}<div ref={materialEditorRef} className="material-rich-edit" contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: materialEdit.material.readableHtml ?? "" }} onClick={(event) => selectMaterialMedia(event.target)} onInput={(event) => { const html = event.currentTarget.innerHTML; setMaterialEdit((current) => current ? { ...current, material: { ...current.material, readableHtml: html } } : current); }} /></label>}<section className="material-activity-config"><header><div><p className="eyebrow">BUILD CONTENT · LEARNING ACTIVITY & SECTION COMPLETION</p><h3 id="material-activity-settings" tabIndex={-1}>Configure the activity that belongs to this lesson</h3>{materialEdit.gradingNotes && <p role="status">{materialEdit.gradingNotes.join(" ")}</p>}<p>Use this when the lesson asks the learner to produce evidence such as a written response, timeline, drawing, chart, uploaded file or link.</p></div><label className="activity-enable-toggle"><input type="checkbox" checked={materialActivityEnabled} onChange={(event) => setMaterialActivityEnabled(event.target.checked)} /> This learning block includes a graded activity</label></header>{materialActivityEnabled && materialActivityEdit && <div className="material-activity-fields"><div className="activity-rule-banner"><ShieldCheck /><div><b>Completion rule</b><span>{materialActivityEdit.required ? "This activity must be passed and feedback recorded before the section becomes Complete." : "This activity is optional and does not block section completion."}</span></div></div><div className="editor-form-grid"><label>Activity title<input value={materialActivityEdit.title} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, title: event.target.value } : current)} /></label><label>Learner response format<select value={materialActivityEdit.responseType ?? "long_text"} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, responseType: event.target.value as CourseActivity["responseType"], ...(["file", "image"].includes(event.target.value) && current.gradingMode === "rule" ? { gradingMode: "facilitator" as const } : {}) } : current)}><option value="short_text">Short text answer</option><option value="long_text">Long response / essay</option><option value="image">Image, drawing or chart</option><option value="file">Upload document / evidence file</option><option value="link">Submit evidence link</option></select></label>{["short_text","long_text"].includes(materialActivityEdit.responseType ?? "long_text") && <label>How may the learner enter text?<select value={materialActivityEdit.responseEntryMode ?? "either"} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, responseEntryMode: event.target.value as ResponseEntryMode } : current)}><option value="either">Type or paste</option><option value="type">Type only · block paste</option><option value="paste">Paste only · block direct typing</option></select><span>Set this separately for every learning activity.</span></label>}<label>Grading method<select value={materialActivityEdit.interactive ? "rule" : materialActivityEdit.lti ? "lti" : materialActivityEdit.gradingMode === "facilitator" || materialActivityEdit.gradingMode === "rule" ? materialActivityEdit.gradingMode : materialActivityEdit.gradingTiming === "instant" ? "instant" : "delayed"} disabled={Boolean(materialActivityEdit.interactive || materialActivityEdit.lti || materialActivityEdit.lab)} onChange={(event) => {
          const choice = event.target.value;
          setMaterialActivityEdit(current => current ? { ...current, gradingMode: choice === "facilitator" || choice === "rule" ? choice : "ai_auto", gradingTiming: choice === "instant" ? "instant" : undefined } : current);
        }}>{(materialActivityEdit.interactive || !["file","image"].includes(materialActivityEdit.responseType ?? "")) && <option value="rule">{materialActivityEdit.interactive ? "Instant answer key" : "Instant answer key for text or link"}</option>}{materialActivityEdit.lti && <option value="lti">Registered external tool grade</option>}<option value="facilitator">Facilitator marking</option><option value="delayed">Delayed automated marking</option><option value="instant">Instant automated marking</option></select><span>Instant automated marking saves the evidence for later grading if the result takes longer.</span></label><label>Pass mark (%)<input type="number" value={ACTIVITY_PASS_MARK} readOnly /></label><label>Maximum mark<input type="number" min="1" max="1000" value={materialActivityEdit.maxMark ?? 100} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, maxMark: Math.max(1, Number(event.target.value) || 1) } : current)} /></label><label>Attempts allowed<input type="number" min="1" max="20" value={materialActivityEdit.attemptsAllowed} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, attemptsAllowed: Math.min(20, Math.max(1, Number(event.target.value) || 1)) } : current)} /></label><label>Activity deadline (optional, Ghana time)<input type="datetime-local" value={calendarEventTime(materialActivityEdit.dueAt)?.slice(0,16) || ""} onChange={event => { const dueAt = calendarEventTime(event.target.value) ?? undefined; setMaterialActivityEdit(current => current ? { ...current, dueAt } : current); }} /></label></div><label>Activity instructions<textarea value={materialActivityEdit.instructions} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, instructions: event.target.value } : current)} placeholder="Tell the learner exactly what to produce and submit." /></label><section className="activity-prompt-image-editor"><header><div><b>Activity picture / drawing / chart (optional)</b><span>Add visual instructions, then choose where the image should sit in the learner activity.</span></div><label className="material-toolbar-upload"><Upload /> Upload activity image<input type="file" accept="image/*" onChange={(event) => { const image = event.target.files?.[0]; if (image) void uploadActivityPromptImage(image); event.currentTarget.value = ""; }} /></label></header>{materialActivityEdit.promptImageUrl ? <div className="activity-prompt-image-config"><figure><img src={materialActivityEdit.promptImageUrl} alt={materialActivityEdit.promptImageAlt || "Activity illustration"} /></figure><div className="editor-form-grid"><label>Placement<select value={materialActivityEdit.promptImagePlacement ?? "above"} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, promptImagePlacement: event.target.value as CourseActivity["promptImagePlacement"] } : current)}><option value="above">Above instructions</option><option value="below">Below instructions</option><option value="left">Left of instructions</option><option value="right">Right of instructions</option></select></label><label>Image size<select value={materialActivityEdit.promptImageSize ?? "medium"} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, promptImageSize: event.target.value as CourseActivity["promptImageSize"] } : current)}><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option><option value="full">Full width</option></select></label><label>Alternative text<input value={materialActivityEdit.promptImageAlt ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, promptImageAlt: event.target.value } : current)} placeholder="Describe the image for accessibility" /></label></div><button type="button" className="secondary-action danger" onClick={() => setMaterialActivityEdit((current) => current ? { ...current, promptImageUrl: undefined, promptImageAlt: undefined } : current)}>Remove activity image</button></div> : <p className="activity-image-empty">No activity image added.</p>}</section><p className="activity-required-checkbox"><FileCheck2 /> Required for section completion. Learners must score 70% and receive feedback.</p>{materialActivityEdit.lti ? <p>This activity receives its grade from the registered external learning tool. Edit or preview it through Add H5P or another connected activity. Set attempt limits in that tool.</p> : materialActivityEdit.interactive ? <ActivityMarkingGuide activity={materialActivityEdit} /> : materialActivityEdit.gradingMode === "rule" ? <><label>Approved correct answer / answer rule<textarea value={materialActivityEdit.correctAnswer ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, correctAnswer: event.target.value } : current)} placeholder="Enter one accepted answer per line. The rule grader ignores case and repeated spaces." /></label><div className="editor-form-grid"><label>Feedback when passed<textarea value={materialActivityEdit.feedbackCorrect ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, feedbackCorrect: event.target.value } : current)} /></label><label>Feedback when not passed<textarea value={materialActivityEdit.feedbackIncorrect ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, feedbackIncorrect: event.target.value } : current)} /></label></div></> : <><label>Facilitator-approved marking rubric<textarea value={materialActivityEdit.rubric ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, rubric: event.target.value } : current)} placeholder="List the criteria and mark allocation. The AI must grade only against this rubric." /></label><StudioEssayRubric activity courseCode={courseCode} title={courseTitle} prompt={materialActivityEdit.instructions} points={materialActivityEdit.maxMark??100}
        outcomes={design.outcomes.filter(outcome=>materialEdit.material.outcomeIds?.includes(outcome.id))} lesson={materialEdit.material.plainText} onApply={rubric=>setMaterialActivityEdit(current=>current?{...current,rubric}:current)} /><label>Learner improvement guidance<textarea value={materialActivityEdit.learnerAdvice ?? ""} onChange={(event) => setMaterialActivityEdit((current) => current ? { ...current, learnerAdvice: event.target.value } : current)} placeholder="Optional guidance the AI should reinforce after marking." /></label></>}<div className="activity-feedback-lock"><MessageSquareText /><div><b>Feedback is compulsory</b><span>A mark alone cannot clear this activity. The platform records a pass only when feedback is returned and the configured pass mark is met.</span></div></div></div>}</section><div className="material-linked-video"><label>Supporting video link (optional)<input type="url" value={materialEdit.material.linkedVideoUrl ?? ""} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, linkedVideoUrl: event.target.value } } : current)} placeholder="https://youtube.com/watch?v=…" /></label><label>How should the supporting video open?<select value={materialEdit.material.linkedVideoDisplay ?? "in_frame"} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, linkedVideoDisplay: event.target.value as "in_frame" | "new_tab" } } : current)}><option value="in_frame">Play inside the learner content frame</option><option value="new_tab">Open in a separate browser tab</option></select></label></div>{materialEdit.material.url !== undefined && <><label>Resource or video URL<input type="url" value={materialEdit.material.url ?? ""} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, url: event.target.value } } : current)} /></label>{materialEdit.material.kind === "Watch" && <label>Video opening mode<select value={materialEdit.material.displayMode ?? "in_frame"} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, displayMode: event.target.value as "in_frame" | "new_tab" } } : current)}><option value="in_frame">Play inside the course frame</option><option value="new_tab">Open in a new browser tab</option></select></label>}</>}{(materialEdit.material.kind === "Watch" || materialEdit.material.transcript !== undefined) && <label>Reviewed transcript<textarea value={materialEdit.material.transcript ?? ""} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, transcript: event.target.value, transcriptPublished: Boolean(event.target.value.trim()) } } : current)} /></label>}<div className="material-edit-accessibility"><label><input type="checkbox" checked={Boolean(materialEdit.material.accessibilityChecked)} onChange={(event) => setMaterialEdit((current) => current ? { ...current, material: { ...current.material, accessibilityChecked: event.target.checked } } : current)} /> I reviewed keyboard access, readable content and any captions or transcript</label></div><footer><button type="button" className="secondary-action" onClick={() => { setMaterialEdit(null); setMaterialActivityEdit(null); setMaterialActivityEnabled(false); setMaterialMediaSelected(false); }}>Cancel</button><button type="button" className="dialog-primary" onClick={saveMaterialEditor}><CheckCircle2 /> Save content changes</button></footer></div>}</DialogContent></Dialog>

    <Dialog open={Boolean(previewQuestion)} onOpenChange={(open) => !open && setPreviewQuestion(null)}><DialogContent className="question-preview-dialog"><DialogHeader><p className="eyebrow">QUESTION BANK PREVIEW</p><DialogTitle>{previewQuestion?.type ?? "Assessment question"}</DialogTitle><DialogDescription>Review the learner-facing question and its answer key before accepting it into the editor.</DialogDescription></DialogHeader>{previewQuestion && <div className="question-bank-preview-body"><section><b>Question</b><p>{previewQuestion.prompt}</p></section>{previewQuestion.options?.length > 0 && <section><b>Answer options</b><div className="question-preview-options">{previewQuestion.options.map((option, index) => <span className={option === previewQuestion.correctAnswer ? "correct" : ""} key={`${option}-${index}`}>{String.fromCharCode(65 + index)}. {option}{option === previewQuestion.correctAnswer ? " · Correct" : ""}</span>)}</div></section>}{previewQuestion.pairs?.length ? <section><b>Matching answer key</b>{previewQuestion.pairs.map((pair, index) => <p key={index}>{pair.left} → {pair.right}</p>)}</section> : null}{previewQuestion.correctAnswer && !previewQuestion.options?.length && <section><b>Accepted / model answer</b><p>{previewQuestion.correctAnswer}</p></section>}{previewQuestion.assessmentSources?.length ? <p><b>Reviewed source:</b> {previewQuestion.assessmentSources.map(source => source.title).join(", ")}</p> : null}{previewQuestion.videoTranscript && <p><b>Video clip transcript:</b> {previewQuestion.videoTranscript}</p>}<QuestionMarkingGuide question={previewQuestion} /><footer><button type="button" className="secondary-action" onClick={() => setPreviewQuestion(null)}>Close preview</button><button type="button" className="secondary-action" onClick={() => { setStep("assessment"); loadQuestionIntoEditor(previewQuestion); setPreviewQuestion(null); }}><Pencil /> Edit question</button><button type="button" className="secondary-action" onClick={() => approveQuestionForAssessment(previewQuestion, true)}><CheckCircle2 /> Approve and review next</button><button type="button" className="dialog-primary" onClick={() => approveQuestionForAssessment(previewQuestion)}><CheckCircle2 /> Approve for assessment</button></footer></div>}</DialogContent></Dialog>

    <Dialog open={Boolean(previewPractical)} onOpenChange={(open) => !open && setPreviewPractical(null)}><DialogContent className="virtual-lab-dialog"><DialogHeader><p className="eyebrow">PROGRAMME DESIGN · FACILITATOR PREVIEW</p><DialogTitle>{previewPractical?.title}</DialogTitle><DialogDescription>Test the complete learner activity before adding it to this programme</DialogDescription></DialogHeader>{previewPractical && <VirtualPracticalRunner key={`studio-preview-${previewPractical.id}`} practical={previewPractical} preview onSubmitted={async () => {}} onPreviewComplete={() => setPreviewedPracticalIds((items) => items.includes(previewPractical.id) ? items : [...items, previewPractical.id])} />}</DialogContent></Dialog>

    <Dialog open={Boolean(previewResource)} onOpenChange={(open) => { if (!open) { setPreviewResource(null); setResourceTranscript(""); setTranscriptFileName(""); setTranscriptSource(""); } }}><DialogContent className="resource-dialog"><DialogHeader><p className="eyebrow">QUALITY, LICENCE AND TRANSCRIPT REVIEW</p><DialogTitle>{previewResource?.title}</DialogTitle><DialogDescription>{previewResource?.source} · {previewResource?.license}</DialogDescription></DialogHeader><div className={previewResource?.type === "Watch" ? "resource-transcript-layout" : ""}><div><div className="resource-frame"><iframe src={previewResource?.url} title={previewResource?.title ?? "Open resource review"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div><button className="frame-fallback" onClick={() => previewResource && window.open(previewResource.externalUrl, "_blank", "noopener,noreferrer")}>{previewResource?.source.includes("YouTube") ? "Open on YouTube and select Show transcript" : "Open original source if the frame is restricted"}</button></div>{previewResource?.type === "Watch" && <section className="transcript-authoring"><div><p className="eyebrow">ACCESSIBLE VIDEO TRANSCRIPT</p><h3>Extract, review and decide whether to publish</h3><p>Retrieve an available YouTube caption track, correct it for accuracy, then publish it with the video or keep it facilitator-only.</p></div>{previewResource.source.includes("YouTube") && <button className="extract-transcript" disabled={extractingTranscript} onClick={extractYoutubeTranscript}><FileText /> {extractingTranscript ? "Extracting captions…" : "Extract available YouTube transcript"}</button>}<div className="transcript-actions"><label>Transcript language<select value={transcriptLanguage} onChange={(event) => setTranscriptLanguage(event.target.value)}><option>English</option><option>French</option><option>Akan</option><option>Other</option></select></label><label className="transcript-upload"><FileText /> {transcriptFileName || "Import TXT, SRT or VTT"}<input type="file" accept=".txt,.srt,.vtt,text/plain,text/vtt,application/x-subrip" onChange={(event) => handleTranscriptFile(event.target.files?.[0])} /></label></div><label>Editable transcript for facilitator review<textarea value={resourceTranscript} onChange={(event) => { setResourceTranscript(event.target.value); if (!transcriptSource) setTranscriptSource("Facilitator edited"); }} placeholder="Extract available captions, paste a transcript, or import a caption file. Keep useful timestamps, for example: 00:01:15 — Key concept…" /></label><div className={`transcript-publish-choice ${publishTranscript ? "enabled" : ""}`}><div><b>Publish transcript with this video</b><span>{publishTranscript ? "Learners will see the reviewed transcript beside the embedded video." : "The transcript remains in the facilitator course record and learners see the video only."}</span></div><Switch checked={publishTranscript} onCheckedChange={setPublishTranscript} /></div><footer><span>{resourceTranscript.split(/\s+/).filter(Boolean).length} words · {transcriptSource || "No source yet"}</span><b>{resourceTranscript.trim() ? "Ready for facilitator decision" : publishTranscript ? "Transcript required to publish" : "Video-only publishing selected"}</b></footer></section>}</div><div className="judgement-grid"><label><input type="checkbox" defaultChecked /> Relevant to learning outcomes</label><label><input type="checkbox" defaultChecked /> Appropriate academic quality</label><label><input type="checkbox" defaultChecked /> Licence and attribution checked</label><label><input type="checkbox" defaultChecked /> Transcript reviewed for accuracy</label></div><div className="publish-actions"><button className="secondary-action" onClick={() => setPreviewResource(null)}>Reject resource</button><button className="dialog-primary" onClick={() => previewResource && addResource(previewResource)}><CheckCircle2 /> {publishTranscript ? "Publish video with transcript" : "Publish video only"}</button></div></DialogContent></Dialog>
  </div>;
}

function IdentityRegister() {
  const [cases, setCases] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/identity-register");
      const result = await response.json() as { cases?: VerificationRecord[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "The identity register could not be loaded.");
      setCases(result.cases ?? []);
    } catch (error) { toast.error(error instanceof Error ? error.message : "The identity register could not be loaded."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const decide = async (email: string, decision: "approve" | "reject") => {
    const response = await fetch("/api/admin/identity-verifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, decision }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) return toast.error(result.error ?? "The verification decision could not be saved.");
    toast.success(decision === "approve" ? "Identity verified" : "Identity not verified"); await load();
  };
  return <section className="page-panel identity-register"><div className="page-title"><div><p className="eyebrow">RESTRICTED VERIFICATION REGISTER</p><h2>National ID and live-photo album</h2><p>Compare each assigned pair side by side. Access is recorded and restricted to authorised reviewers.</p></div><span className="access-badge"><ShieldCheck /> {cases.length} assigned</span></div>{loading && <div className="empty-state">Loading protected identity cases…</div>}<div className="identity-album">{cases.map((record) => <article key={record.email}><header><div className="verification-person"><span>{record.full_name.split(/\s+/).map((part) => part[0]).slice(0,2).join("")}</span><div><b>{record.full_name}</b><p>{record.role} · {record.email}</p><small>{record.nationality} · {record.gender} · Born {record.date_of_birth} · {record.id_type} ending {record.id_last4}</small></div></div><em>Pending comparison</em></header><div className="album-pair"><section><b>National ID</b><iframe src={`/api/admin/identity-file?email=${encodeURIComponent(record.email)}&kind=id`} title={`${record.full_name} national ID`} /></section><section><b>Live selfie</b><img src={`/api/admin/identity-file?email=${encodeURIComponent(record.email)}&kind=selfie`} alt={`Live verification selfie submitted by ${record.full_name}`} /></section></div><div className="album-bio"><span><b>Date of birth</b>{record.date_of_birth}</span><span><b>Phone</b>{record.phone}</span><span><b>Address</b>{record.address || "Not provided"}</span></div><footer><button className="reject" onClick={() => decide(record.email, "reject")}>Not verified</button><button className="approve" onClick={() => decide(record.email, "approve")}><CheckCircle2 /> Verify identity</button></footer></article>)}{!loading && cases.length === 0 && <div className="empty-state">No identity cases are assigned to you.</div>}</div></section>;
}

function TestingSandbox({ onCourse, onLive, onAssessment, onFacilitator }: { onCourse: (course: Course) => void, onLive: () => void, onAssessment: () => void, onFacilitator: () => void }) {
  const demoCourses = courses.filter((course) => course.code.startsWith("DEMO"));
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const mark = (key: string, action: () => void) => { setChecks((items) => ({ ...items, [key]: true })); action(); };
  const tests = [
    { key: "mixed", label: "Watch, read and code", detail: "Open DEMO 101 and switch between all three activity modes.", action: () => onCourse(demoCourses[0]) },
    { key: "gate", label: "Objective progression gate", detail: "Pause the lesson, answer the compulsory item and unlock progression.", action: () => onCourse(demoCourses[2]) },
    { key: "live", label: "Live classroom room", detail: "Open the scheduled-room details and launch attendance tracking.", action: onLive },
    { key: "assessment", label: "Objective and optional essay", detail: "Open a dummy assessment attempt and save a response.", action: onAssessment },
    { key: "facilitator", label: "Facilitator publishing", detail: "Search resources, preview an iframe and publish the dummy module.", action: onFacilitator },
  ];
  return <div className="testing-layout">
    <section className="page-panel"><div className="page-title"><div><p className="eyebrow">SAFE TEST DATA</p><h2>Feature testing sandbox</h2><p>Use these dummy courses to test platform behaviour without affecting academic records.</p></div><button className="secondary-action" onClick={() => { setChecks({}); toast.success("Sandbox progress reset"); }}><Settings size={17} /> Reset tests</button></div>
      <div className="demo-course-grid">{demoCourses.map((course) => <article key={course.code}><div className={`demo-icon ${course.accent}`}><BookOpen /></div><span>{course.code} · TEST COURSE</span><h3>{course.title}</h3><p>{course.school}</p><Progress value={course.progress} /><button onClick={() => onCourse(course)}>Open dummy course <ChevronRight /></button></article>)}</div>
    </section>
    <aside className="test-checklist"><div className="test-header"><div><p className="eyebrow">INTERACTION CHECKLIST</p><h2>{Object.values(checks).filter(Boolean).length} of {tests.length} tested</h2></div><Progress value={(Object.values(checks).filter(Boolean).length / tests.length) * 100} /></div>
      <div className="test-items">{tests.map((test, index) => <button key={test.key} className={checks[test.key] ? "passed" : ""} onClick={() => mark(test.key, test.action)}><span>{checks[test.key] ? <CheckCircle2 /> : index + 1}</span><div><b>{test.label}</b><p>{test.detail}</p></div><ChevronRight /></button>)}</div>
      <div className="sandbox-note"><ShieldCheck /><p><b>Testing mode</b>All results are dummy interactions. Resetting removes only the checklist indicators.</p></div>
    </aside>
  </div>;
}

function ProfileEditor({ profile, onUpdated }: { profile: AccountProfile; onUpdated: (profile: AccountProfile) => void }) {
  const [form, setForm] = useState({ fullName: profile.fullName, dateOfBirth: profile.dateOfBirth ?? "", gender: profile.gender ?? "", nationality: profile.nationality ?? "Ghanaian", phone: profile.phone ?? "", address: profile.address ?? "", educationLevel: profile.educationLevel ?? "", occupation: profile.occupation ?? "", organisation: profile.organisation ?? "", interests: (profile.interests ?? []).join(", "), preferredLanguage: profile.preferredLanguage ?? "English", accessibilityNeeds: profile.accessibilityNeeds ?? "", idType: profile.idType ?? "Ghana Card", idNumber: "", consent: false });
  const [idDocumentKey, setIdDocumentKey] = useState("");
  const [selfieKey, setSelfieKey] = useState("");
  const [uploading, setUploading] = useState<"id" | "selfie" | null>(null);
  const [saving, setSaving] = useState(false);
  const replacingIdentity = Boolean(idDocumentKey || selfieKey);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  const upload = async (file: File | undefined, kind: "id" | "selfie") => {
    if (!file) return;
    setUploading(kind);
    const body = new FormData(); body.append("file", file); body.append("kind", kind === "id" ? "national-id" : "selfie");
    try {
      const response = await fetch("/api/identity-uploads", { method: "POST", body });
      const result = await response.json() as { key?: string; error?: string };
      if (!response.ok || !result.key) throw new Error(result.error ?? "Identity evidence could not be uploaded.");
      if (kind === "id") setIdDocumentKey(result.key); else setSelfieKey(result.key);
      toast.success(kind === "id" ? "National ID ready" : "Live selfie ready", { description: "Submit the profile to send both items for restricted verification." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Identity evidence could not be uploaded."); }
    finally { setUploading(null); }
  };
  const save = async () => {
    const required = [form.fullName, form.dateOfBirth, form.gender, form.nationality, form.phone, form.address];
    if (required.some((value) => !value.trim())) return toast.error("Complete every required biodata field.");
    if (replacingIdentity && (!idDocumentKey || !selfieKey || !form.idNumber.trim() || !form.consent)) return toast.error("Upload both identity images, enter the ID number and confirm consent.");
    setSaving(true);
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ fullName: form.fullName, dateOfBirth: form.dateOfBirth, gender: form.gender, nationality: form.nationality, phone: form.phone, address: form.address, educationLevel: form.educationLevel, occupation: form.occupation, organisation: form.organisation, interests: form.interests.split(",").map((item) => item.trim()).filter(Boolean), preferredLanguage: form.preferredLanguage, accessibilityNeeds: form.accessibilityNeeds, ...(replacingIdentity ? { idType: form.idType, idLast4: form.idNumber.slice(-4), idDocumentKey, selfieKey } : {}) }) });
      const result = await response.json() as { profile?: { email: string; full_name: string; role: PortalRole; status: string; identity_status?: string; date_of_birth?: string; gender?: string; nationality?: string; phone?: string; address?: string; id_type?: string; id_last4?: string; student_number?: string; education_level?: string; occupation?: string; organisation?: string; interests_json?: string; preferred_language?: string; accessibility_needs?: string }; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error ?? "The profile could not be saved.");
      onUpdated({ email: result.profile.email, fullName: result.profile.full_name, role: result.profile.role, status: result.profile.status, identityStatus: result.profile.identity_status, dateOfBirth: result.profile.date_of_birth, gender: result.profile.gender, nationality: result.profile.nationality, phone: result.profile.phone, address: result.profile.address, idType: result.profile.id_type, idLast4: result.profile.id_last4, studentNumber: result.profile.student_number, educationLevel: result.profile.education_level, occupation: result.profile.occupation, organisation: result.profile.organisation, interests: (() => { try { return JSON.parse(result.profile!.interests_json || "[]") as string[]; } catch { return []; } })(), preferredLanguage: result.profile.preferred_language, accessibilityNeeds: result.profile.accessibility_needs });
      setIdDocumentKey(""); setSelfieKey(""); setForm((current) => ({ ...current, idNumber: "", consent: false }));
      toast.success(replacingIdentity ? "Profile saved and identity review requested" : "Profile details saved", { description: replacingIdentity ? "An assigned UCC reviewer will compare the national ID and live selfie." : "Your permanent biodata is up to date." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The profile could not be saved."); }
    finally { setSaving(false); }
  };
  const status = (profile.identityStatus ?? "not_submitted").replaceAll("_", " ");
  return <div className="profile-editor"><div className="profile-summary"><span className="avatar large">{profile.fullName.split(/\s+/).map((part) => part[0]).slice(0,2).join("")}</span><div><h3>{profile.fullName}</h3><p>{profile.email} · {profile.role}</p><span className={`identity-status ${profile.identityStatus ?? "not_submitted"}`}><ShieldCheck /> Identity {status}</span></div></div><section><p className="eyebrow">PERMANENT BIO DATA</p><div className="profile-form-grid"><label>Full legal name<input value={form.fullName} onChange={(event) => update("fullName", event.target.value)} /></label><label>Verified sign-in email<input value={profile.email} readOnly /></label><label>Date of birth<input type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} /></label><label>Gender<select value={form.gender} onChange={(event) => update("gender", event.target.value)}><option value="">Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label>Nationality<input value={form.nationality} onChange={(event) => update("nationality", event.target.value)} /></label><label>Phone number<input type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></label>{profile.role === "learner" && <label>Learner number<input value={profile.studentNumber ?? "Pending"} readOnly /></label>}{profile.role === "learner" && <label>Education level<input value={form.educationLevel} onChange={(event) => update("educationLevel", event.target.value)} /></label>}{profile.role === "learner" && <label>Occupation or role<input value={form.occupation} onChange={(event) => update("occupation", event.target.value)} /></label>}{profile.role === "learner" && <label>Organisation or school<input value={form.organisation} onChange={(event) => update("organisation", event.target.value)} /></label>}{profile.role === "learner" && <label>Preferred language<input value={form.preferredLanguage} onChange={(event) => update("preferredLanguage", event.target.value)} /></label>}{profile.role === "learner" && <label className="full-field">Learning interests<input value={form.interests} onChange={(event) => update("interests", event.target.value)} placeholder="Comma-separated disciplines" /></label>}<label className="full-field">Residential address<textarea value={form.address} onChange={(event) => update("address", event.target.value)} /></label>{profile.role === "learner" && <label className="full-field">Accessibility and learning support<textarea value={form.accessibilityNeeds} onChange={(event) => update("accessibilityNeeds", event.target.value)} placeholder="Optional support needs" /></label>}</div></section><section className="profile-evidence"><div><p className="eyebrow">IDENTITY EVIDENCE</p><h3>Submit new evidence for verification</h3><p>Your current ID is recorded as {profile.idType ?? "national ID"}{profile.idLast4 ? ` ending ${profile.idLast4}` : ""}. Uploading new evidence requires both the ID and a current live selfie.</p></div><div className="identity-grid"><label>ID type<select value={form.idType} onChange={(event) => update("idType", event.target.value)}><option>Ghana Card</option><option>Passport</option><option>National ID</option></select></label><label>ID number<input value={form.idNumber} onChange={(event) => update("idNumber", event.target.value)} placeholder="Only the last four digits are retained" /></label></div><div className="evidence-grid"><label className={idDocumentKey ? "evidence-ready" : ""}><FileText /><b>{idDocumentKey ? "National ID ready" : "Upload national ID"}</b><span>Clear front image or PDF · maximum 8 MB</span><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => upload(event.target.files?.[0], "id")} />{uploading === "id" && <em>Uploading securely…</em>}</label><LiveSelfieCapture ready={Boolean(selfieKey)} uploading={uploading === "selfie"} onCaptured={(file) => upload(file, "selfie")} /></div>{replacingIdentity && <label className="identity-consent"><input type="checkbox" checked={form.consent} onChange={(event) => update("consent", event.target.checked)} /><span>I consent to restricted UCC processing of my national ID and facial image for identity verification.</span></label>}</section><button className="dialog-primary profile-save" disabled={saving || Boolean(uploading)} onClick={save}><ShieldCheck /> {saving ? "Saving profile…" : replacingIdentity ? "Save and submit for verification" : "Save profile details"}</button></div>;
}

function UtilityDialog({ value, profile, onProfileUpdated, onClose }: { value: "notifications" | "support" | "preferences" | "profile" | "assessment" | null; profile: AccountProfile; onProfileUpdated: (profile: AccountProfile) => void; onClose: () => void }) {
  const roleName = profile.role === "learner" ? "Learner" : profile.role === "facilitator" ? "Facilitator" : "Administrator";
  const title = value === "notifications" ? "Notifications" : value === "support" ? `${roleName} support` : value === "preferences" ? "Preferences" : value === "profile" ? `${roleName} profile` : "Assessment attempt";
  return <Dialog open={Boolean(value)} onOpenChange={(open) => !open && onClose()}><DialogContent className={value === "profile" ? "utility-dialog profile-dialog" : "utility-dialog"}><DialogHeader><p className="eyebrow">UCC MICROCREDENTIALS</p><DialogTitle>{title}</DialogTitle><DialogDescription>{value === "assessment" ? "Complete the objective item and optional essay response." : value === "profile" ? "Complete biodata and submit current identity evidence for restricted UCC verification." : "Manage this area without leaving your role-protected workspace."}</DialogDescription></DialogHeader>
    {value === "notifications" && <DeliveryWorkspace area="notifications" role={profile.role}/>}
    {value === "support" && <SupportWorkspace role={profile.role}/>}
    {value === "preferences" && <DeliveryWorkspace area="preferences" role={profile.role}/>}
    {value === "profile" && <ProfileEditor profile={profile} onUpdated={onProfileUpdated} />}
    {value === "assessment" && <DeliveryWorkspace area="assessments" role={profile.role}/>}
  </DialogContent></Dialog>;
}
