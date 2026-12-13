"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Eye } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { allowedAttempts, assessmentPassMark, questionsForAssessment, type AssessmentConfigRecord } from "@/lib/assessment-policy";
import { certificateTitle } from "@/lib/certificate-policy";
import { fetchCourseCatalogue } from "@/lib/course-client";
import { defaultCourseDesign, evaluateCourseQuality, type CourseDesign, type CourseMaterialRecord } from "@/lib/course-design";
import type { StructuredLearningActivity } from "@/lib/structured-learning-activities";

type Decision = {
  authorityName: string;
  meetingDate: string;
  reference: string;
  decision: "approved" | "approved_with_conditions";
  conditions: string;
  conditionsSatisfied: boolean;
  effectiveDate: string;
  reviewDate: string;
  documentReference: string;
  certificatePreapproved: boolean;
};
type ApprovalRecord = { [K in keyof Decision]?: Decision[K] | null };
export type CourseReviewRecord = {
  id: number;
  code: string;
  title: string;
  discipline: string;
  description: string;
  design: CourseDesign;
  materials: CourseMaterialRecord[];
  activities?: StructuredLearningActivity[];
  assessmentConfig?: AssessmentConfigRecord;
  status: string;
  facilitatorName: string;
  questionLimit: number;
  certificateEnabled: boolean;
  approvalRecord?: ApprovalRecord;
  versionNumber: number;
  submittedAt?: string | null;
  reviewComment?: string | null;
};

type DecisionStatus = "active" | "rejected";
type Quality = ReturnType<typeof evaluateCourseQuality>;
const queues = [
  { status: "pending_review", label: "Submitted" },
  { status: "active", label: "Published" },
  { status: "rejected", label: "Returned" },
] as const;
const toDate = new Intl.DateTimeFormat("en-GH", { dateStyle: "medium", timeZone: "Africa/Accra" });
const formatDate = (value?: string | null) => {
  if (!value) return "";
  const parsed = new Date(value.includes(" ") ? value.replace(" ", "T") + "Z" : value);
  return Number.isFinite(parsed.getTime()) ? toDate.format(parsed) : "";
};

