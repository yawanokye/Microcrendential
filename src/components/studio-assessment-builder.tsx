"use client";

import { ArrowDown, ArrowUp, CheckCircle2, Eye, Pencil } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { allowedAttempts, approvedAssessmentQuestions, assessmentQuestionLimit, questionsForAssessment, MAX_ASSESSMENT_ATTEMPTS, MAX_ASSESSMENT_BANK_SIZE, type AssessmentQuestionRecord } from "@/lib/assessment-policy";
import { calendarEventTime } from "@/lib/learner-calendar";
import { assessmentRequired, assessmentReleaseIssue } from "@/lib/delivery-policy";
import type { WholeCourseAssessment } from "@/lib/whole-course-assessment";
import type { CourseDesign } from "@/lib/course-design";

export function StudioQuestionBank<T extends AssessmentQuestionRecord>({ questions, wholeCourse, limit, randomized, onPreview, onEdit, onMove, onRemove, onUseAll }: {
  questions: T[]; wholeCourse?: WholeCourseAssessment; limit: number; randomized: boolean; onPreview: (question: T) => void; onEdit: (question: T) => void;
  onMove: (index: number, direction: -1 | 1) => void; onRemove: (id: string) => void; onUseAll: () => void;
}) {
  const approved = approvedAssessmentQuestions(questions);
  const assigned = questionsForAssessment({ questions, wholeCourse }, limit);
  const included = new Set(assigned.map(question => question.id));
  const finalIds = new Set(wholeCourse?.questionIds ?? []);
  const unreviewed = questions.length - approved.length;
  const draws = !wholeCourse && randomized && approved.length > limit;
  return <section className="question-bank-summary" aria-labelledby="assessment-bank-heading">
    <header><div>
      <p className="eyebrow">QUESTION BANK</p>
      <h3 id="assessment-bank-heading">{questions.length} in bank · {approved.length} approved · {assigned.length} per attempt</h3>
      <p>Preview and approve each question before learners can receive it. Editing an approved question sends it back for review.</p>
    </div>{!wholeCourse && approved.length > assigned.length && <button type="button" className="secondary-action" onClick={onUseAll}>Use all approved questions</button>}</header>
    {unreviewed > 0 && <p className="assessment-bank-notice">{unreviewed} {unreviewed === 1 ? "question is" : "questions are"} still being reviewed. They stay in the bank and do not count toward an attempt.</p>}
    {!wholeCourse && approved.length > assigned.length && <p className="assessment-bank-notice">{draws
      ? `The learner receives ${assigned.length} questions drawn from the ${approved.length} approved items.`
      : `Learners receive the first ${assigned.length} approved questions in bank order. Move items up or down, or use all approved questions.`}</p>}
    {questions.map((question, index) => {
      const isApproved = question.approved === true && question.previewed === true;
      const status = isApproved ? "approved" : question.previewed ? "previewed" : "draft";
      return <article className={`question-bank-item ${status}`} key={question.id}>
        <span>{isApproved ? <CheckCircle2 aria-hidden="true" /> : index + 1}</span>
        <div><div className="question-bank-status">
          <b>{question.type} · {question.points || 1} {(question.points || 1) === 1 ? "mark" : "marks"}{question.id.includes("ai-question-") ? " · AI draft" : ""}</b>
          <em>{finalIds.has(question.id) ? `Final set · ${isApproved ? "approved" : "needs preview and approval"}` : isApproved ? wholeCourse ? "Approved · outside final set" : draws ? "Approved · in random draw" : included.has(question.id) ? "Approved · included" : "Approved · outside attempt limit" : question.previewed ? "Previewed · approval required" : "Draft · preview required"}</em>
        </div><p>{question.prompt}</p></div>
        <div className="question-bank-actions">
          <button type="button" onClick={() => onPreview(question)}><Eye /> {question.previewed ? "Preview again" : "Preview"}</button>
          <button type="button" onClick={() => onEdit(question)}><Pencil /> Edit</button>
          <button type="button" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label={`Move question ${index + 1} up`}><ArrowUp /></button>
          <button type="button" disabled={index === questions.length - 1} onClick={() => onMove(index, 1)} aria-label={`Move question ${index + 1} down`}><ArrowDown /></button>
          <button type="button" className="danger" onClick={() => onRemove(question.id)}>Remove</button>
        </div>
      </article>;
    })}
    {!questions.length && <div className="empty-state">No questions yet. Add a question yourself or draft questions with AI.</div>}
  </section>;
}

