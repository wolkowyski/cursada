import type { Term } from "./schema";

/*
  Dates are plain "YYYY-MM-DD" strings everywhere. Arithmetic goes through Date.UTC so a day is
  always 24 hours and nothing shifts with the user's time zone or daylight saving.
*/

const DAY_MS = 86_400_000;
const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;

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

export type DateRange = { start: string; end: string; text: string };

const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const DAY = "(?:[12]\\d|3[01]|0?[1-9])";
const MONTH = "(?:1[0-2]|0?[1-9])";
const YEAR = "(?:\\s*/\\s*(\\d{4}|\\d{2}))?";
const MONTH_NAME = `(${MONTH_NAMES.join("|")}|setiembre)`;
// "al", "a", "hasta", a dash; a weekday may follow ("Viernes 23/10 - Sábado 24/10"). "y" joins two
// separate days, not a range.
const SEPARATOR = "\\s*(?:al|a|hasta(?:\\s+el)?|-|–)";
const WEEKDAY = "(?:(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\\s+)?";
const TO = `${SEPARATOR}\\s+${WEEKDAY}`;
// Between two full dates the dash may touch them: "23/10-24/10".
const TO_TIGHT = `${SEPARATOR}\\s*${WEEKDAY}`;

// Each form, in the order they are tried: a later form never takes text an earlier one matched.
const RANGE_FORMS: { pattern: RegExp; read: (m: RegExpExecArray) => (number | undefined)[] }[] = [
  {
    // "23/10 - 24/10", "1/08/2026 al 31/12/2026"
    pattern: new RegExp(
      `(?<![\\d/])(${DAY})\\s*/\\s*(${MONTH})${YEAR}${TO_TIGHT}(${DAY})\\s*/\\s*(${MONTH})${YEAR}(?![\\d/])`,
      "gi",
    ),
    read: (m) => [m[1], m[2], m[3], m[4], m[5], m[6]].map(toNumber),
  },
  {
    // "3 de junio al 7 de julio", "3 al 7 de junio"
    pattern: new RegExp(
      `(?<![\\d/])(${DAY})(?:\\s+de\\s+${MONTH_NAME})?${TO}(${DAY})\\s+de\\s+${MONTH_NAME}(?:\\s+(?:de\\s+)?(\\d{4}))?`,
      "gi",
    ),
    read: (m) => [m[1], monthNumber(m[2]), undefined, m[3], monthNumber(m[4]), m[5]].map(toNumber),
  },
  {
    // "08 al 12/09": the month written once, at the end.
    pattern: new RegExp(`(?<![\\d/])(${DAY})${TO}(${DAY})\\s*/\\s*(${MONTH})${YEAR}(?![\\d/])`, "gi"),
    read: (m) => [m[1], undefined, undefined, m[2], m[3], m[4]].map(toNumber),
  },
];

function toNumber(value: string | number | undefined): number | undefined {
  return value === undefined ? undefined : Number(value);
}

function monthNumber(name: string | undefined): number | undefined {
  if (!name) return undefined;
  const folded = name.toLowerCase().replace("setiembre", "septiembre");
  return MONTH_NAMES.indexOf(folded) + 1 || undefined;
}

function fullYear(year: number): number {
  return year < 100 ? 2000 + year : year;
}

/** YYYY-MM-DD, or null when the day does not exist in that month. */
function isoOf(year: number, month: number, day: number): string | null {
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? fromUtc(ms) : null;
}

/**
 * Every date range the text writes ("08 al 12/09", "Viernes 23/10 - Sábado 24/10", "del 3 al 7
 * de junio"), with both ends as ISO dates. A year the text does not write is `year`. Plain code,
 * so a range never depends on a model reading it right.
 */
export function findDateRanges(text: string, year: number): DateRange[] {
  const found: (DateRange & { index: number; length: number })[] = [];
  for (const form of RANGE_FORMS) {
    for (const match of text.matchAll(form.pattern)) {
      const index = match.index;
      const length = match[0].length;
      if (found.some((f) => index < f.index + f.length && f.index < index + length)) continue;
      const [startDay, writtenStartMonth, writtenStartYear, endDay, endMonth, writtenEndYear] = form.read(match);
      if (!startDay || !endDay || !endMonth) continue;
      // "29 al 03/10": a start day after the end day belongs to the month before.
      const startMonth = writtenStartMonth ?? (startDay > endDay ? ((endMonth + 10) % 12) + 1 : endMonth);
      const startYear = fullYear(
        writtenStartYear ??
          (writtenEndYear !== undefined ? fullYear(writtenEndYear) - (startMonth > endMonth ? 1 : 0) : year),
      );
      const endYear =
        writtenEndYear !== undefined ? fullYear(writtenEndYear) : startYear + (endMonth < startMonth ? 1 : 0);
      const start = isoOf(startYear, startMonth, startDay);
      const end = isoOf(endYear, endMonth, endDay);
      if (!start || !end || end <= start) continue;
      found.push({ start, end, text: match[0].trim(), index, length });
    }
  }
  return found
    .sort((a, b) => a.index - b.index)
    .map(({ start, end, text: written }) => ({ start, end, text: written }));
}
