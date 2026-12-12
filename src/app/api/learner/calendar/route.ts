import { getRawDb } from "@/db/raw";
import { requireActiveProfile } from "@/lib/accounts";
import { learningAccess, parseRecord } from "@/lib/course-access";
import { normalizeCourseDesign, type CourseMaterialRecord } from "@/lib/course-design";
import { assessmentRequired } from "@/lib/delivery-policy";
import { calendarEventTime, calendarRange, type LearnerCalendarEvent } from "@/lib/learner-calendar";
import { ensureStructuredLearningActivities } from "@/lib/structured-learning-activities";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const account = await requireActiveProfile(["learner"]);
  if (account.error || !account.profile) return account.error;
  const actor = account.profile;
  const params = new URL(request.url).searchParams;
  const range = calendarRange(params.get("from") ?? "", params.get("to") ?? "");
  if (!range) return Response.json({ error: "Choose a calendar range of up to 45 days." }, { status: 400 });

  const db = getRawDb();
  const registrations = await db.prepare("SELECT DISTINCT e.course_code FROM enrollments e JOIN course_drafts c ON c.code=e.course_code AND c.status='active' WHERE e.user_email=? AND e.status IN ('active','completed')").bind(actor.email).all<{ course_code: string }>();
  const available = await Promise.all(registrations.results.map(async ({ course_code: code }) => (await learningAccess(actor, code)).course));
  const courses = new Map(available.flatMap(course => course ? [[course.code, course] as const] : []));
  const events: LearnerCalendarEvent[] = [];
  const add = (event: Omit<LearnerCalendarEvent, "startsAt" | "courseTitle">, when: string | null | undefined) => {
    const startsAt = calendarEventTime(when);
    const course = courses.get(event.courseCode);
    if (!course || !startsAt || startsAt < range.start || startsAt >= range.end) return;
    events.push({ ...event, startsAt, courseTitle: course.title });
  };

  const base = (code: string) => `/learn/${encodeURIComponent(code)}`;
  const lesson = (code: string, item?: string) => base(code) + (item ? "/" + encodeURIComponent(item) : "");
  const representedColabs = new Set<string>();
  for (const [code, course] of courses) {
    const design = normalizeCourseDesign(parseRecord(course.design_json, {}));
    if (assessmentRequired(design.certificate.awardType)) {
      add({ id: "assessment:" + code, kind: "assessment", title: "Final assessment due", courseCode: code, href: base(code) + "?view=assessment" }, design.delivery.assessmentDueAt);
    }
    const materials = parseRecord<CourseMaterialRecord[]>(course.materials_json, []);
    for (const item of ensureStructuredLearningActivities(materials, parseRecord<unknown[]>(course.activities_json, []))) {
      if (item.kind === "colab") representedColabs.add(JSON.stringify([code, item.title]));
      const href = item.kind === "colab" ? `/?view=colab&courseCode=${encodeURIComponent(code)}`
        : item.kind === "virtual_lab" ? `/?view=virtual_labs&courseCode=${encodeURIComponent(code)}` : lesson(code, item.materialId);
      add({ id: `activity:${code}:${item.id}`, kind: "activity", title: item.title, courseCode: code, href, optional: !item.required }, item.dueAt);
    }
  }

  const [sessions, assignments, intakes] = await Promise.all([
    db.prepare(`SELECT s.id,s.course_code,s.title,s.starts_at,s.ends_at FROM delivery_sessions s
      JOIN enrollments e ON e.course_code=s.course_code AND e.user_email=? AND e.status IN ('active','completed')
      WHERE s.cancelled=0 AND julianday(s.starts_at)>=julianday(?) AND julianday(s.starts_at)<julianday(?)`)
      .bind(actor.email, range.start, range.end).all<{ id: number; course_code: string; title: string; starts_at: string; ends_at: string }>(),
    db.prepare(`SELECT c.id,c.course_code,c.title,c.due_at FROM colab_assignments c
      JOIN enrollments e ON e.course_code=c.course_code AND e.user_email=? AND e.status IN ('active','completed')
      WHERE c.status='active' AND c.due_at IS NOT NULL`)
      .bind(actor.email).all<{ id: number; course_code: string; title: string; due_at: string }>(),
    db.prepare(`SELECT r.id,r.offering_code,r.name,r.starts_at,r.ends_at FROM course_runs r
      JOIN enrollments e ON e.course_code=r.offering_code AND e.user_email=? AND e.status IN ('active','completed')`)
      .bind(actor.email).all<{ id: number; offering_code: string; name: string; starts_at: string | null; ends_at: string | null }>(),
  ]);
  for (const row of sessions.results) add({
    id: "session:" + row.id, kind: "session", title: row.title, courseCode: row.course_code,
    href: `/?view=live&courseCode=${encodeURIComponent(row.course_code)}#learning-session-${row.id}`,
    endsAt: calendarEventTime(row.ends_at) ?? undefined,
  }, row.starts_at);
  for (const row of assignments.results) {
    if (representedColabs.has(JSON.stringify([row.course_code, row.title]))) continue;
    add({ id: "colab:" + row.id, kind: "activity", title: row.title, courseCode: row.course_code, href: `/?view=colab&courseCode=${encodeURIComponent(row.course_code)}` }, row.due_at);
  }
  for (const row of intakes.results) {
    const courseCode = row.offering_code;
    add({ id: `intake:${row.id}:start`, kind: "intake", title: row.name + " starts", courseCode, href: base(courseCode) }, row.starts_at);
    add({ id: `intake:${row.id}:end`, kind: "intake", title: row.name + " ends", courseCode, href: base(courseCode) }, row.ends_at);
  }
  events.sort((left, right) => left.startsAt.localeCompare(right.startsAt) || left.title.localeCompare(right.title));
  return Response.json({ events, courses: [...courses.values()].map(course => ({ code: course.code, title: course.title })) }, { headers: { "cache-control": "private, no-store" } });
}
