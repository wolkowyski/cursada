import { addDays, daysBetween, weekStart } from "./dates";
import { isExamPeriod } from "./examPeriod";
import { EVALUATION_KINDS, type Pending, type StoredEvent, type StoredUnit, type Subject } from "./schema";

export type AgendaItem = { subjectId: string; subjectName: string; event: StoredEvent };
export type AgendaWeek = { weekStart: string; items: AgendaItem[] };
export type PendingItem = { subjectId: string; subjectName: string; item: Pending };
export type StudyFocus = {
  subjectId: string;
  subjectName: string;
  event: StoredEvent;
  daysLeft: number;
  /** A range that started before today and has not ended: its daysLeft is 0. */
  underway: boolean;
  units: StoredUnit[];
  unitsUnknown: boolean;
};

/** A call for finals, once even when several subjects name it. */
export type ExamPeriod = { start: string; end: string | null; underway: boolean; subjectNames: string[] };

/** The day a subject is seen from: the examples can be seen from another day than today. */
export type TodayOf = (subject: Subject) => string;

/** How far ahead the study focus looks for the next evaluation. */
export const FOCUS_WINDOW_DAYS = 21;

function items(subjects: Subject[]): AgendaItem[] {
  return subjects.flatMap((s) => s.events.map((event) => ({ subjectId: s.id, subjectName: s.name, event })));
}

function byDateThenSubject(a: AgendaItem, b: AgendaItem): number {
  return (a.event.date ?? "").localeCompare(b.event.date ?? "") || a.subjectName.localeCompare(b.subjectName, "es");
}

export function buildAgenda(
  subjects: Subject[],
  opts: { showClasses: boolean; subjectIds?: string[] },
): { weeks: AgendaWeek[]; undated: AgendaItem[]; pending: PendingItem[] } {
  const chosen = opts.subjectIds ? subjects.filter((s) => opts.subjectIds?.includes(s.id)) : subjects;
  const visible = items(chosen).filter((i) => opts.showClasses || i.event.kind !== "clase");

  const weeks = new Map<string, AgendaItem[]>();
  for (const item of visible.filter((i) => i.event.date !== null).sort(byDateThenSubject)) {
    const start = weekStart(item.event.date as string);
    weeks.set(start, [...(weeks.get(start) ?? []), item]);
  }

  return {
    weeks: [...weeks].map(([start, weekItems]) => ({ weekStart: start, items: weekItems })),
    undated: visible.filter((i) => i.event.date === null),
    pending: chosen.flatMap((s) => s.pending.map((item) => ({ subjectId: s.id, subjectName: s.name, item }))),
  };
}

// A range ("08 al 12/09") counts from its first day until its last one.
function inWindow(event: StoredEvent, today: string, days: number): boolean {
  return event.date !== null && (event.endDate ?? event.date) >= today && event.date <= addDays(today, days - 1);
}

/**
 * Calls for finals in the next three weeks, so there is time to sign up. Read from the title, not
 * the kind: the kind may be wrong, or the student may have set it to "final" to study for one.
 */
export function examPeriods(subjects: Subject[], todayOf: TodayOf): ExamPeriod[] {
  const periods = new Map<string, ExamPeriod>();
  for (const subject of subjects) {
    const today = todayOf(subject);
    for (const event of subject.events) {
      if (!isExamPeriod(event.title) || !inWindow(event, today, FOCUS_WINDOW_DAYS)) continue;
      const start = event.date as string;
      const key = `${start}/${event.endDate ?? ""}`;
      const period = periods.get(key) ?? { start, end: event.endDate, underway: start < today, subjectNames: [] };
      if (!period.subjectNames.includes(subject.name)) period.subjectNames.push(subject.name);
      periods.set(key, period);
    }
  }
  return [...periods.values()]
    .map((p) => ({ ...p, subjectNames: p.subjectNames.sort((a, b) => a.localeCompare(b, "es")) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function thisWeek(subjects: Subject[], todayOf: TodayOf): { next7Days: AgendaItem[]; focus: StudyFocus[] } {
  const next7Days = subjects
    .flatMap((s) => items([s]).filter((i) => i.event.kind !== "clase" && inWindow(i.event, todayOf(s), 7)))
    .sort(byDateThenSubject);

  const focus: StudyFocus[] = [];
  for (const subject of subjects) {
    const today = todayOf(subject);
    const next = items([subject])
      .filter((i) => EVALUATION_KINDS.includes(i.event.kind) && inWindow(i.event, today, FOCUS_WINDOW_DAYS))
      .sort(byDateThenSubject)[0];
    if (!next) continue;
    const covered = next.event.units ?? [];
    focus.push({
      subjectId: subject.id,
      subjectName: subject.name,
      event: next.event,
      daysLeft: Math.max(0, daysBetween(today, next.event.date as string)),
      underway: (next.event.date as string) < today,
      units: subject.units.filter((u) => covered.includes(u.number)),
      unitsUnknown: covered.length === 0,
    });
  }
  focus.sort((a, b) => a.daysLeft - b.daysLeft || a.subjectName.localeCompare(b.subjectName, "es"));

  return { next7Days, focus };
}
