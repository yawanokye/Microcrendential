"use client";

import { useState } from "react";
import type { CourseDesign } from "@/lib/course-design";

type Props = {
  title: string; code: string; design: CourseDesign; hasSavedCourse: boolean; canSaveDraft: boolean;
  busy: boolean; available: boolean; instructions: string; onInstructionsChange: (value: string) => void;
  onGenerate: (selection: { sectionIds: string[]; outcomeIds: string[]; videos: boolean; readings: boolean; file: File | null }) => void;
};

export function CourseRedesignForm({ title, code, design, hasSavedCourse, canSaveDraft, busy, available, instructions, onInstructionsChange, onGenerate }: Props) {
  const [sectionIds, setSectionIds] = useState(() => design.sections.slice(0, 12).map(section => section.id));
  const [outcomeIds, setOutcomeIds] = useState(() => design.outcomes.slice(0, 8).map(outcome => outcome.id));
  const [videos, setVideos] = useState(true), [readings, setReadings] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const toggle = (id: string, checked: boolean, update: (next: (ids: string[]) => string[]) => void) => update(ids => checked ? [...ids, id] : ids.filter(value => value !== id));
  return <section className="course-redesign-form" aria-labelledby="course-redesign-title">
    <h3 id="course-redesign-title">Redesign the open course</h3>
    <p><strong>{title || "No course open"}</strong>{code ? ` · ${code}` : ""}</p>
    <p>Choose its existing sections and learning outcomes. The agent will draft teaching notes, practice activities and assessment questions, and can find specific videos and open readings for review.</p>
    <p>Selected additions are placed alongside existing content. The course code, fees, certificate settings, existing activities and approved questions stay in place. Review the proposal before applying it.</p>
    {!hasSavedCourse && <p role="alert">Open a saved course in Course Studio before starting a redesign.</p>}
    {hasSavedCourse && !canSaveDraft && <p role="alert">This course cannot be edited in its current state. For a published course, open a controlled revision. A course awaiting review must be returned before it can be edited.</p>}
    <fieldset><legend>Sections to redesign</legend>
      <p>Select up to 12 sections per request.</p>
      {design.sections.length ? design.sections.map(section => <label key={section.id}><input type="checkbox" checked={sectionIds.includes(section.id)} disabled={!sectionIds.includes(section.id) && sectionIds.length >= 12} onChange={event => toggle(section.id, event.target.checked, setSectionIds)} />{section.title}</label>) : <p>Add a section in the course editor first.</p>}
    </fieldset>
    <fieldset><legend>Learning outcomes to guide the redesign</legend>
      <p>Select up to 8 outcomes. The original course outcomes will remain unchanged.</p>
      {design.outcomes.length ? design.outcomes.map(outcome => <label key={outcome.id}><input type="checkbox" checked={outcomeIds.includes(outcome.id)} disabled={!outcomeIds.includes(outcome.id) && outcomeIds.length >= 8} onChange={event => toggle(outcome.id, event.target.checked, setOutcomeIds)} />{outcome.statement}</label>) : <p>Add at least one learning outcome in the course editor first.</p>}
    </fieldset>
    <fieldset><legend>Optional resource search</legend>
      <label><input type="checkbox" checked={videos} onChange={event => setVideos(event.target.checked)} />Find specific videos</label>
      <label><input type="checkbox" checked={readings} onChange={event => setReadings(event.target.checked)} />Find specific open readings</label>
      <p>Review relevance, availability, reuse terms and accessibility before adding resources.</p>
    </fieldset>
    <label>What should be improved? <span>Optional</span><textarea maxLength={1000} value={instructions} onChange={event => onInstructionsChange(event.target.value)} placeholder="For example, add detailed explanations, workplace examples and interactive practice." /></label>
    <label>Additional module, notes or slides <span>Optional, up to 25 MB</span><input type="file" accept=".pdf,.ppt,.pptx,.docx,.txt,.md,.html,.htm,.rtf" onChange={event => setFile(event.target.files?.[0] || null)} /></label>
    <p>The selected sections, outcomes, stored lesson text and any newly attached document are sent to the AI service. Up to 20,000 characters per existing block are included. Existing attached files and external pages are not reread automatically.</p>
    <button type="button" className="dialog-primary" disabled={busy || !available || !hasSavedCourse || !canSaveDraft || !sectionIds.length || !outcomeIds.length} onClick={() => onGenerate({ sectionIds, outcomeIds, videos, readings, file })}>{busy ? "Preparing redesign…" : "Develop redesign for review"}</button>
  </section>;
}
