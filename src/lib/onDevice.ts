import { z } from "zod";
import { findDateRanges } from "./dates";
import { isExamPeriod } from "./examPeriod";
import { describeTerm, type ExtractContext } from "./prompt";
import { ExtractionSchema, type Extraction } from "./schema";
import { DeviceError, type LanguageModelSession } from "./deviceModel";

/*
  Reading on the student's own computer with the model Chrome ships (Gemini Nano, through the
  Prompt API). No key, no account, no cost, and the document never leaves the browser.

  It is a much smaller model than the one behind /api/extract, and testing it on real syllabi showed
  where it slips: it loses the evaluations inside a long schedule table, invents units and topics,
  sometimes ignores the JSON schema, and now and then never stops writing. So the work is split
  into small, guarded steps:
  1. Plain code finds every line with a date (`dateBlocks`). The model only labels those lines.
  2. A second pass reads the whole text for units, undated evaluations and passing rules.
  3. Both use small schemas with bounded numbers, every answer is validated and has a time limit,
     and dates, units and topics the text never wrote are dropped.
*/

// Re-exported so the reader and its tests have one entry point; the UI imports deviceModel directly.
export * from "./deviceModel";

export type DeviceInput = { kind: "text"; pages: string[] } | { kind: "images"; images: Blob[] };

// What the small model is asked for. Classes are left out on purpose: in a schedule table they
// outnumber the evaluations twenty to one, and the model ends up labelling everything a class.
const DEVICE_KINDS = ["parcial", "recuperatorio", "entrega_tp", "laboratorio", "final", "feriado", "otro"] as const;
type DeviceKind = (typeof DEVICE_KINDS)[number];
// Unbounded integers let the model write digits forever; real values are small.
const small = (max: number) => z.number().int().min(1).max(max);
// Kind and date are plain strings in the schema, checked here instead: with an enum or a pattern,
// Chrome's constrained decoding stalled for minutes on real schedules.
const kind = z.string().transform(toKind);
const date = z.string().nullable().transform(toIsoDate);

const DeviceEventsSchema = z.object({
  events: z.array(
    z.object({
      kind,
      title: z.string(),
      sequence: small(9).nullable(),
      date,
      originalText: z.string(),
      units: z.array(small(30)).nullable(),
    }),
  ),
});

const DeviceDetailsSchema = z.object({
  units: z.array(z.object({ number: small(30), title: z.string(), topics: z.array(z.string()) })),
  pending: z.array(z.object({ kind, description: z.string(), count: small(20).nullable() })),
  passingRules: z.array(z.string()),
});

/** "Parcial", " entrega del TP ", "examen final": the closest kind, or "otro". */
function toKind(raw: string): DeviceKind {
  const text = fold(raw).replace(/ /g, "_");
  if ((DEVICE_KINDS as readonly string[]).includes(text)) return text as DeviceKind;
  if (text.includes("recuperatorio")) return "recuperatorio";
  if (text.includes("parcial")) return "parcial";
  if (text.includes("laboratorio")) return "laboratorio";
  if (/entrega|tp|trabajo/.test(text)) return "entrega_tp";
  if (text.includes("final")) return "final";
  if (/feriado|asueto|receso/.test(text)) return "feriado";
  return "otro";
}

/** A real calendar date as YYYY-MM-DD, or null. */
function toIsoDate(raw: string | null): string | null {
  const text = raw?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [year, month, day] = text.split("-").map(Number) as [number, number, number];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day ? text : null;
}

/** pdf.js pads table cells with runs of spaces; the model writes them back one token at a time. */
const collapseSpaces = (text: string) => text.replace(/[ \t ]+/g, " ");

const DeviceAllSchema = DeviceEventsSchema.extend(DeviceDetailsSchema.shape);

function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  // "input": the shape the model writes, before the transforms above clean it up.
  const json: Record<string, unknown> = { ...z.toJSONSchema(schema, { io: "input" }) };
  delete json.$schema;
  return json;
}

const EVENTS_RULES = `Devolvé en events solo las evaluaciones y fechas importantes: parciales, recuperatorios, entregas de trabajos prácticos, laboratorios, finales, mesas de examen y feriados o días sin clase. Ignorá las clases comunes.
- kind: uno de parcial, recuperatorio, entrega_tp, laboratorio, final, feriado u otro.
- date: YYYY-MM-DD. Las fechas están en día/mes: "11/05/2026" es 2026-05-11. Si la línea no escribe el año, usá el del período.
- originalText: el texto de la fecha tal como está en la línea.
- title: nombre corto, por ejemplo "1er parcial" o "Entrega del trabajo final".
- sequence: el número de orden si lo tiene ("1°P" o "1° Examen Parcial" es 1); si no, null.
- units: las unidades que entran, si la línea lo dice (romanos a arábigos); si no, null.
- Una línea puede tener dos eventos, por ejemplo un recuperatorio y una entrega.
- No incluyas nombres de personas.`;

