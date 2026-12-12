"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addCalendarDays, calendarDate, calendarDateKey, calendarKinds, calendarPeriod, type CalendarKind, type LearnerCalendarEvent } from "@/lib/learner-calendar";

type View = "month" | "week" | "list";
type Schedule = { events: LearnerCalendarEvent[]; courses: { code: string; title: string }[] };
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateName = new Intl.DateTimeFormat("en-GH", { timeZone: "Africa/Accra", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const monthName = new Intl.DateTimeFormat("en-GH", { timeZone: "Africa/Accra", month: "long", year: "numeric" });
const timeName = new Intl.DateTimeFormat("en-GH", { timeZone: "Africa/Accra", hour: "2-digit", minute: "2-digit", hour12: false });

function useSchedule(from: string, to: string) {
  const [result, setResult] = useState<{ key: string; value?: Schedule; error?: string }>();
  const [reload, setReload] = useState(0);
  const key = from + ":" + to + ":" + reload;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/learner/calendar?from=${from}&to=${to}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("The calendar could not load. Try refreshing it.");
        return await response.json() as Schedule;
      })
      .then(value => { if (!controller.signal.aborted) setResult({ key, value }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, error: "The calendar could not load. Try refreshing it." }); });
    return () => controller.abort();
  }, [from, to, key]);
  return { data: result?.key === key ? result?.value : undefined, error: result?.key === key ? result?.error : undefined, refresh: () => setReload(value => value + 1) };
}

function EventList({ events }: { events: LearnerCalendarEvent[] }) {
  return <ul className="learner-calendar-events">{events.map(event => <li key={event.id} data-kind={event.kind}>
    <div><span className="learner-event-kind">{calendarKinds[event.kind]}{event.optional ? " · Optional" : ""}</span>
      <h4><a href={event.href}>{event.title}</a></h4><p>{event.courseTitle} · {event.courseCode}</p></div>
    <time dateTime={event.startsAt}>{timeName.format(new Date(event.startsAt))}{event.endsAt ? " to " + timeName.format(new Date(event.endsAt)) : ""}</time>
  </li>)}</ul>;
}

export function UpcomingCalendarEvents() {
  const today = calendarDate(calendarDateKey(new Date()));
  const { data, error } = useSchedule(calendarDateKey(today), calendarDateKey(addCalendarDays(today, 14)));
  return <div className="learner-calendar-upcoming">
    {error ? <p>Open the calendar to try again.</p> : !data ? <p role="status">Checking what’s coming up…</p> : data.events.length ?
      data.events.slice(0, 3).map(event => <p key={event.id}><CalendarDays size={17} aria-hidden="true" /><a href={event.href}>{event.title}<small>{dateName.format(new Date(event.startsAt))} · {event.courseTitle}</small></a></p>)
      : <p>No scheduled items in the next two weeks.</p>}
  </div>;
}

