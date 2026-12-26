import { isoOf } from "./dates";
import { fold } from "./text";

/*
  The dates a document writes, read by plain code so they never depend on a model. Day first, as in
  Argentina: "11/05", "13 /03 / 2026", "11-05-2026", "1° de mayo", "3 de setiembre", "11-may".
*/

const DAY = "([12]\\d|3[01]|0?[1-9])";
const MONTH = "(1[0-2]|0?[1-9])";
const YEAR = "(\\d{4}|\\d{2})";
const MONTH_NAME =
  "(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)(?!\\p{L})\\.?";
const MONTH_NUMBER: Record<string, number> = {
  ...{ ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8 },
  ...{ sep: 9, set: 9, oct: 10, nov: 11, dic: 12 },
};
const START = "(?<![\\d/])";
const ORDINAL = "(?:\\s?(?:[°º]|\\.[°º]|ro|er))?";
const SLASH_YEAR = `(?:\\s*/\\s*${YEAR})?`;
const AFTER_NAME = "(?:\\s+del?|\\s*,)?\\s+(\\d{4})";
const NAMED_YEAR = `(?:${AFTER_NAME})?`;

const toNumber = (text: string | undefined) => (text === undefined ? undefined : Number(text));
const monthNumber = (name: string | undefined) => name && MONTH_NUMBER[name.slice(0, 3).toLowerCase()];
const fullYear = (year: number) => (year < 100 ? 2000 + year : year);

// Dots and dashes only with a full year: "Aula 2.1" and "RA 1-2" are not dates. A month's name needs
// "de" or a dash touching it, so "Semana 3 Mayo" is not May 3rd.
const DATE_FORMS = [
  `${START}${DAY}\\s*/\\s*${MONTH}(?!\\d)(?:\\s*/\\s*${YEAR}(?!\\d))?`,
  `(?<![\\d/.-])${DAY}[.-]${MONTH}[.-](\\d{4})(?!\\d)`,
  `(?<!\\d)${DAY}${ORDINAL}(?:\\s+de\\s+|[-/])${MONTH_NAME}(?:${AFTER_NAME}|[-/]${YEAR})?(?!\\d)`,
].map((form) => new RegExp(form, "giu"));

export type WrittenDate = { iso: string; yearWritten: boolean };

/** Every single date the text writes. A year the text does not write is `year`. */
export function findDates(text: string, year: number): WrittenDate[] {
  return DATE_FORMS.flatMap((form) =>
    [...text.matchAll(form)].flatMap(([, day, month, ...years]) => {
      const written = toNumber(years.find((y) => y !== undefined));
      const monthOfYear = monthNumber(month) || Number(month);
      const iso = isoOf(written === undefined ? year : fullYear(written), monthOfYear, Number(day));
      return iso ? [{ iso, yearWritten: written !== undefined }] : [];
    }),
  );
}

export type DateRange = { start: string; end: string; text: string };

// "al", "a", "hasta", a dash; a weekday may follow ("Viernes 23/10 - Sábado 24/10"). "y" joins two
// separate days, not a range.
const SEPARATOR = "\\s*(?:al|a|hasta(?:\\s+el)?|-|–|—)";
const WEEKDAY =
  "(?:(?:lun(?:es)?|mar(?:tes)?|mi[eé](?:rcoles)?|jue(?:ves)?|vie(?:rnes)?|s[aá]b(?:ado)?|dom(?:ingo)?)\\.?\\s+)?";
const TO = `${SEPARATOR}\\s+${WEEKDAY}`;
// Between two full dates the dash may touch them: "23/10-24/10".
const TO_TIGHT = `${SEPARATOR}\\s*${WEEKDAY}`;

type RangeParts = [
  startDay: number | undefined,
  startMonth: number | undefined,
  startYear: number | undefined,
  endDay: number | undefined,
  endMonth: number | undefined,
  endYear: number | undefined,
];