function safeLink(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function CourseSubmissionDetails({ course }: { course: CourseReviewRecord }) {
  const design = course.design ?? defaultCourseDesign();
  const config = course.assessmentConfig ?? {};
  const questions = questionsForAssessment(config, course.questionLimit || 10);
  const materials = course.materials ?? [];
  const activities = course.activities ?? [];
  return <div className="course-submission-details">
    <section><h3>Course overview</h3>
      <p className="course-review-text">{course.description || "No description was submitted."}</p>
      <p><b>Award:</b> {course.certificateEnabled ? certificateTitle(design.certificate.awardType) : "No certificate"} · {design.expectedHours} learning hours
        {design.certificate.cpdHours ? ` · ${design.certificate.cpdHours} CPD hours` : ""}</p>
      <p><b>Academic home:</b> {design.programmeHome || "Not recorded"}{design.originatingUnit ? ` · Originating unit: ${design.originatingUnit}` : ""}</p>
      {design.intendedAudience && <p><b>Audience:</b> {design.intendedAudience}</p>}
      <h4>Learning outcomes</h4>
      {design.outcomes.length ? <ul>{design.outcomes.map(outcome => <li key={outcome.id}>{outcome.statement} <small>{outcome.assessmentMethod}</small></li>)}</ul> : <p>No outcomes were submitted.</p>}
    </section>
    <section><h3>Learning materials ({materials.length})</h3>
      {!materials.length && <p>{design.credentialStructure === "broader" ? `This credential uses its approved components: ${design.componentCredentialCodes.join(", ")}.` : "No learning materials were submitted."}</p>}
      {materials.map((item, index) => {
        const resource = safeLink(item.externalUrl) || safeLink(item.url);
        const video = safeLink(item.linkedVideoUrl);
        const section = item.sectionTitle || design.sections.find(section => section.id === item.sectionId)?.title;
        return <details key={item.id || index}><summary>{item.title}</summary>
          <p>{[section, item.kind, item.required === false ? "Optional" : "Required"].filter(Boolean).join(" · ")}</p>
          {item.plainText && <p className="course-review-text">{item.plainText}</p>}
          {item.transcript && item.transcriptPublished && <details><summary>Reviewed transcript</summary><p className="course-review-text">{item.transcript}</p></details>}
          <div className="course-review-links">
            {item.fileKey && <a href={`/api/course-materials?key=${encodeURIComponent(item.fileKey)}`} target="_blank" rel="noopener noreferrer">Open attachment</a>}
            {resource && <a href={resource} target="_blank" rel="noopener noreferrer">Open resource</a>}
            {video && video !== resource && <a href={video} target="_blank" rel="noopener noreferrer">Open linked video</a>}
          </div>
        </details>;
      })}
    </section>
    <section><h3>Activities ({activities.length})</h3>
      {!activities.length && <p>No separate activities were submitted.</p>}
      {activities.map((activity, index) => <details key={activity.id || index}><summary>{activity.title}</summary>
        <p>{activity.required ? "Required" : "Optional"} · {activity.passMark}% pass mark · {activity.attemptsAllowed} attempts</p>
        <p className="course-review-text">{activity.instructions}</p>
        {activity.rubric && <p className="course-review-text"><b>Marking rubric:</b> {activity.rubric}</p>}
        {activity.correctAnswer && <p><b>Answer:</b> {activity.correctAnswer}</p>}
      </details>)}
    </section>
    <section><h3>Final assessment ({questions.length} approved)</h3>
      {questions.length ? <p>{assessmentPassMark(config)}% pass mark · {allowedAttempts(config)} attempts. Answer keys are shown for review.</p> : <p>No approved final assessment questions were submitted.</p>}
      {questions.map((question, index) => <details key={question.id || index}><summary>Question {index + 1}: {question.prompt || question.type}</summary>
        <p>{question.type} · {Number(question.points) || 1} marks</p>
        {Boolean(question.options?.length) && <ul>{question.options?.map((option, i) => <li key={i}>{option}</li>)}</ul>}
        {question.correctAnswer && <p><b>Answer:</b> {question.correctAnswer}</p>}
        {Boolean(question.pairs?.length) && <ul>{question.pairs?.map((pair, i) => <li key={i}>{pair.left} → {pair.right}</li>)}</ul>}
        {question.scheme && <p className="course-review-text"><b>Marking scheme:</b> {question.scheme}</p>}
        {!!question.assessmentSources?.length && <p><b>Reviewed sources:</b> {question.assessmentSources.map(source => source.title).join("; ")}</p>}
      </details>)}
    </section>
  </div>;
}

function readiness(course: CourseReviewRecord): Quality {
  return evaluateCourseQuality({
    title: course.title, description: course.description, design: course.design ?? defaultCourseDesign(),
    materials: course.materials ?? [], activities: course.activities, assessmentConfig: course.assessmentConfig,
    questionCount: Math.min(course.questionLimit || 10, course.assessmentConfig?.questions?.length ?? 0),
  });
}

function CourseDecisionDialog({ course, onClose, onDecided }: {
  course: CourseReviewRecord; onClose: () => void; onDecided: (status: DecisionStatus) => void;
}) {
  const [stage, setStage] = useState<"review" | "decision">("review");
  const [quality, setQuality] = useState(() => readiness(course));
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const beginning = useRef<HTMLHeadingElement>(null);
  const [record, setRecord] = useState<Decision>(() => {
    const old = course.approvalRecord;
    return {
      authorityName: old?.authorityName ?? "", meetingDate: old?.meetingDate ?? "", reference: old?.reference ?? "",
      decision: old?.decision ?? "approved", conditions: old?.conditions ?? "", conditionsSatisfied: old?.conditionsSatisfied ?? false,
      effectiveDate: old?.effectiveDate ?? "", reviewDate: old?.reviewDate ?? "", documentReference: old?.documentReference ?? "",
      certificatePreapproved: course.certificateEnabled && Boolean(old?.certificatePreapproved),
    };
  });
  const update = (patch: Partial<Decision>) => { setError(""); setRecord(current => ({ ...current, ...patch })); };
  const changeStage = (next: typeof stage) => {
    setStage(next);
    setError("");
    requestAnimationFrame(() => {
      body.current?.scrollTo({ top: 0 });
      beginning.current?.focus({ preventScroll: true });
    });
  };
  const publishProblem = !record.authorityName.trim() || !record.meetingDate || !record.reference.trim()
    ? "Enter the approving committee, decision date and approval reference."
    : record.decision === "approved_with_conditions" && (!record.conditions.trim() || !record.conditionsSatisfied)
      ? "Record the approval conditions and confirm they have been met."
      : course.certificateEnabled && !record.certificatePreapproved
        ? "Confirm that the academic decision authorises issuing the certificate."
        : "";
  const decide = async (status: DecisionStatus) => {
    if (saving) return;
    if (status === "rejected" && !comment.trim()) return setError("Add feedback explaining what the facilitator needs to change.");
    if (status === "active" && (!quality.ready || publishProblem)) return setError(publishProblem || "Resolve the outstanding course checks before publishing.");
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/courses", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: course.id, expectedVersion: course.versionNumber, status, comment: comment.trim(), approvalRecord: status === "active" ? record : undefined }),
      });
      const result = await response.json() as { error?: string; quality?: Quality };
      if (!response.ok) {
        if (result.quality) setQuality(result.quality);
        throw new Error(result.error || "The decision could not be recorded.");
      }
      onDecided(status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The decision could not be recorded.");
    } finally {
      setSaving(false);
    }
  };
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
    <DialogContent className="course-decision-dialog">
      <DialogHeader className="course-decision-heading">
        <DialogTitle>Review submitted course</DialogTitle>
        <DialogDescription>{course.title} · {course.code} · Version {course.versionNumber}</DialogDescription>
      </DialogHeader>
      <div className="course-decision-body" ref={body}>
        <p className={quality.ready ? "course-review-ready" : "course-review-blocked"}>
          {quality.ready ? <CheckCircle2 aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
          {quality.ready ? "Course readiness checks passed." : "Publishing is blocked. Return this course with the corrections needed."}
        </p>
        {!quality.ready && <ul className="course-review-issues">{quality.checks.filter(check => !check.passed).map(check =>
          <li key={check.id}><b>{check.label}:</b> {check.detail}</li>)}</ul>}
        <h2 tabIndex={-1} ref={beginning}>{stage === "review" ? "1. Inspect the submission" : "2. Record the academic decision"}</h2>
        {stage === "review" ? <CourseSubmissionDetails course={course} /> : <>
          <p>To publish, record the decision of the approving committee. To return the course, enter feedback for the facilitator.</p>
          {quality.ready && <fieldset disabled={saving} className="course-decision-record">
            <legend>Approval record</legend>
            <div className="governance-record-grid">
              <label>Approving committee or authority<input maxLength={300} value={record.authorityName} onChange={event => update({ authorityName: event.target.value })} /></label>
              <label>Decision date<input type="date" value={record.meetingDate} onChange={event => update({ meetingDate: event.target.value })} /></label>
              <label>Approval reference<input maxLength={240} value={record.reference} onChange={event => update({ reference: event.target.value })} placeholder="Official minute or decision reference" /></label>
              <label>Decision<select value={record.decision} onChange={event => update({ decision: event.target.value as Decision["decision"] })}><option value="approved">Approved</option><option value="approved_with_conditions">Approved with conditions</option></select></label>
              {record.decision === "approved_with_conditions" && <>
                <label className="wide-record-field">Approval conditions<textarea maxLength={4000} value={record.conditions} onChange={event => update({ conditions: event.target.value })} /></label>
                <label className="wide-record-field record-checkbox"><input type="checkbox" checked={record.conditionsSatisfied} onChange={event => update({ conditionsSatisfied: event.target.checked })} />All approval conditions have been met</label>
              </>}
            </div>
            {course.certificateEnabled && <label className="certificate-preapproval"><input type="checkbox" checked={record.certificatePreapproved} onChange={event => update({ certificatePreapproved: event.target.checked })} />The academic decision authorises certificate issuance</label>}
            <details className="course-approval-optional"><summary>Optional record details</summary>
              <div className="governance-record-grid">
                <label>Effective date<input type="date" value={record.effectiveDate} onChange={event => update({ effectiveDate: event.target.value })} /></label>
                <label>Review date<input type="date" value={record.reviewDate} onChange={event => update({ reviewDate: event.target.value })} /></label>
                <label className="wide-record-field">Decision document<input maxLength={500} value={record.documentReference} onChange={event => update({ documentReference: event.target.value })} /></label>
              </div>
            </details>
          </fieldset>}
          <label className="course-review-feedback">Feedback for the facilitator
            <textarea value={comment} rows={3} maxLength={4000} disabled={saving} onChange={event => { setComment(event.target.value); setError(""); }} placeholder="Required if returning the course. Optional when publishing." />
          </label>
        </>}
      </div>
      <footer className="course-decision-footer">
        {error && <p className="course-review-error" role="alert">{error}</p>}
        <div>
          {stage === "review" ? <>
            <button type="button" className="secondary-action" onClick={onClose}>Close review</button>
            <button type="button" className="primary-action" onClick={() => changeStage("decision")}>Continue to decision</button>
          </> : <>
            <button type="button" className="secondary-action" disabled={saving} onClick={() => changeStage("review")}>Back to submission</button>
            <button type="button" className="secondary-action" disabled={saving} onClick={() => void decide("rejected")}>Return for changes</button>
            <button type="button" className="primary-action" disabled={saving || !quality.ready} onClick={() => void decide("active")}>{saving ? "Saving decision…" : "Record approval & publish course"}</button>
          </>}
        </div>
      </footer>
    </DialogContent>
  </Dialog>;
}