export function LearnerCalendar() {
  const today = calendarDateKey(new Date());
  const [cursor, setCursor] = useState(today), [selected, setSelected] = useState(today);
  const [view, setView] = useState<View>("month");
  const [course, setCourse] = useState(""), [kind, setKind] = useState<CalendarKind | "">("");
  const agenda = useRef<HTMLHeadingElement>(null);
  const range = useMemo(() => calendarPeriod(calendarDate(cursor), view), [cursor, view]);
  const { data, error, refresh } = useSchedule(range.from, range.to);
  const events = (data?.events ?? []).filter(item => (!course || item.courseCode === course) && (!kind || item.kind === kind));
  const groups = new Map<string, LearnerCalendarEvent[]>();
  for (const event of events) {
    const key = event.startsAt.slice(0, 10);
    const group = groups.get(key) ?? [];
    group.push(event); groups.set(key, group);
  }
  const loading = !data && !error;
  const move = (step: number) => {
    const date = calendarDate(cursor);
    const next = view === "week" ? addCalendarDays(date, step * 7) : new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1));
    setCursor(calendarDateKey(next)); setSelected(calendarDateKey(next));
  };
  const openDay = (key: string) => {
    setSelected(key);
    requestAnimationFrame(() => { agenda.current?.focus({ preventScroll: true }); agenda.current?.scrollIntoView({ block: "nearest" }); });
  };
  const label = view === "week" ? `${dateName.format(range.days[0])} to ${dateName.format(range.days[6])}` : monthName.format(calendarDate(cursor));
  return <section className="page-panel learner-calendar" aria-labelledby="learner-calendar-title">
    <header className="learner-calendar-heading"><div><p className="eyebrow">MY LEARNING SCHEDULE</p><h2 id="learner-calendar-title">Calendar</h2><p>See live classes, assessment deadlines and activities from your courses. Times are shown in Ghana time (GMT).</p></div><button type="button" className="secondary-action" onClick={refresh}>Refresh calendar</button></header>
    <div className="learner-calendar-filters"><label>Course<select aria-label="Course" value={course} onChange={event => setCourse(event.target.value)}><option value="">All my courses</option>{data?.courses.map(item => <option key={item.code} value={item.code}>{item.title} ({item.code})</option>)}</select></label>
      <label>Activity type<select aria-label="Activity type" value={kind} onChange={event => setKind(event.target.value as CalendarKind | "")}><option value="">All scheduled items</option>{Object.entries(calendarKinds).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label></div>
    <div className="learner-calendar-toolbar">
      <div className="learner-calendar-buttons" aria-label="Calendar navigation">
        <button type="button" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
        <button type="button" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
        <button type="button" onClick={() => { setCursor(today); setSelected(today); }}>Today</button>
      </div>
      <h3 aria-live="polite">{label}</h3>
      <div className="learner-calendar-buttons" aria-label="Calendar view">{(["month", "week", "list"] as const).map(item => <button type="button" key={item} aria-pressed={view === item} onClick={() => { setView(item); setCursor(selected.slice(0, 7) === cursor.slice(0, 7) ? selected : cursor); }}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div>
    </div>

    {loading && <p role="status">Loading scheduled items…</p>}
    {error && <p role="alert">{error}</p>}
    {view !== "list" ? <>
      <table className="learner-calendar-table" aria-label={view === "month" ? "Month calendar" : "Week calendar"}>
        <thead><tr>{weekdays.map(day => <th scope="col" key={day}>{day}</th>)}</tr></thead>
        <tbody>{Array.from({ length: range.days.length / 7 }, (_, week) => <tr key={week}>{range.days.slice(week * 7, week * 7 + 7).map(date => {
          const key = calendarDateKey(date), items = groups.get(key) ?? [];
          return <td key={key} className={key.slice(0, 7) === cursor.slice(0, 7) || view === "week" ? "" : "outside-month"}>
            <button type="button" className="learner-calendar-day" aria-label={`${dateName.format(date)}, ${items.length} scheduled ${items.length === 1 ? "item" : "items"}`} aria-current={key === today ? "date" : undefined} aria-pressed={key === selected} onClick={() => openDay(key)}>{date.getUTCDate()}</button>
            {!!items.length && <><span className="learner-calendar-count" aria-hidden="true">{items.length}</span><div className="learner-calendar-cell-events">{items.slice(0, 2).map(item => <button type="button" key={item.id} data-kind={item.kind} onClick={() => openDay(key)}>{item.title}</button>)}{items.length > 2 && <button type="button" onClick={() => openDay(key)}>+{items.length - 2} more</button>}</div></>}
          </td>;
        })}</tr>)}</tbody>
      </table>
      <section className="learner-calendar-agenda" aria-label="Selected day">
        <h3 ref={agenda} tabIndex={-1}>{dateName.format(calendarDate(selected))}</h3>
        {!loading && !error && (groups.has(selected) ? <EventList events={groups.get(selected)!} /> : <p>No scheduled items for this day.</p>)}
      </section>
    </> : <section className="learner-calendar-agenda" aria-label="Scheduled items">
      {!loading && !error && (groups.size ? [...groups.entries()].map(([key, items]) => <section key={key}><h3>{dateName.format(calendarDate(key))}</h3><EventList events={items} /></section>)
        : <p>No matching items are scheduled this month.</p>)}
    </section>}
  </section>;
}