const DETAILS_RULES = `Devolvé:
- units: las unidades del programa, con su número (romanos a arábigos), su título y sus temas copiados del texto.
- pending: evaluaciones o entregas que el texto menciona sin fecha, por ejemplo "3 instancias de evaluación". Su kind es uno de parcial, recuperatorio, entrega_tp, laboratorio, final u otro.
- passingRules: condiciones de aprobación y regularización, en frases cortas.
Nunca inventes unidades ni temas: si el texto no los escribe, no van. No incluyas nombres de personas.`;

/** The instructions Chrome's model receives, shown as they are in "Cómo funciona". */
export const DEVICE_INSTRUCTIONS = {
  events: `Te paso las líneas con fecha de un documento de cátedra de una universidad argentina.\n${EVENTS_RULES}`,
  details: `Te paso el texto de un documento de cátedra de una universidad argentina.\n${DETAILS_RULES}`,
};

const contextLine = (ctx: ExtractContext) => `Materia: ${ctx.subjectName}. Período: ${describeTerm(ctx.term)}.`;

// Room left for the instructions, the schema and the answer when sizing a part of the document.
const RESERVED_TOKENS = 4000;
// Spanish averages a little over 3 characters per token; 2.5 leaves a margin.
const CHARS_PER_TOKEN = 2.5;
const MIN_PART_CHARS = 2000;
const DEFAULT_PART_CHARS = 12000;
// Dated lines go in smaller parts: the model labels a short list far more reliably than a long one.
const EVENT_PART_CHARS = 1500;
const SMALLEST_SPLIT = 200;
// A healthy answer takes 10 to 40 seconds; one that runs this long is stuck.
const DEFAULT_TIMEOUT_MS = 90_000;

function partBudget(contextWindow: number | undefined): number {
  if (!contextWindow) return DEFAULT_PART_CHARS;
  return Math.max(MIN_PART_CHARS, Math.floor((contextWindow - RESERVED_TOKENS) * CHARS_PER_TOKEN));
}