// Each form, in the order they are tried: a later form never takes text an earlier one matched.
const RANGE_FORMS: { pattern: RegExp; read: (m: RegExpExecArray) => RangeParts }[] = [
  {
    // "23/10 - 24/10", "1/08/2026 al 31/12/2026"
    pattern: new RegExp(
      `${START}${DAY}\\s*/\\s*${MONTH}${SLASH_YEAR}${TO_TIGHT}${DAY}\\s*/\\s*${MONTH}${SLASH_YEAR}(?![\\d/])`,
      "giu",
    ),
    read: ([, d1, m1, y1, d2, m2, y2]) =>
      [d1, m1, y1, d2, m2, y2].map((part) => toNumber(part)) as unknown as RangeParts,
  },
  {
    // "3 de junio al 7 de julio", "3 al 7 de junio"
    pattern: new RegExp(
      `${START}${DAY}${ORDINAL}(?:\\s+de\\s+${MONTH_NAME})?${TO}${DAY}${ORDINAL}\\s+de\\s+${MONTH_NAME}${NAMED_YEAR}`,
      "giu",
    ),
    read: ([, d1, m1, d2, m2, y2]) => [
      toNumber(d1),
      monthNumber(m1) || undefined,
      undefined,
      toNumber(d2),
      monthNumber(m2) || undefined,
      toNumber(y2),
    ],
  },
  {
    // "08 al 12/09": the month written once, at the end.
    pattern: new RegExp(`${START}${DAY}${TO}${DAY}\\s*/\\s*${MONTH}${SLASH_YEAR}(?![\\d/])`, "giu"),
    read: ([, d1, d2, m2, y2]) => [toNumber(d1), undefined, undefined, toNumber(d2), toNumber(m2), toNumber(y2)],
  },
];

// In "Parcial 1 - 11/05" or "TP 2 – 15/05" the number belongs to the word before it and the dash only
// separates, so reading it as "the 1st to the 11th" would invent a date.
const NUMBERED_WORD =
  /(?:^|[^a-z])(?:parcial|recuperatorio|examen|evaluacion|coloquio|cuestionario|entrega|t\.? ?p\.?i?|trabajo practico|practic[oa]|laboratorio|lab|taller|actividad|guia|clase|encuentro|semana|unidad|tema|modulo|eje|bolilla|capitulo|instancia|llamado|aula|comision|numero|nro|n)[.°º\s]*$/;

function isNumbered(text: string, index: number, match: string, startMonth: number | undefined): boolean {
  const dashed = /^\d+\s*[-–—]/.test(match);
  return dashed && startMonth === undefined && NUMBERED_WORD.test(fold(text.slice(Math.max(0, index - 40), index)));
}

/**
 * Every date range the text writes ("08 al 12/09", "Viernes 23/10 - Sábado 24/10", "del 3 al 7
 * de junio"), with both ends as ISO dates. A year the text does not write is `year`.
 */
export function findDateRanges(text: string, year: number): DateRange[] {
  const found: (DateRange & { index: number; length: number })[] = [];
  for (const form of RANGE_FORMS) {
    for (const match of text.matchAll(form.pattern)) {
      const { index } = match;
      const { length } = match[0];
      if (found.some((f) => index < f.index + f.length && f.index < index + length)) continue;
      const parts = form.read(match);
      if (isNumbered(text, index, match[0], parts[1])) continue;
      const range = toRange(parts, year);
      if (range) found.push({ ...range, text: match[0].trim(), index, length });
    }
  }
  return found
    .sort((a, b) => a.index - b.index)
    .map(({ start, end, text: written }) => ({ start, end, text: written }));
}

/** Fills in the months and years the range leaves out; null when it does not end after it starts. */
function toRange(parts: RangeParts, year: number): { start: string; end: string } | null {
  const [startDay, writtenStartMonth, writtenStartYear, endDay, endMonth, writtenEndYear] = parts;
  if (!startDay || !endDay || !endMonth) return null;
  // "29 al 03/10": a start day after the end day belongs to the month before.
  const startMonth = writtenStartMonth ?? (startDay > endDay ? ((endMonth + 10) % 12) + 1 : endMonth);
  const crossesYear = startMonth > endMonth ? 1 : 0;
  const endYear = writtenEndYear === undefined ? undefined : fullYear(writtenEndYear);
  const startYear =
    writtenStartYear === undefined
      ? endYear === undefined
        ? year
        : endYear - crossesYear
      : fullYear(writtenStartYear);
  const start = isoOf(startYear, startMonth, startDay);
  const end = isoOf(endYear ?? startYear + crossesYear, endMonth, endDay);
  return start && end && end > start ? { start, end } : null;
}
