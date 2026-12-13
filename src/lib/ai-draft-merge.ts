import { courseAuthorSource } from "./course-ai-display";
import { linkActivityToLesson } from "./activity-lesson-links";
import type { WholeCourseAssessment } from "./whole-course-assessment";
import type { CourseAiProposal } from "./course-ai";
import { courseDesignForPurpose, type CourseDesign, type CourseMaterialRecord } from "./course-design";
import type { StructuredLearningActivity } from "./structured-learning-activities";
export type StudioAiSnapshot = {
  title: string; code: string; discipline: string; description: string; design: CourseDesign;
  materials: CourseMaterialRecord[]; activities: StructuredLearningActivity[];
  assessmentModes: string[]; assessmentConfig: { passMark: number; attempts: string; questions: Array<Record<string, unknown>>; questionFiles: unknown[]; wholeCourse?: WholeCourseAssessment };
  gateRequired: boolean; questionLimit: number; certificateEnabled: boolean;
};
export type AiChangeSelection = { overview: boolean; materials: boolean; questions: boolean; activities: boolean };
const normalizedDesignOrder = (design: CourseDesign) => Object.fromEntries(Object.entries(design).sort(([left], [right]) => left.localeCompare(right)));

/** A generated course must not silently replace a saved course or work already in the editor. */
export function hasExistingStudioWork(draft: Record<string, unknown>, saved = false) {
  const assessment = draft.assessmentConfig && typeof draft.assessmentConfig === "object" ? draft.assessmentConfig as Record<string, unknown> : {};
  const design = draft.design as CourseDesign | undefined;
  return Boolean(saved || String(draft.title || "").trim() || String(draft.code || "").trim() || String(draft.description || "").trim()
    || (design && JSON.stringify(normalizedDesignOrder(design)) !== JSON.stringify(normalizedDesignOrder(courseDesignForPurpose(design.authoringPurpose, design.initialAudience === "private"))))
    || (Array.isArray(draft.materials) && draft.materials.length) || (Array.isArray(draft.activities) && draft.activities.length)
    || (Array.isArray(assessment.questions) && assessment.questions.length) || (Array.isArray(assessment.questionFiles) && assessment.questionFiles.length));
}
const textKey = (value: unknown) => typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : "";
export const lessonTitleKey = (material: Pick<CourseMaterialRecord, "kind" | "title">) =>
  ["Read", "Activity"].includes(material.kind) && textKey(material.title) ? JSON.stringify([material.kind, textKey(material.title)]) : "";
const isAiTeachingBlock = (material: CourseMaterialRecord) =>
  material.kind === "Read" && textKey(courseAuthorSource(material.source)) === "ai-assisted draft" && Boolean(lessonTitleKey(material));
const isAiActivityBlock = (material: CourseMaterialRecord) => material.kind === "Activity" && textKey(material.source) === "ai-assisted activity draft";
const resourceUrl = (material: CourseMaterialRecord) => (material.externalUrl || material.url || "").trim();

type LessonDestination = Pick<StudioAiSnapshot, "design" | "materials">;
const sameSectionTitle = (left: string, right: string) => textKey(left) === textKey(right);

function matchesInSection(material: CourseMaterialRecord, sectionId: string, materials: CourseMaterialRecord[]) {
  const title = lessonTitleKey(material);
  const compareTitle = Boolean(title) && (isAiTeachingBlock(material) || isAiActivityBlock(material));
  const url = resourceUrl(material);
  if (!compareTitle && !url) return [];
  return materials.filter(existing => existing.sectionId === sectionId && existing.kind === material.kind
    && (compareTitle && lessonTitleKey(existing) === title || Boolean(url) && resourceUrl(existing) === url));
}

/** The review and merge must agree about which section the proposed lesson belongs to. */
export function matchingStudioLessons(current: LessonDestination, proposal: Pick<CourseAiProposal["draft"], "design" | "materials">) {
  const matches = new Map<string, CourseMaterialRecord[]>();
  for (const material of proposal.materials) {
    if (!material.id) continue;
    const section = proposal.design.sections.find(section => section.id === material.sectionId);
    if (!section) continue;
    const destination = current.design.sections.find(s => s.id === section.id && sameSectionTitle(s.title, section.title))
      ?? current.design.sections.find(s => sameSectionTitle(s.title, section.title));
    if (!destination) continue;
    const existing = matchesInSection(material, destination.id, current.materials);
    if (existing.length) matches.set(material.id, existing);
  }
  return matches;
}

type AiMergeOptions = { replaceLessons?: Record<string, string> };
const questionKey = (question: Record<string, unknown>) => textKey(question.prompt) ? JSON.stringify([textKey(question.type), textKey(question.prompt)]) : "";
const lessonText = (material: CourseMaterialRecord) => material.readableHtml?.trim() || material.plainText?.trim() || "";

function replaceLessonText(existing: CourseMaterialRecord, proposed: CourseMaterialRecord, outcomes: string[]): CourseMaterialRecord {
  return {
    ...existing,
    readableHtml: proposed.readableHtml,
    plainText: proposed.plainText,
    outcomeIds: outcomes.length ? outcomes : existing.outcomeIds,
    accessibilityChecked: false,
    alignmentConfirmed: proposed.alignmentConfirmed,
    alignmentReason: proposed.alignmentReason,
    developmentPending: proposed.developmentPending,
    sourceExcerpt: proposed.sourceExcerpt,
    sourceReferences: proposed.sourceReferences,
  };
}

