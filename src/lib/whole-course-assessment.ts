import type { CourseDesign, CourseMaterialRecord } from "./course-design";
import { materialAccessibilityIssues } from "./course-accessibility";
import { assessmentVideo } from "./assessment-video";

export const WHOLE_ASSESSMENT_MIN = 10;
export const WHOLE_ASSESSMENT_MAX = 30;
export const wholeCourseFormats = ["Multiple choice", "Fill in", "Matching", "Video question", "Essay"] as const;
export type WholeCourseFormat = (typeof wholeCourseFormats)[number];
export type AssessmentSourceRef = { materialId: string; title: string; sectionId: string; kind: "reading" | "upload" | "video"; start?: number; end?: number };
export type WholeCourseAssessment = {
  questionIds: string[];
  sourceDigest: string;
  sectionIds: string[];
  outcomeIds: string[];
  formats: WholeCourseFormat[];
};
export type WholeAssessmentEvidence = AssessmentSourceRef & { id: string; outcomeIds: string[]; text: string; videoUrl?: string };
export type WholeAssessmentSlot = { number: number; format: WholeCourseFormat; evidenceIds: string[]; outcomeIds: string[] };
export type WholeCourseBlueprint = {
  slots: WholeAssessmentSlot[];
  evidence: WholeAssessmentEvidence[];
  sectionIds: string[];
  outcomes: { id: string; statement: string }[];
  sourceDigest: string;
  revisionId?: number;
};

const safeText = (text?: string) => (text ?? "").replace(/\r\n/g, "\n").trim();
function excerpt(text: string, maximum: number) {
  if (text.length <= maximum) return text;
  const part = Math.floor(maximum / 3);
  const middle = Math.max(0, Math.floor(text.length / 2 - part / 2));
  return [text.slice(0, part), text.slice(middle, middle + part), text.slice(-part)].join("\n[Excerpt break]\n");
}

/** An assessment uses only a verified playback boundary, never a fabricated time. */
export function assessmentVideoClips(transcript: string) {
  const segments = [...transcript.matchAll(/^\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s+([^\n]+)/gm)].map(match => ({
    start: match[1].split(":").reduce((seconds, unit) => seconds * 60 + Number(unit), 0),
    text: match[2].trim(),
  }));
  return segments.flatMap((segment, i) => {
    const end = segments[i + 1]?.start;
    if (end === undefined || end <= segment.start + 3 || end - segment.start > 180 || segment.text.length < 20) return [];
    return [{ start: segment.start, end, text: segment.text }];
  }).slice(0, 8);
}

export function reviewedAssessmentSources(design: CourseDesign, materials: CourseMaterialRecord[]) {
  const sectionIds = new Set(design.sections.map(section => section.id));
  const outcomeIds = new Set(design.outcomes.map(outcome => outcome.id));
  const evidence: WholeAssessmentEvidence[] = [], clips: WholeAssessmentEvidence[] = [];
  const items: { title: string; kind: AssessmentSourceRef["kind"]; note: string; ready: boolean }[] = [];
  for (let i = 0; i < materials.length; i++) {
    const material = materials[i], id = material.id || `material-${i + 1}`;
    const video = material.kind === "Watch" || Boolean(material.linkedVideoUrl);
    const kind: AssessmentSourceRef["kind"] = video ? "video" : material.fileKey || material.fileName ? "upload" : "reading";
    const text = safeText(material.plainText);
    const transcript = material.transcriptPublished ? safeText(material.transcript) : "";
    const sourceText = [text, transcript].filter(Boolean).join("\n\n");
    const ready = !material.developmentPending && material.alignmentConfirmed !== false && !materialAccessibilityIssues(material).length;
    const sectionId = material.sectionId || "";
    const linked = (material.outcomeIds ?? []).filter(outcome => outcomeIds.has(outcome));
    if (!ready || !sectionIds.has(sectionId) || sourceText.length < 20 || !linked.length) {
      items.push({ title: material.title, kind, ready: false, note: !ready ? "Complete the lesson review first." : !sectionIds.has(sectionId) ? "Place this material in a course section." : !linked.length ? "Link this material to a learning outcome." : "No readable text or reviewed transcript is available." });
      continue;
    }
    const base = { materialId: id, title: material.title, sectionId, outcomeIds: linked, kind };
    evidence.push({ ...base, id: `source-${i + 1}`, text: excerpt(sourceText, 3600) });
    const url = video ? assessmentVideo(material.linkedVideoUrl || material.url || material.externalUrl || (material.fileKey && material.mimeType?.startsWith("video/") ? `/api/course-materials?key=${encodeURIComponent(material.fileKey)}` : undefined)) : null;
    const cues = url ? assessmentVideoClips(transcript) : [];
    for (const cue of cues) clips.push({ ...base, id: `clip-${i + 1}-${cue.start}`, text: cue.text, start: cue.start, end: cue.end, videoUrl: url!.url });
    items.push({ title: material.title, kind, ready: true, note: video ? cues.length ? "Transcript and video checkpoints" : "Reviewed text or transcript only" : kind === "upload" ? "Text extracted from the uploaded material" : "Reviewed lesson text" });
  }
  const all = new Set(evidence.map(source => source.sectionId)), links = new Set(evidence.flatMap(source => source.outcomeIds));
  const missingSections = design.sections.filter(section => !all.has(section.id)).map(section => section.title);
  const missingOutcomes = design.outcomes.filter(outcome => !links.has(outcome.id)).map(outcome => outcome.statement);
  const unfinished = materials.filter(material => material.developmentPending || material.alignmentConfirmed === false || materialAccessibilityIssues(material).length).length;
  return { evidence, clips, items, missingSections, missingOutcomes, unfinished };
}

