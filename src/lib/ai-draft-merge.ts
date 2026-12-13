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
/** Improvement appends selected teaching content with fresh IDs. Settings and previous approvals survive. */
export function mergeAiDraft(current: StudioAiSnapshot, proposal: CourseAiProposal["draft"], select: AiChangeSelection): StudioAiSnapshot {
  const result = structuredClone(current);
  if (select.overview) { result.title = proposal.title; result.discipline = proposal.discipline; result.description = proposal.description; }
  if (!select.materials && !select.questions && !select.activities) return result;
  const prefix = `ai-${crypto.randomUUID().slice(0, 8)}-`;
  // Link by exact outcome meaning only. Never use list position to infer alignment.
  const outcomeMap = new Map<string,string>();
  for (const o of proposal.design.outcomes) {
    const sameStatement = (e: typeof o) => e.statement.trim().toLowerCase() === o.statement.trim().toLowerCase();
    const existing = result.design.outcomes.find(e => e.id === o.id && sameStatement(e)) || result.design.outcomes.find(sameStatement);
    const id = existing?.id || `${prefix}${o.id}`;
    outcomeMap.set(o.id, id);
    if (!existing) result.design.outcomes.push({ ...o, id });
  }
  const sectionMap = new Map<string,string>();
  for (const s of proposal.design.sections) {
    const sameTitle = (e: typeof s) => e.title.trim().toLowerCase() === s.title.trim().toLowerCase();
    const existing = result.design.sections.find(e => e.id === s.id && sameTitle(e)) || result.design.sections.find(sameTitle);
    const id = existing?.id || `${prefix}${s.id}`;
    sectionMap.set(s.id, id);
    if (!existing) result.design.sections.push({ ...s, id });
  }
  const materialMap = new Map(proposal.materials.map((m,i) => [m.id || `material-${i}`, `${prefix}${m.id || i}`]));
  const remapOutcomes = (ids: unknown) => Array.isArray(ids) ? ids.map(String).map(id => outcomeMap.get(id)).filter((id): id is string => Boolean(id)) : [];
  if (select.materials || select.activities) result.materials.push(...proposal.materials.filter(m => select.materials || proposal.activities.some(a => a.materialId === m.id)).map(m => ({ ...m, id: materialMap.get(m.id!), sectionId: sectionMap.get(m.sectionId!), outcomeIds: remapOutcomes(m.outcomeIds) })));
  if (select.activities) result.activities.push(...proposal.activities.map(a => ({ ...a, id: `${prefix}${a.id}`, materialId: materialMap.get(a.materialId!), sectionId: sectionMap.get(a.sectionId!) })));
  if (select.questions) { result.assessmentConfig.questions.push(...proposal.assessmentConfig.questions.map(q => ({ ...q, id: `${prefix}${q.id}`, outcomeIds: remapOutcomes(q.outcomeIds), approved: false, previewed: false }))); }
  return result;
}
