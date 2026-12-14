import type { CourseMaterialRecord, CourseSection } from "./course-design";

/** Group an existing snapshot without changing it. Older or orphaned material stays visible. */
export function materialSectionIndex(material: Pick<CourseMaterialRecord, "sectionId">, sections: CourseSection[]): number {
  const index = sections.findIndex(section => section.id === material.sectionId);
  return index < 0 ? 0 : index;
}

export function materialKey(material: CourseMaterialRecord, index: number): string {
  return String(material.id || `material-${index + 1}`);
}

export function buildCourseOutline(sections: CourseSection[], materials: CourseMaterialRecord[]) {
  return sections.map((section, sectionIndex) => ({
    section,
    sectionIndex,
    items: materials.flatMap((material, index) => materialSectionIndex(material, sections) === sectionIndex
      ? [{ material, index, id: materialKey(material, index) }]
      : []),
  }));
}

export function activitySectionIndex(activity: { sectionId?: string; materialId?: string }, materials: CourseMaterialRecord[], sections: CourseSection[]) {
  const lesson = materials.find((material, index) => materialKey(material, index) === activity.materialId);
  return materialSectionIndex({ sectionId: lesson?.sectionId || activity.sectionId }, sections);
}

type RequiredActivity = { id: string; title: string; kind: string; sectionId?: string; materialId?: string };

export type LearnerContinuation =
  | { kind: "lesson"; materialIndex: number; sectionIndex: number }
  | { kind: "section"; sectionIndex: number; activity: RequiredActivity }
  | { kind: "assessment" | "grades" | "overview" };

/** Choose the first unfinished requirement in the published section order. Content that
 * is optional still has a place in the outline, but it does not hold up the next step. */
export function nextRequiredCourseStep({ materials, sections, completedMaterialIds, requiredActivities, passedActivityIds, finalAssessment }: {
  materials: CourseMaterialRecord[];
  sections: CourseSection[];
  completedMaterialIds: ReadonlySet<string>;
  requiredActivities: RequiredActivity[];
  passedActivityIds: ReadonlySet<string>;
  finalAssessment: "available" | "passed" | "none";
}): LearnerContinuation {
  const outstanding = requiredActivities.filter(activity => !passedActivityIds.has(activity.id));
  const lessonsWithPendingActivity = new Set(outstanding.filter(activity => activity.kind === "inline").map(activity => activity.materialId));
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
    const materialIndex = materials.findIndex((material, index) => {
      const id = materialKey(material, index);
      return materialSectionIndex(material, sections) === sectionIndex && (
        material.required !== false && !completedMaterialIds.has(id) || lessonsWithPendingActivity.has(id)
      );
    });
    if (materialIndex >= 0) return { kind: "lesson", materialIndex, sectionIndex };
    const activity = outstanding.find(item => activitySectionIndex(item, materials, sections) === sectionIndex);
    if (activity) return { kind: "section", sectionIndex, activity };
  }
  return { kind: finalAssessment === "available" ? "assessment" : finalAssessment === "passed" ? "grades" : "overview" };
}