/** Rotate formats and spread slots across sections and linked outcomes. */
export function wholeAssessmentBlueprint(design: CourseDesign, materials: CourseMaterialRecord[], count: number, sourceDigest: string, revisionId?: number): WholeCourseBlueprint {
  if (!Number.isInteger(count) || count < WHOLE_ASSESSMENT_MIN || count > WHOLE_ASSESSMENT_MAX) throw new Error("Choose 10 to 30 questions for the whole-course assessment.");
  const { evidence, clips, unfinished, missingSections, missingOutcomes } = reviewedAssessmentSources(design, materials);
  if (unfinished) throw new Error("Finish the accessibility and alignment review for all learning materials before generating the final assessment.");
  if (!evidence.length || missingSections.length || !design.outcomes.length || missingOutcomes.length) throw new Error("Every section and learning outcome needs a reviewed reading, upload or video transcript before generating the final assessment.");
  const videoCount = Math.min(clips.length, Math.max(1, Math.round(count / 10)), 3);
  const cycle: WholeCourseFormat[] = ["Multiple choice", "Fill in", "Matching", "Essay", "Multiple choice", "Matching", "Fill in", "Essay", "Multiple choice"];
  const formats = Array.from({ length: count }, (_, i) => cycle[i % cycle.length]);
  for (let i = 0; i < videoCount; i++) formats[(i + 1) * Math.floor(count / (videoCount + 1)) - 1] = "Video question";
  const sectionHits = new Map<string, number>(), outcomeHits = new Set<string>(), kindHits = new Set<string>();
  const used = new Map<string, number>();
  const countEvidence = (source: WholeAssessmentEvidence) => {
    sectionHits.set(source.sectionId, (sectionHits.get(source.sectionId) || 0) + 1);
    source.outcomeIds.forEach(id => outcomeHits.add(id));
    used.set(source.id, (used.get(source.id) || 0) + 1);
    kindHits.add(source.kind);
  };
  const distinctClips = [...new Map(clips.map(clip => [clip.materialId, clip])).values()];
  const selectedClips = [...distinctClips, ...clips.filter(clip => !distinctClips.includes(clip))].slice(0, videoCount);
  for (const clip of selectedClips) countEvidence(clip);
  let videoIndex = 0;
  const slots: WholeAssessmentSlot[] = formats.map((format, index) => {
    const rank = (source: WholeAssessmentEvidence) => (sectionHits.has(source.sectionId) ? 0 : 25)
      + source.outcomeIds.filter(id => !outcomeHits.has(id)).length * 6 + (kindHits.has(source.kind) ? 0 : 5)
      - (used.get(source.id) || 0) * 5 - (sectionHits.get(source.sectionId) || 0);
    const chosen = format === "Video question" ? selectedClips[videoIndex++] : [...evidence].sort((left, right) => rank(right) - rank(left))[0];
    if (format !== "Video question") countEvidence(chosen);
    return { number: index + 1, format, evidenceIds: [chosen.id], outcomeIds: chosen.outcomeIds.slice(0, 3) };
  });
  const supplement = (source?: WholeAssessmentEvidence) => {
    if (!source) return;
    const suitable = slots.filter(item => ["Essay", "Matching", "Multiple choice"].includes(item.format));
    const slot = suitable.filter(item => !item.evidenceIds.includes(source.id)).sort((a, b) => a.evidenceIds.length - b.evidenceIds.length)[0] ?? suitable[0];
    if (!slot) return;
    if (!slot.evidenceIds.includes(source.id)) slot.evidenceIds.push(source.id);
    slot.outcomeIds = [...new Set([...slot.outcomeIds, ...source.outcomeIds])];
    countEvidence(source);
  };
  for (const section of design.sections) if (!sectionHits.has(section.id)) supplement(evidence.find(source => source.sectionId === section.id));
  const plannedOutcomes = () => new Set(slots.flatMap(slot => slot.outcomeIds));
  for (const outcome of design.outcomes) if (!plannedOutcomes().has(outcome.id)) supplement(evidence.find(source => source.outcomeIds.includes(outcome.id)));
  for (const kind of ["reading", "upload", "video"] as const) if (!kindHits.has(kind)) supplement(evidence.find(source => source.kind === kind));
  const ids = new Set(slots.flatMap(slot => slot.evidenceIds));
  const usedEvidence = [...evidence, ...selectedClips].filter(source => ids.has(source.id));
  const budget = Math.max(600, Math.min(3600, Math.floor(62000 / usedEvidence.length)));
  return { slots, evidence: usedEvidence.map(source => ({ ...source, text: excerpt(source.text, budget) })),
    sectionIds: design.sections.map(section => section.id), outcomes: design.outcomes.map(({ id, statement }) => ({ id, statement })), sourceDigest, revisionId };
}

export function assessmentSourceSnapshot(design: CourseDesign, materials: CourseMaterialRecord[]) {
  return JSON.stringify({
    sections: design.sections.map(({ id, title, description }) => [id, title, description]),
    outcomes: design.outcomes.map(({ id, statement, assessmentMethod }) => [id, statement, assessmentMethod]),
    materials: materials.map(material => [
      material.id, material.title, material.kind, material.sectionId,
      [...(material.outcomeIds ?? [])].sort(), material.fileKey || "", material.fileName || "",
      material.url || "", material.linkedVideoUrl || "", material.externalUrl || "",
      safeText(material.plainText), safeText(material.transcript), Boolean(material.transcriptPublished),
      Boolean(material.accessibilityChecked), Boolean(material.developmentPending), material.alignmentConfirmed !== false,
    ]),
  });
}