export function StudioAssessmentSettings({ design, onDesign, limit, onLimit, bankSize, passMark, attempts, onAttempts, certificate, onCertificate, randomized, finalCount }: {
  design: CourseDesign; onDesign: (update: (current: CourseDesign) => CourseDesign) => void;
  limit: number; onLimit: (value: number) => void; bankSize: number;
  passMark: number; finalCount?: number; attempts: string; onAttempts: (value: string) => void;
  certificate: boolean; onCertificate: (value: boolean) => void; randomized: boolean;
}) {
  return <section id="studio-assessment-settings" className="studio-assessment-settings" aria-labelledby="assessment-settings-heading">
    <header><p className="eyebrow">FINAL ASSESSMENT</p><h3 id="assessment-settings-heading">Assessment settings</h3>
      <p>Choose the marking workflow and number of attempts. Learners need 80% to pass the final assessment.</p>
    </header>
    <div className="gate-settings assessment-settings-grid">
      <label>Pass mark (%)<input type="number" value={passMark} readOnly /></label>
      <label>Attempts allowed<select aria-label="Attempts allowed" value={allowedAttempts({ attempts })} onChange={event => onAttempts(event.target.value)}>
        {Array.from({ length: MAX_ASSESSMENT_ATTEMPTS }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
      </select></label>
      <label>Marking workflow<select aria-label="Marking workflow" value={design.delivery.markingMode}
        onChange={event => { const markingMode = event.target.value as CourseDesign["delivery"]["markingMode"]; onDesign(current => ({ ...current, delivery: { ...current.delivery, markingMode } })); }}>
        <option value="automatic">Automatic marking</option><option value="human">Facilitator marking</option><option value="assisted">Automatic draft, facilitator confirms</option>
      </select></label>
      <label>Release results<select value={design.delivery.assessmentReleaseMode ?? "immediate"} onChange={event => {
        const assessmentReleaseMode = event.target.value as "immediate" | "scheduled";
        onDesign(current => ({ ...current, delivery: { ...current.delivery, assessmentReleaseMode, assessmentReleaseAt: assessmentReleaseMode === "immediate" ? "" : current.delivery.assessmentReleaseAt } }));
      }}><option value="immediate">As soon as marking is complete</option><option value="scheduled">At a scheduled date and time</option></select></label>
      {design.delivery.assessmentReleaseMode === "scheduled" && <label>Results release (Ghana time)<input type="datetime-local" value={calendarEventTime(design.delivery.assessmentReleaseAt)?.slice(0, 16) || ""}
        onChange={event => { const assessmentReleaseAt = calendarEventTime(event.target.value) || ""; onDesign(current => ({ ...current, delivery: { ...current.delivery, assessmentReleaseAt } })); }} />
        <span>Marks, feedback and certification stay pending until the release time and the work is marked.</span></label>}
    </div>
    {assessmentReleaseIssue(design.delivery) && <p className="course-review-error" role="status">{assessmentReleaseIssue(design.delivery)}</p>}
    <div className="assessment-publish-settings assessment-settings-grid">
      {finalCount ? <label>Questions per attempt<input type="number" value={finalCount} readOnly /><span>From the whole-course final set.</span></label> : <><label>Question selection<select aria-label="Question selection" value={limit >= MAX_ASSESSMENT_BANK_SIZE ? "all" : "fixed"}
        onChange={event => onLimit(event.target.value === "all" ? MAX_ASSESSMENT_BANK_SIZE : Math.min(10, Math.max(1, bankSize)))}>
        <option value="all">Use all approved questions</option><option value="fixed">Limit questions per attempt</option>
      </select></label>
      {limit < MAX_ASSESSMENT_BANK_SIZE && <label>Questions per attempt<input type="number" value={limit} min="1" max={MAX_ASSESSMENT_BANK_SIZE} onChange={event => onLimit(assessmentQuestionLimit(event.target.value, 1))} />
        <span>{randomized ? "Draw from the approved bank when random selection is enabled." : "Use the first approved questions in bank order."}</span></label>}</>}
      {assessmentRequired(design.certificate.awardType) && <label>Final assessment deadline (optional, Ghana time)<input type="datetime-local"
        value={calendarEventTime(design.delivery.assessmentDueAt)?.slice(0, 16) || ""}
        onChange={event => { const assessmentDueAt = calendarEventTime(event.target.value) || ""; onDesign(current => ({ ...current, delivery: { ...current.delivery, assessmentDueAt } })); }} />
        <span>The saved deadline appears in the learner calendar after publication.</span></label>}
    </div>
    <label className="studio-assessment-certificate"><span><b>Issue the configured certificate</b><small>After course approval, eligible learners receive it when they meet the award requirements.</small></span>
      <Switch checked={certificate} onCheckedChange={onCertificate} aria-label="Issue the configured certificate" />
    </label>
  </section>;
}
