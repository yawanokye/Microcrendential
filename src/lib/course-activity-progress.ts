import { getRawDb } from "@/db/raw";
import type { AssessmentConfigRecord } from "./assessment-policy";
import { parseRecord, type DeliveryCourse } from "./course-access";
import { normalizeCourseDesign, type CourseMaterialRecord } from "./course-design";
import { activitySectionIndex, materialKey, materialSectionIndex } from "./course-outline";
import { REQUIRED_ACTIVITY_POLICY } from "./learner-progression-policy";
import { ensureStructuredLearningActivities, type StructuredLearningActivity } from "./structured-learning-activities";

type Mark = { status: string; mark: number | null; feedback: string; assessed_at: string | null; attempt_number?: number; max_mark?: number; criteria_json?: string };

export function enrolledColabActivity(course: DeliveryCourse | null, title: string) {
  return parseRecord<StructuredLearningActivity[]>(course?.activities_json, []).find(item => item.kind === "colab" && item.title === title);
}

export async function activityProgress(email: string, code: string, activity: StructuredLearningActivity) {
  const db = getRawDb();
  let row: Mark | null = null;
  if (activity.kind === "virtual_lab" && activity.practicalId) {
    row = await db.prepare("SELECT status,mark,feedback,assessed_at,attempt_number FROM virtual_lab_submissions WHERE learner_email=? AND practical_id=? AND course_code=? ORDER BY id DESC LIMIT 1")
      .bind(email, activity.practicalId, code).first<Mark>();
  } else if (activity.kind === "colab") {
    row = await db.prepare("SELECT s.status,s.mark,s.feedback,s.assessed_at,s.attempt_number FROM colab_submissions s JOIN colab_assignments a ON a.id=s.assignment_id WHERE a.course_code=? AND a.title=? AND s.learner_email=? ORDER BY s.id DESC LIMIT 1")
      .bind(code, activity.title, email).first<Mark>();
  } else if (activity.kind === "inline") {
    row = await db.prepare("SELECT status,mark,max_mark,feedback,assessed_at,attempt_number,criteria_json FROM material_activity_submissions WHERE user_email=? AND course_code=? AND activity_id=? ORDER BY id DESC LIMIT 1")
      .bind(email, code, activity.id).first<Mark>();
  }
  const maximum = row?.max_mark ?? activity.maxMark ?? 100;
  const passMark = activity.passMark;
  return { passed: Boolean(row?.status === "assessed" && row.mark !== null && 100 * row.mark / maximum >= passMark && row.feedback?.trim()),
    status: row?.status ?? "not_started", mark: row?.mark ?? null, feedback: row?.feedback ?? "", assessedAt: row?.assessed_at ?? null,
    attemptNumber: row?.attempt_number ?? null, maximum, passMark, criteria: parseRecord<unknown[]>(row?.criteria_json, []) };
}

/** Authorised learners may read approved materials. Progress and submissions still follow the published module sequence. */
export async function priorSectionIssue(email: string, course: DeliveryCourse, target: { materialId?: string; activity?: StructuredLearningActivity }) {
  if (parseRecord<AssessmentConfigRecord>(course.assessment_config_json, {}).progressionPolicy !== REQUIRED_ACTIVITY_POLICY) return "";
  const design = normalizeCourseDesign(parseRecord(course.design_json, {}));
  const sections = design.sections;
  const materials = parseRecord<CourseMaterialRecord[]>(course.materials_json, []);
  const lesson = materials.find((material, index) => materialKey(material, index) === target.materialId);
  const sectionIndex = target.activity ? activitySectionIndex(target.activity, materials, sections) : lesson ? materialSectionIndex(lesson, sections) : 0;
  if (sectionIndex < 1) return "";
  const earlierLessons = materials.flatMap((material, index) => material.required !== false && materialSectionIndex(material, sections) < sectionIndex
    ? [{ id: materialKey(material, index), section: materialSectionIndex(material, sections) }] : []);
  const completed = earlierLessons.length ? await getRawDb().prepare("SELECT material_id FROM learning_progress WHERE user_email=? AND course_code=? AND completed=1")
    .bind(email, course.code).all<{material_id: string}>() : { results: [] };
  const completedIds = new Set(completed.results.map(item => item.material_id));
  let incomplete = earlierLessons.reduce((first, lesson) => completedIds.has(lesson.id) ? first : Math.min(first, lesson.section), sectionIndex);
  const earlierActivities = ensureStructuredLearningActivities(materials, parseRecord(course.activities_json, [])).filter(activity =>
    (activity.required || design.delivery.requiredPracticalIds.includes(activity.id)) && activitySectionIndex(activity, materials, sections) < incomplete);
  const states = await Promise.all(earlierActivities.map(activity => activityProgress(email, course.code, activity)));
  states.forEach((state, index) => { if (!state.passed) incomplete = Math.min(incomplete, activitySectionIndex(earlierActivities[index], materials, sections)); });
  return incomplete === sectionIndex ? "" : `Complete the required lessons and pass the activities in “${sections[incomplete].title}” before continuing.`;
}