/** Groups pages into parts of at most `maxChars`, cutting a page only when it alone is too long. */
export function chunkPages(pages: string[], maxChars: number): string[] {
  const parts: string[] = [];
  let current = "";
  for (const page of pages.map((p) => p.trim()).filter(Boolean)) {
    for (let start = 0; start < page.length; start += maxChars) {
      const piece = page.slice(start, start + maxChars);
      if (current && current.length + 2 + piece.length > maxChars) {
        parts.push(current);
        current = "";
      }
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function splitInHalf(text: string): [string, string] {
  const middle = Math.floor(text.length / 2);
  const cut = text.lastIndexOf("\n", middle) > middle / 2 ? text.lastIndexOf("\n", middle) : middle;
  return [text.slice(0, cut), text.slice(cut)];
}

const MONTHS = [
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

// "11/05", "13 /03 / 2026" or "3 de junio". Only slashes: "Aula 2.1" and "RA 1-2" are not dates.
const ANY_DATE = new RegExp(
  `(?<![\\d/])(?:[12]\\d|3[01]|0?[1-9])\\s*/\\s*(?:1[0-2]|0?[1-9])(?![\\d])|(?<!\\d)(?:[12]\\d|3[01]|0?[1-9])\\s+de\\s+(?:${MONTHS.join("|")}|setiembre)`,
  "i",
);
// A line ending like "Viernes 23/10 -" goes on with the next date: it is one range.
const RANGE_CONTINUES = /(?:[-–]|\b(?:al|a|y|hasta))\s*$/i;
const LINES_AFTER_DATE = 6;
const MAX_BLOCK_CHARS = 300;

/**
 * Every line of the document that has a date, with the lines under it (schedule tables put the
 * date first and what happens that day in the next cells). Plain code, no model.
 */
export function dateBlocks(pages: string[]): string[] {
  const lines = pages
    .join("\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const blocks: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!ANY_DATE.test(lines[i] as string)) {
      i++;
      continue;
    }
    const block = [lines[i] as string];
    i++;
    while (i < lines.length && ANY_DATE.test(lines[i] as string) && RANGE_CONTINUES.test(block.at(-1) as string)) {
      block.push(lines[i] as string);
      i++;
    }
    for (let taken = 0; taken < LINES_AFTER_DATE && i < lines.length && !ANY_DATE.test(lines[i] as string); taken++) {
      block.push(lines[i] as string);
      i++;
    }
    blocks.push(block.join(" ").slice(0, MAX_BLOCK_CHARS));
  }
  return blocks;
}

function textWritesDate(source: string, iso: string): boolean {
  const [, month, day] = iso.split("-").map(Number);
  if (!month || !day) return false;
  const numeric = new RegExp(`(?<!\\d)0?${day}\\s*[/.-]\\s*0?${month}(?!\\d)`);
  const named = new RegExp(`(?<!\\d)0?${day}\\s+de\\s+${MONTHS[month - 1]}`, "i");
  return numeric.test(source) || named.test(source);
}

/**
 * Never invent dates: a date whose day and month do not appear in the text goes back to "no date
 * yet". A date inside a range the text writes ("08 al 12/09") becomes that range, read by code:
 * the first day is never written as DD/MM there, and the model is not asked for the last one.
 */
export function guardDates(extraction: Extraction, source: string, termYear?: number): Extraction {
  return {
    ...extraction,
    events: extraction.events.map((event) => {
      if (event.date === null) return event;
      const date = event.date;
      const year = termYear ?? Number(date.slice(0, 4));
      // The range is looked up on the same day and month in the term's year: the model's year may be off.
      const sameDay = `${year}${date.slice(4)}`;
      // A day inside the range that another line writes on its own ("Jueves 10/09 Entrega") is that day.
      const range = findDateRanges(source, year).find(
        (r) =>
          sameDay >= r.start &&
          sameDay <= r.end &&
          (sameDay === r.start || sameDay === r.end || !textWritesDate(source, sameDay)),
      );
      if (range) {
        const yearInferred =
          !range.text.includes(range.start.slice(0, 4)) && !range.text.includes(`/${range.start.slice(2, 4)}`);
        return { ...event, date: range.start, endDate: range.end, yearInferred };
      }
      if (!textWritesDate(source, date)) return { ...event, date: null, endDate: null, yearInferred: false };
      return termYear === undefined ? event : fixYear(event, source, termYear);
    }),
  };
}

function textWritesYear(source: string, iso: string): boolean {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return false;
  const years = `(?:${year}|${String(year).slice(2)})`;
  const numeric = new RegExp(`(?<!\\d)0?${day}\\s*/\\s*0?${month}\\s*/\\s*${years}(?!\\d)`);
  const named = new RegExp(`(?<!\\d)0?${day}\\s+de\\s+${MONTHS[month - 1]}(?:\\s+de)?\\s+${year}`, "i");
  return numeric.test(source) || named.test(source);
}

/**
 * The small model sometimes guesses a year the text never wrote ("Viernes 23/10" became 2020). An
 * unwritten year that is neither the term's nor the next one goes back to the term's, marked as assumed.
 */
function fixYear(event: Extraction["events"][number], source: string, termYear: number) {
  const date = event.date as string;
  const year = Number(date.slice(0, 4));
  if (year === termYear || year === termYear + 1 || textWritesYear(source, date)) return event;
  return { ...event, date: `${termYear}${date.slice(4)}`, yearInferred: true };
}

// Dated lines worth sending to the model. Everything else in a schedule is an ordinary class or a
// staff meeting, and leaving it out keeps the list short enough for the model to get it right.
const EVENT_WORDS =
  /parcial|recuperatorio|examen|examenes|final|entrega|\b(?:tps?|tpi|t\.\s?p\.?|t\.\s?f\.?)(?![a-z])|trabajo practico|trabajo final|laboratorio|coloquio|defensa|evaluacion|feriado|asueto|receso|sin clases?|no hay clases?|mesa/;

const mentionsEvent = (block: string) => EVENT_WORDS.test(fold(block));

// An answer that is just "Clase" or "Clase 12" is an ordinary class, which this path leaves out.
const isOrdinaryClass = (event: Extraction["events"][number]) => /^clases?(?: \d+)?$/.test(fold(event.title));

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const ROMAN = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"];

function textNamesUnit(source: string, number: number): boolean {
  const names = [String(number), ROMAN[number]].filter(Boolean).join("|");
  // "Unidad 3", "UNIDAD N° III", "Unidad Temática I" (how the SO plan lists them), "Unidad didáctica 2".
  return new RegExp(
    `unidad(?:es)?\\s*(?:(?:tem[aá]tica|did[aá]ctica)\\s+)?(?:n\\s*[°º.]?\\s*)?(?:${names})(?![\\w])`,
    "i",
  ).test(source);
}

// A unit heading: "Unidad Temática II – Administración de memoria", "UNIDAD 3: Procesos". In a
// schedule it can follow the date on the same line ("Martes 11/08 Unidad I: Introducción").
const UNIT_HEADING =
  /(?<![\p{L}])unidad\s*(?:(?:tem[aá]tica|did[aá]ctica)\s+)?(?:n\s*[°º.]?\s*)?([ivx]+|\d{1,2})\s*[-–:.]\s*([^\n]*)/giu;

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
function renumberUnits(units: Extraction["units"], source: string): Extraction["units"] {
  const sections = unitSections(source);
  return units.map((unit) => {
    if (textNamesUnit(source, unit.number)) return unit;
    const topics = unit.topics.map(fold).filter(Boolean);
    let best: UnitSection | null = null;
    let bestScore = 0;
    for (const section of sections) {
      const score = topics.filter((topic) => section.text.includes(topic)).length;
      if (score > bestScore) [best, bestScore] = [section, score];
    }
    return best ? { ...unit, number: best.number, title: best.title } : unit;
  });
}

/** Drops units the text never names ("Unidad 3", "UNIDAD III") and topics it never writes. */
export function guardUnits(units: Extraction["units"], source: string): Extraction["units"] {
  const text = fold(source);
  return renumberUnits(units, source)
    .filter((unit) => textNamesUnit(source, unit.number))
    .map((unit) => ({ ...unit, topics: unit.topics.filter((topic) => fold(topic) && text.includes(fold(topic))) }));
}

/** Joins the answers for each part of a document into one, keeping the first of any repeat. */
export function mergeExtractions(parts: Extraction[]): Extraction {
  const merged: Extraction = { subjectName: null, units: [], events: [], pending: [], passingRules: [] };
  for (const part of parts) {
    merged.subjectName ??= part.subjectName;
    for (const unit of part.units) {
      const same = merged.units.find((u) => u.number === unit.number);
      if (!same) merged.units.push(unit);
      else same.topics = [...new Set([...same.topics, ...unit.topics])];
    }
    for (const event of part.events) {
      const key = (e: Extraction["events"][number]) => `${e.kind}|${e.date}|${fold(e.title)}`;
      if (!merged.events.some((e) => key(e) === key(event))) merged.events.push(event);
    }
    for (const item of part.pending) {
      if (!merged.pending.some((p) => p.kind === item.kind && fold(p.description) === fold(item.description)))
        merged.pending.push(item);
    }
    for (const rule of part.passingRules) if (!merged.passingRules.includes(rule)) merged.passingRules.push(rule);
  }
  return merged;
}

type DeviceAnswer = {
  events?: z.infer<typeof DeviceEventsSchema>["events"];
  units?: z.infer<typeof DeviceDetailsSchema>["units"];
  pending?: z.infer<typeof DeviceDetailsSchema>["pending"];
  passingRules?: string[];
};

/**
 * The kind a title names outright ("1er Parcial Globalizador", "Coloquios TPI"). The small model
 * often picks a wrong kind for a title it copied right, so a clear title wins. Null when unclear.
 */
function kindFromTitle(title: string): DeviceKind | null {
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
function markCallForFinals(event: Extraction["events"][number], blocks: string): Extraction["events"][number] {
  if (event.kind !== "final" || event.date === null) return event;
  const date = event.date;
  const line = blocks.split("\n").find((block) => textWritesDate(block, date) && isExamPeriod(block));
  return line ? { ...event, kind: "otro" } : event;
}

/** The small model's answer in the shape the rest of the app uses. */
function toExtraction(answer: DeviceAnswer): Extraction {
  return ExtractionSchema.parse({
    subjectName: null,
    units: (answer.units ?? []).map((u) => ({ ...u, hours: null })),
    events: (answer.events ?? []).map((e) => ({
      ...e,
      kind: kindFromTitle(e.title) ?? e.kind,
      // The small model is not asked for the end of a range; guardDates reads it from the text.
      endDate: null,
      yearInferred: e.date !== null && !e.originalText.includes(e.date.slice(0, 4)) && !writesShortYear(e),
      modality: null,
      page: null,
    })),
    pending: answer.pending ?? [],
    passingRules: answer.passingRules ?? [],
  });
}

// "26/02/27": the year written with two digits right after the month.
function writesShortYear(event: { date: string | null; originalText: string }): boolean {
  if (!event.date) return false;
  return new RegExp(`/\\s*0?${Number(event.date.slice(5, 7))}\\s*/\\s*${event.date.slice(2, 4)}(?!\\d)`).test(
    event.originalText,
  );
}

// DOMException is not an Error subclass everywhere, so check the name only.
function isQuotaError(error: unknown): boolean {
  return (error as { name?: unknown } | null)?.name === "QuotaExceededError";
}

/** Small models sometimes wrap the JSON in a markdown code block even when asked for JSON only. */
function parseJson(raw: string): unknown {
  const unfenced = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "");
  try {
    return JSON.parse(unfenced);
  } catch {
    return null;
  }
}

async function askOnce<S extends z.ZodType>(
  session: LanguageModelSession,
  input: string | unknown[],
  schema: S,
  timeoutMs: number,
): Promise<z.infer<S>> {
  // A small model sometimes answers with broken or off-schema JSON, or never finishes; one more
  // try usually fixes it.
  for (let attempt = 0; attempt < 2; attempt++) {
    const forked = session.clone ? await session.clone() : session;
    try {
      const raw = await forked.prompt(input, {
        responseConstraint: jsonSchema(schema),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const parsed = schema.safeParse(parseJson(raw));
      if (parsed.success) return parsed.data;
    } catch (error) {
      if (isQuotaError(error)) throw error;
    } finally {
      if (forked !== session) forked.destroy();
    }
  }
  throw new DeviceError("unreadable");
}

export type DeviceProgress = { part: number; parts: number };
export type DeviceOptions = { timeoutMs?: number };

type Task = { pass: "events" | "details"; text: string };

export async function extractOnDevice(
  session: LanguageModelSession,
  input: DeviceInput,
  ctx: ExtractContext,
  onProgress?: (progress: DeviceProgress) => void,
  options: DeviceOptions = {},
): Promise<Extraction> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (input.kind === "images") {
    onProgress?.({ part: 1, parts: 1 });
    const instructions = `Te paso fotos de un documento de cátedra de una universidad argentina.\n${EVENTS_RULES}\n${DETAILS_RULES}\n${contextLine(ctx)}`;
    const message = {
      role: "user",
      content: [
        ...input.images.map((image) => ({ type: "image", value: image })),
        { type: "text", value: instructions },
      ],
    };
    try {
      return toExtraction(await askOnce(session, [message], DeviceAllSchema, timeoutMs));
    } catch (error) {
      throw isQuotaError(error) ? new DeviceError("too_large") : error;
    }
  }

  const pages = input.pages.map(collapseSpaces);
  const detailParts = chunkPages(pages, partBudget(session.contextWindow));
  if (detailParts.length === 0) throw new DeviceError("no_text");
  const eventParts = chunkPages(dateBlocks(pages).filter(mentionsEvent), EVENT_PART_CHARS);
  const queue: Task[] = [
    ...eventParts.map((text) => ({ pass: "events" as const, text })),
    ...detailParts.map((text) => ({ pass: "details" as const, text })),
  ];

  const answers: Extraction[] = [];
  let total = queue.length;
  let done = 0;
  let failed = 0;
  while (queue.length > 0) {
    const task = queue.shift() as Task;
    onProgress?.({ part: done + 1, parts: total });
    try {
      if (task.pass === "events") {
        const prompt = `${DEVICE_INSTRUCTIONS.events}\n${contextLine(ctx)}\n\nLíneas:\n${task.text}`;
        const answer = toExtraction(await askOnce(session, prompt, DeviceEventsSchema, timeoutMs));
        const guarded = guardDates(answer, task.text, ctx.term.year);
        const kept = guarded.events.filter((e) => !isOrdinaryClass(e));
        answers.push({ ...guarded, events: kept.map((e) => markCallForFinals(e, task.text)) });
      } else {
        const prompt = `${DEVICE_INSTRUCTIONS.details}\n${contextLine(ctx)}\n\nTexto:\n${task.text}`;
        const answer = toExtraction(await askOnce(session, prompt, DeviceDetailsSchema, timeoutMs));
        answers.push({ ...answer, units: guardUnits(answer.units, task.text) });
      }
      done++;
    } catch (error) {
      // One part the model cannot read should not throw away what the other parts found.
      if (error instanceof DeviceError && error.code === "unreadable") {
        failed++;
        done++;
        continue;
      }
      if (!isQuotaError(error)) throw error;
      if (task.text.length < SMALLEST_SPLIT) throw new DeviceError("too_large");
      const [first, second] = splitInHalf(task.text);
      queue.unshift({ pass: task.pass, text: first }, { pass: task.pass, text: second });
      total++;
    }
  }
  if (answers.length === 0 && failed > 0) throw new DeviceError("unreadable");
  return mergeExtractions(answers);
}
