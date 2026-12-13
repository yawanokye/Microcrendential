import type { CourseMaterialRecord, CourseSection } from "./course-design";
import { materialKey } from "./course-outline";
import type { StructuredLearningActivity } from "./structured-learning-activities";

export function linkActivityToLesson(activity: StructuredLearningActivity, lesson: CourseMaterialRecord) {
  return { ...activity, materialId: lesson.id, sectionId: lesson.sectionId, sectionTitle: lesson.sectionTitle };
}

export type ActivityLessonSuggestion = { activityId: string; lesson: CourseMaterialRecord; reason: string };

const titleKey = (title?: string) => title?.normalize("NFKC").toLowerCase().trim()
  .replace(/^\d+[.)]\s+/, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim() || "";

/** Recover proposals from this draft's provenance and outline. Only a facilitator applies them. */
export function suggestActivityLessonLinks(materials: CourseMaterialRecord[], activities: StructuredLearningActivity[], sections: CourseSection[]) {
  const knownIds = new Set(materials.map(materialKey));
  const usedIds = new Set(activities.filter(activity => activity.kind === "inline").map(activity => activity.materialId));
  const lessons = materials.filter((material): material is CourseMaterialRecord & { id: string } => Boolean(material.id));
  const proposed = new Map<string, Array<ActivityLessonSuggestion & { priority: number }>>();

  for (const activity of activities) {
    if (activity.kind !== "inline" || activity.lab || activity.lti || knownIds.has(activity.materialId ?? "")) continue;
    const sectionsWithTitle = titleKey(activity.sectionTitle) ? sections.filter(section => titleKey(section.title) === titleKey(activity.sectionTitle)) : [];
    const section = sections.find(section => section.id === activity.sectionId) ?? (sectionsWithTitle.length === 1 ? sectionsWithTitle[0] : undefined);
    const scoped = section ? lessons.filter(lesson => lesson.sectionId === section.id) : lessons;
    const fromActivityId = /(?:^|-)ai-(?:lesson|activity)-\d+-marking$/.test(activity.id) ? activity.id.replace(/-marking$/, "") : undefined;
    const pairedIds = new Set([fromActivityId?.replace(/ai-activity-(\d+)$/, "ai-lesson-$1"),
      activity.materialId?.replace(/ai-activity-(\d+)$/, "ai-lesson-$1"),
      /(?:^|-)ai-native-\d+$/.test(activity.id) ? activity.id.replace(/ai-native-(\d+)$/, "ai-lesson-$1") : undefined]);
    // Exact generated IDs retain their original prefix. Never infer a link from a lesson's number alone.
    const original = scoped.filter(lesson => lesson.id === fromActivityId);
    const paired = original.length ? original : scoped.filter(lesson => pairedIds.has(lesson.id));
    const named = titleKey(activity.title) ? scoped.filter(lesson => titleKey(lesson.title) === titleKey(activity.title)) : [];
    const teaching = section ? scoped.filter(lesson => (lesson.kind === "Read" || lesson.kind === "Watch") && lesson.required !== false) : [];
    const primary = teaching.filter(lesson => titleKey(lesson.title) === titleKey(section?.title));
    const [matches, reason, priority] = paired.length ? [paired, "Matches its original AI lesson link.", 3] as const
      : named.length ? [named, "The title matches this learning block.", 2] as const
      : primary.length ? [primary, "This lesson matches the activity’s original section.", 1] as const
      : [teaching, "This is the only teaching lesson in the activity’s original section.", 1] as const;

    // Include occupied or duplicate matches when checking ambiguity. Never pair a task with a weaker match just because it is vacant.
    if (matches.length !== 1 || usedIds.has(matches[0].id)) continue;
    const lesson = matches[0];
    const claims = proposed.get(lesson.id) ?? [];
    claims.push({ activityId: activity.id, lesson, reason, priority });
    proposed.set(lesson.id, claims);
  }

  return [...proposed.values()].flatMap(claims => {
    const highest = Math.max(...claims.map(claim => claim.priority));
    const best = claims.filter(claim => claim.priority === highest);
    if (best.length !== 1) return [];
    const { activityId, lesson, reason } = best[0];
    return [{ activityId, lesson, reason }];
  });
}