export function CourseApprovalPanel() {
  const [items, setItems] = useState<CourseReviewRecord[]>([]);
  const [status, setStatus] = useState<(typeof queues)[number]["status"]>("pending_review");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CourseReviewRecord | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchCourseCatalogue();
      const result = await response.json() as { courses?: CourseReviewRecord[]; error?: string };
      if (!response.ok) throw new Error(result.error || "The course queue could not be loaded.");
      setItems(result.courses ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The course queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const unpublish = async (course: CourseReviewRecord) => {
    if (!window.confirm(`Unpublish ${course.title} (${course.code})? Existing learner and award records will be kept.`)) return;
    setSaving(true);
    try {
      const response = await fetch("/api/courses/unpublish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ courseId: course.id }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "The course could not be unpublished.");
      setNotice(`${course.title} was unpublished for revision.`);
      await load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "The course could not be unpublished.");
    } finally {
      setSaving(false);
    }
  };
  const filtered = items.filter(course => course.status === status && `${course.code} ${course.title} ${course.facilitatorName}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="page-panel admin-course-queue" aria-label="Course approval queue">
    <div className="page-title"><div><p className="eyebrow">ACADEMIC GOVERNANCE</p><h2>Course review & publishing</h2>
      <p>Open a submitted course to check the materials, activities and assessment. Record the academic decision to publish, or return the course with feedback.</p></div>
      <button type="button" className="secondary-action" disabled={loading} onClick={() => void load()}>Refresh queue</button>
    </div>
    <div className="admin-course-queue-tools">
      <nav aria-label="Course approval status">{queues.map(item => <button key={item.status} type="button" aria-pressed={status === item.status}
        onClick={() => { setStatus(item.status); setQuery(""); }}>{item.label} ({items.filter(course => course.status === item.status).length})</button>)}</nav>
      <label>Find a course<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Title, code or facilitator" /></label>
    </div>
    {notice && <p className="course-review-ready" role="status"><CheckCircle2 aria-hidden="true" />{notice}</p>}
    {loading && <p className="empty-state" role="status">Loading course submissions…</p>}
    {error && <p className="empty-state course-review-error" role="alert">{error} Use Refresh queue to try again.</p>}
    {!loading && !error && (filtered.length ? <div className="admin-course-queue-list">{filtered.map(course => <article key={course.id}>
      <div><p className="eyebrow">{course.code} · Version {course.versionNumber}</p><h3>{course.title}</h3>
        <p>{[course.discipline, course.facilitatorName, formatDate(course.submittedAt) && "Submitted " + formatDate(course.submittedAt)].filter(Boolean).join(" · ")}</p>
        {course.status === "active" && course.approvalRecord?.reference && <p>Approved by {course.approvalRecord.authorityName} · {course.approvalRecord.reference}</p>}
        {course.status === "rejected" && course.reviewComment && <p className="course-review-text"><b>Return feedback:</b> {course.reviewComment}</p>}</div>
      {status === "pending_review" && <button type="button" className="primary-action" onClick={() => setSelected(course)}><Eye aria-hidden="true" /> Review course</button>}
      {status === "active" && <button type="button" className="secondary-action" disabled={saving} onClick={() => void unpublish(course)}>Unpublish for revision</button>}
    </article>)}</div> : <div className="empty-state"><ClipboardCheck aria-hidden="true" />
      <p>{query ? "No courses match your search." : status === "pending_review" ? "No courses are awaiting review. Courses appear here after a facilitator submits them for UCC review." : status === "active" ? "No published courses." : "No courses have been returned for changes."}</p>
    </div>)}
    {selected && <CourseDecisionDialog course={selected} onClose={() => setSelected(null)} onDecided={next => {
      setNotice(next === "active" ? `${selected.title} was published.` : `${selected.title} was returned with feedback.`);
      setSelected(null); setStatus(next); setQuery(""); void load();
    }} />}
  </section>;
}
