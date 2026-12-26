import { isExamPeriod } from "./examPeriod";
import type { EventKind, Extraction } from "./schema";
import { fold } from "./text";
import { findDateRanges, findDates } from "./writtenDates";

/*
  What the small model answers, checked against the text it read. It never adds anything the document
  does not say: a date, a unit or a topic the text does not write is dropped.
*/

type ExtractedEvent = Extraction["events"][number];
type ExtractedUnit = Extraction["units"][number];

function textWritesDate(source: string, iso: string): boolean {
  if (findDates(source, Number(iso.slice(0, 4))).some((d) => d.iso.slice(5) === iso.slice(5))) return true;
  // "Parcial 11-05": too short to search a document for, but enough to confirm the date the model read.
  const [, month, day] = iso.split("-").map(Number);
  return new RegExp(`(?<!\\d)0?${day}\\s*[.-]\\s*0?${month}(?!\\d)`).test(source);
}

/** True when the text gives this date with its year, in four digits or two ("26/02/27"). */
export function textWritesYear(source: string, iso: string): boolean {
  return findDates(source, 0).some((d) => d.yearWritten && d.iso === iso);
}

/**
 * Never invent dates: a date whose day and month do not appear in the text goes back to "no date
 * yet". A date inside a range the text writes ("08 al 12/09") becomes that range, read by code:
 * the first day is never written as DD/MM there, and the model is not asked for the last one.
 */
export function guardDates(events: ExtractedEvent[], source: string, termYear: number): ExtractedEvent[] {
  const ranges = findDateRanges(source, termYear);
  return events.map((event) => {
    if (event.date === null) return event;
    // Ranges are looked up on the same day and month in the term's year: the model's year may be off.
    const sameDay = `${termYear}${event.date.slice(4)}`;
    const range = ranges.find((r) => sameDay >= r.start && sameDay <= r.end);
    // A day inside the range that another line writes on its own ("Jueves 10/09 Entrega") is that day.
    if (range && (sameDay === range.start || sameDay === range.end || !textWritesDate(source, sameDay))) {
      const [year, shortYear] = [range.start.slice(0, 4), `/${range.start.slice(2, 4)}`];
      const yearInferred = !range.text.includes(year) && !range.text.includes(shortYear);
      return { ...event, date: range.start, endDate: range.end, yearInferred };
    }
    if (!textWritesDate(source, event.date)) return { ...event, date: null, endDate: null, yearInferred: false };
    return fixYear(event, event.date, source, termYear);
  });
}

/**
 * The small model sometimes guesses a year the text never wrote ("Viernes 23/10" became 2020). An
 * unwritten year that is neither the term's nor the next one goes back to the term's, marked as assumed.
 */
function fixYear(event: ExtractedEvent, date: string, source: string, termYear: number): ExtractedEvent {
  const year = Number(date.slice(0, 4));
  if (year === termYear || year === termYear + 1 || textWritesYear(source, date)) return event;
  return { ...event, date: `${termYear}${date.slice(4)}`, yearInferred: true };
}

/** An answer that is just "Clase" or "Clase 12" is an ordinary class, which the on-device path leaves out. */
export const isOrdinaryClass = (event: ExtractedEvent) => /^clases?(?: \d+)?$/.test(fold(event.title));

/**
 * The kind a title names outright ("1er Parcial Globalizador", "Coloquios TPI"). The small model
 * often picks a wrong kind for a title it copied right, so a clear title wins. Null when unclear.
 */
export function kindFromTitle(title: string): EventKind | null {
  const text = fold(title);
  if (text.includes("recuperatorio")) return "recuperatorio";
  // A call for finals is a period of the faculty, not an evaluation of this course.
  if (isExamPeriod(title)) return "otro";
  if (text.includes("laboratorio")) return "laboratorio";
  if (text.includes("parcial") && !text.includes("entrega parcial")) return "parcial";
  if (/coloquio|defensa|entrega|\btpi?\b|trabajo (?:practico|final)/.test(text)) return "entrega_tp";
  if (/feriado|asueto|receso|sin clases?/.test(text)) return "feriado";
  return null;
}

/**
 * "Martes 20/10 – Exámenes 5to Llamado" came back as a final titled "Exámenes": the title lost the
 * call, but the dated line it came from still has it. Only a "final" is checked, so a parcial that
 * shares a block with other text keeps its kind.
 */
export function markCallForFinals(event: ExtractedEvent, blocks: string): ExtractedEvent {
  const { kind, date } = event;
  if (kind !== "final" || date === null) return event;
  const isCall = blocks.split("\n").some((block) => isExamPeriod(block) && textWritesDate(block, date));
  return isCall ? { ...event, kind: "otro" } : event;
}