/** Add new material or apply an explicitly chosen revision without duplicating a lesson or its activity. */
export function mergeAiDraft(current: StudioAiSnapshot, proposal: CourseAiProposal["draft"], select: AiChangeSelection, options: AiMergeOptions = {}): StudioAiSnapshot {
  const result = structuredClone(current);
  if (select.overview) { result.title = proposal.title; result.discipline = proposal.discipline; result.description = proposal.description; }
  if (!select.materials && !select.questions && !select.activities) return result;
  const prefix = `ai-${crypto.randomUUID().slice(0, 8)}-`;
  // Link by exact outcome meaning only. Never use list position to infer alignment.
  const outcomeMap = new Map<string,string>();
  for (const o of proposal.design.outcomes) {
    const sameStatement = (e: typeof o) => textKey(e.statement) === textKey(o.statement);
    const existing = result.design.outcomes.find(e => e.id === o.id && sameStatement(e)) || result.design.outcomes.find(sameStatement);
    const id = existing?.id || `${prefix}${o.id}`;
    outcomeMap.set(o.id, id);
    if (!existing) result.design.outcomes.push({ ...o, id });
  }
  const sectionMap = new Map<string,string>();
  for (const s of proposal.design.sections) {
    const sameTitle = (e: typeof s) => sameSectionTitle(e.title, s.title);
    const existing = result.design.sections.find(e => e.id === s.id && sameTitle(e)) || result.design.sections.find(sameTitle);
    const id = existing?.id || `${prefix}${s.id}`;
    sectionMap.set(s.id, id);
    if (!existing) result.design.sections.push({ ...s, id });
  }
  const materialMap = new Map<string,string>();
  const remapOutcomes = (ids: unknown) => Array.isArray(ids) ? ids.map(String).map(id => outcomeMap.get(id)).filter((id): id is string => Boolean(id)) : [];
  const activityLessons = new Set(select.activities ? proposal.activities.map(a => a.materialId) : []);
  proposal.materials.forEach((m, index) => {
    if (!select.materials && !activityLessons.has(m.id)) return;
    const sectionId = sectionMap.get(m.sectionId!);
    const matching = sectionId ? matchesInSection(m, sectionId, result.materials) : [];
    if (matching.length) {
      const existing = matching.length === 1 ? matching[0] : undefined;
      const replace = select.materials && isAiTeachingBlock(m) && existing?.id && m.id && options.replaceLessons?.[m.id] === existing.id && !m.developmentPending && Boolean(lessonText(m));
      if (replace && existing) {
        result.materials[result.materials.indexOf(existing)] = replaceLessonText(existing, m, remapOutcomes(m.outcomeIds));
      }
      // A reviewed activity can attach to the same lesson when its text matches.
      // Never guess which copy is correct, or attach to a different version by title alone.
      if (m.id && existing?.id && (replace || lessonText(existing) === lessonText(m))) materialMap.set(m.id, existing.id);
      return;
    }
    const id = `${prefix}${m.id || index}`;
    if (m.id) materialMap.set(m.id, id);
    result.materials.push({ ...m, id, sectionId, outcomeIds: remapOutcomes(m.outcomeIds) });
  });
  if (select.activities) {
    for (const activity of proposal.activities) {
      const materialId = activity.materialId ? materialMap.get(activity.materialId) : undefined;
      const lesson = materialId ? result.materials.find(material => material.id === materialId) : undefined;
      if ((activity.kind === "inline" || activity.materialId) && !lesson) continue;
      if (materialId && result.activities.some(a => a.kind === "inline" && a.materialId === materialId)) continue;
      const linked = lesson ? linkActivityToLesson(activity, lesson) : { ...activity, sectionId: sectionMap.get(activity.sectionId!) };
      result.activities.push({ ...linked, id: `${prefix}${activity.id}` });
    }
  }
  if (select.questions) {
    const bank = new Set(result.assessmentConfig.questions.map(questionKey).filter(Boolean));
    for (const question of proposal.assessmentConfig.questions) {
      const key = questionKey(question);
      if (key && bank.has(key)) continue;
      result.assessmentConfig.questions.push({ ...question, id: `${prefix}${question.id}`, outcomeIds: remapOutcomes(question.outcomeIds), approved: false, previewed: false });
      if (key) bank.add(key);
    }
  }
  // Do not add empty sections or new outcomes from suggestions that were kept out of the course.
  const referencedSections = new Set([
    ...current.design.sections.map(section => section.id),
    ...result.materials.map(material => material.sectionId),
    ...result.activities.map(activity => activity.sectionId),
  ]);
  const referencedOutcomes = new Set([
    ...current.design.outcomes.map(outcome => outcome.id),
    ...result.materials.flatMap(material => material.outcomeIds ?? []),
    ...result.assessmentConfig.questions.flatMap(question => Array.isArray(question.outcomeIds) ? question.outcomeIds.map(String) : []),
  ]);
  result.design.sections = result.design.sections.filter(section => referencedSections.has(section.id));
  result.design.outcomes = result.design.outcomes.filter(outcome => referencedOutcomes.has(outcome.id));
  return result;
}
