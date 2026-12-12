export type CalendarKind = "session" | "assessment" | "activity" | "intake";

export type LearnerCalendarEvent = {
  id: string; kind: CalendarKind; title: string; courseCode: string; courseTitle: string;
  startsAt: string; endsAt?: string; href: string; optional?: boolean;
};

export const calendarKinds: Record<CalendarKind, string> = {
  session: "Live session", assessment: "Final assessment", activity: "Activity due", intake: "Course dates",
};

const dayMs = 86_400_000;
export const calendarDateKey = (date: Date) => date.toISOString().slice(0, 10);
export const calendarDate = (key: string) => new Date(key + "T00:00:00Z");
export const addCalendarDays = (date: Date, days: number) => new Date(date.getTime() + days * dayMs);
const firstOfMonth = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
const firstOfWeek = (date: Date) => addCalendarDays(date, -date.getUTCDay());

export function calendarPeriod(date: Date, view: "month" | "week" | "list") {
  const start = view === "week" ? firstOfWeek(date) : view === "month" ? firstOfWeek(firstOfMonth(date)) : firstOfMonth(date);
  const end = view === "week" ? addCalendarDays(start, 7) : view === "month" ? addCalendarDays(start, 42)
    : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { from: calendarDateKey(start), to: calendarDateKey(end), days: Array.from({ length: (end.getTime() - start.getTime()) / dayMs }, (_, index) => addCalendarDays(start, index)) };
}

export function calendarRange(from: string, to: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const start = calendarDate(from), end = calendarDate(to);
  const duration = end.getTime() - start.getTime();
  if (!Number.isFinite(duration) || duration < dayMs || duration > 45 * dayMs || calendarDateKey(start) !== from || calendarDateKey(end) !== to) return null;
  return { start: start.toISOString(), end: end.toISOString() };
}

export function calendarEventTime(raw: string | null | undefined) {
  if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
  const date = new Date(raw.includes(" ") ? raw.replace(" ", "T") + "Z" : raw.length === 16 ? raw + "Z" : raw);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
