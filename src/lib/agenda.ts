import { addDays, daysBetween, weekStart } from "./dates";
import { EVALUATION_KINDS, type Pending, type StoredEvent, type StoredUnit, type Subject } from "./schema";

export type AgendaItem = { subjectId: string; subjectName: string; event: StoredEvent };
export type AgendaWeek = { weekStart: string; items: AgendaItem[] };
export type PendingItem = { subjectId: string; subjectName: string; item: Pending };
export type StudyFocus = {
  subjectId: string;
  subjectName: string;
  event: StoredEvent;
  daysLeft: number;
  units: StoredUnit[];
  unitsUnknown: boolean;
};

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

export function thisWeek(subjects: Subject[], today: string): { next7Days: AgendaItem[]; focus: StudyFocus[] } {
  const inRange = (item: AgendaItem, days: number) =>
    item.event.date !== null && item.event.date >= today && item.event.date <= addDays(today, days - 1);

  const next7Days = items(subjects)
    .filter((i) => i.event.kind !== "clase" && inRange(i, 7))
    .sort(byDateThenSubject);

  const focus: StudyFocus[] = [];
  for (const subject of subjects) {
    const next = items([subject])
      .filter((i) => EVALUATION_KINDS.includes(i.event.kind) && inRange(i, FOCUS_WINDOW_DAYS))
      .sort(byDateThenSubject)[0];
    if (!next) continue;
    const covered = next.event.units;
    focus.push({
      subjectId: subject.id,
      subjectName: subject.name,
      event: next.event,
      daysLeft: daysBetween(today, next.event.date as string),
      units: covered === null ? [] : subject.units.filter((u) => covered.includes(u.number)),
      unitsUnknown: covered === null,
    });
  }
  focus.sort((a, b) => a.daysLeft - b.daysLeft || a.subjectName.localeCompare(b.subjectName, "es"));

  return { next7Days, focus };
}