const ORDINAL_WORDS = ["primer", "segund", "tercer", "cuart", "quint"];
const NUMBER_IN_TITLE =
  /(?:^|\s)(?:([1-9])\s?(?:\.?[°ºª]|er|ro|ra|do|da|to|ta)|(primer|segund|tercer|cuart|quint)[oa]?)(?![a-z])|(?:parcial|recuperatorio|\btpi?|practico|laboratorio) (?:n[°º.]* ?)?([1-9])(?!\d)/;

/**
 * The number a title gives ("2do Parcial", "Segundo parcial", "TP 3"). The small model answered 1 for a
 * "2do Parcial", and two parciales with the same number would be taken for one. Null when it gives none.
 */
export function numberFromTitle(title: string): number | null {
  const [, ordinal, word, plain] = NUMBER_IN_TITLE.exec(fold(title)) ?? [];
  if (word) return ORDINAL_WORDS.indexOf(word) + 1;
  return ordinal || plain ? Number(ordinal ?? plain) : null;
}

/**
 * The pass over the whole text also lists as pending what the dated lines already gave a date ("Parcial 1",
 * "2do parcial (unidades 3 y 4)", "Entrega del TP"). Those are dropped, and so is
 * a count ("3 instancias") once that many have a date.
 */
export function guardPending(pending: Extraction["pending"], events: ExtractedEvent[]): Extraction["pending"] {
  const dated = events.filter((e) => e.date !== null);
  return pending.filter(({ kind, description, count }) => {
    if (count !== null && count > 1) return dated.filter((e) => e.kind === kind).length < count;
    const number = numberFromTitle(description);
    const text = fold(description);
    return !dated.some(
      (e) => fold(e.title).includes(text) || (e.kind === kind && number !== null && e.sequence === number),
    );
  });
}

const ROMAN = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"];
// "Unidad 3", "UNIDAD N° III", "Unidad Temática I" (how the SO plan lists them), "Unidad didáctica 2".
const UNIT_WORD = "unidad(?:es)?\\s*(?:(?:tem[aá]tica|did[aá]ctica)\\s+)?(?:n\\s*[°º.]?\\s*)?";

function textNamesUnit(source: string, number: number): boolean {
  const names = [String(number), ROMAN[number]].filter(Boolean).join("|");
  return new RegExp(`${UNIT_WORD}(?:${names})(?!\\w)`, "i").test(source);
}

// A unit heading: "Unidad Temática II – Administración de memoria", "UNIDAD 3: Procesos". In a
// schedule it can follow the date on the same line ("Martes 11/08 Unidad I: Introducción").
const UNIT_HEADING = new RegExp(`(?<!\\p{L})${UNIT_WORD}([ivx]+|\\d{1,2})\\s*[-–:.]\\s*([^\\n]*)`, "giu");

type UnitSection = { number: number; title: string; text: string };

/** Each unit the text writes a heading for, with its title and the text under its headings. */
function unitSections(source: string): UnitSection[] {
  const matches = [...source.matchAll(UNIT_HEADING)];
  const sections: UnitSection[] = [];
  matches.forEach((match, i) => {
    const written = (match[1] as string).toLowerCase();
    const number = /^\d+$/.test(written) ? Number(written) : ROMAN.indexOf(written);
    if (number <= 0) return;
    const text = fold(source.slice(match.index, matches[i + 1]?.index ?? source.length));
    const same = sections.find((s) => s.number === number);
    if (same) same.text += ` ${text}`;
    else sections.push({ number, title: (match[2] as string).trim(), text });
  });
  return sections;
}

/**
 * The small model can copy a unit right but number it wrong (the SO plan came back as units 10 to
 * 17, then 20 to 26, all titled "Planificación Anual"). A unit whose number the text never names
 * takes the number and title of the heading whose text holds most of its topics.
 */
function renumber(unit: ExtractedUnit, sections: UnitSection[]): ExtractedUnit {
  const topics = unit.topics.map(fold).filter(Boolean);
  let best: UnitSection | null = null;
  let bestScore = 0;
  for (const section of sections) {
    const score = topics.filter((topic) => section.text.includes(topic)).length;
    if (score > bestScore) [best, bestScore] = [section, score];
  }
  return best ? { ...unit, number: best.number, title: best.title } : unit;
}

/** Drops units the text never names ("Unidad 3", "UNIDAD III") and topics it never writes. */
export function guardUnits(units: ExtractedUnit[], source: string): ExtractedUnit[] {
  const text = fold(source);
  const sections = unitSections(source);
  return units
    .map((unit) => (textNamesUnit(source, unit.number) ? unit : renumber(unit, sections)))
    .filter((unit) => textNamesUnit(source, unit.number))
    .map((unit) => ({ ...unit, topics: unit.topics.filter((topic) => fold(topic) && text.includes(fold(topic))) }));
}
