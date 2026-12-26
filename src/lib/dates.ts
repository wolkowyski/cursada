import type { Term } from "./schema";

/*
  Dates are plain "YYYY-MM-DD" strings everywhere. Arithmetic goes through Date.UTC so a day is
  always 24 hours and nothing shifts with the user's time zone or daylight saving.
*/

const DAY_MS = 86_400_000;
const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;

/** YYYY-MM-DD, or null when that day does not exist ("2026-02-30"). */
export function isoOf(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? fromUtc(date.getTime()) : null;
}

function toUtc(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today in the user's own time zone. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  return fromUtc(toUtc(iso) + days * DAY_MS);
}

/** Whole days from a to b (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/** The Monday of the week that contains iso. */
export function weekStart(iso: string): string {
  const weekday = new Date(toUtc(iso)).getUTCDay();
  return addDays(iso, -((weekday + 6) % 7));
}

/** Approximate bounds of an Argentine university term. */
export function termRange(term: Term): { start: string; end: string } {
  const { year } = term;
  if (term.number === 1) return { start: `${year}-03-01`, end: `${year}-07-31` };
  if (term.number === 2) return { start: `${year}-08-01`, end: `${year}-12-20` };
  return { start: `${year}-03-01`, end: `${year}-12-20` };
}

/** True when iso falls more than marginDays before or after the term. */
export function isOutsideTerm(iso: string, term: Term, marginDays = 60): boolean {
  const { start, end } = termRange(term);
  return daysBetween(start, iso) < -marginDays || daysBetween(end, iso) > marginDays;
}

/** "lun 11/05" */
export function formatShort(iso: string): string {
  const weekday = WEEKDAYS[new Date(toUtc(iso)).getUTCDay()];
  const [, month, day] = iso.split("-");
  return `${weekday} ${day}/${month}`;
}

/** "mar 08/09 al sáb 12/09", or just "mar 08/09" for a single day. */
export function formatRange(start: string, end: string | null): string {
  return end ? `${formatShort(start)} al ${formatShort(end)}` : formatShort(start);
}
