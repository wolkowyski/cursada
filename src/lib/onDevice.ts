import { z } from "zod";
import { isoOf } from "./dates";
import { DeviceError, type LanguageModelSession } from "./deviceModel";
import { chunkPages, cleanPage, dateBlocks, mentionsEvent, splitInHalf } from "./documentText";
import {
  guardDates,
  guardPending,
  guardUnits,
  isOrdinaryClass,
  kindFromTitle,
  markCallForFinals,
  numberFromTitle,
  textWritesYear,
} from "./guards";
import { describeTerm, type ExtractContext } from "./prompt";
import { ExtractionSchema, type Extraction } from "./schema";
import { fold } from "./text";

/*
  Reading on the student's own computer with the model Chrome ships (Gemini Nano, through the
  Prompt API). No key, no account, no cost, and the document never leaves the browser.

  It is a much smaller model than the one behind /api/extract, and testing it on real syllabi showed
  where it slips: it loses the evaluations inside a long schedule table, invents units and topics,
  sometimes ignores the JSON schema, and now and then never stops writing. So the work is split
  into small, guarded steps:
  1. Plain code finds every line with a date (documentText.ts). The model only labels those lines.
  2. A second pass reads the whole text for units, undated evaluations and passing rules.
  3. Both use small schemas with bounded numbers, every answer is validated and has a time limit,
     and dates, units and topics the text never wrote are dropped (guards.ts).
*/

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
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw?.trim() ?? "") ?? [];
  return day ? isoOf(Number(year), Number(month), Number(day)) : null;
}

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

const writesYear = (text: string, date: string) => text.includes(date.slice(0, 4)) || textWritesYear(text, date);

/** The small model's answer in the shape the rest of the app uses. */
function toExtraction(answer: DeviceAnswer): Extraction {
  return ExtractionSchema.parse({
    subjectName: null,
    units: (answer.units ?? []).map((u) => ({ ...u, hours: null })),
    events: (answer.events ?? []).map((e) => ({
      ...e,
      kind: kindFromTitle(e.title) ?? e.kind,
      sequence: numberFromTitle(e.title) ?? e.sequence,
      // The small model is not asked for the end of a range; guardDates reads it from the text.
      endDate: null,
      yearInferred: e.date !== null && !writesYear(e.originalText, e.date),
      modality: null,
      page: null,
    })),
    pending: answer.pending ?? [],
    passingRules: answer.passingRules ?? [],
  });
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
type Reader = { session: LanguageModelSession; ctx: ExtractContext; timeoutMs: number };

/** Photos go in one message, with everything asked at once: there is no text to split or to check against. */
async function readImages({ session, ctx, timeoutMs }: Reader, images: Blob[]): Promise<Extraction> {
  const instructions = `Te paso fotos de un documento de cátedra de una universidad argentina.\n${EVENTS_RULES}\n${DETAILS_RULES}\n${contextLine(ctx)}`;
  const message = {
    role: "user",
    content: [...images.map((image) => ({ type: "image", value: image })), { type: "text", value: instructions }],
  };
  try {
    return toExtraction(await askOnce(session, [message], DeviceAllSchema, timeoutMs));
  } catch (error) {
    throw isQuotaError(error) ? new DeviceError("too_large") : error;
  }
}

async function readPart({ session, ctx, timeoutMs }: Reader, { pass, text }: Task): Promise<Extraction> {
  if (pass === "details") {
    const prompt = `${DEVICE_INSTRUCTIONS.details}\n${contextLine(ctx)}\n\nTexto:\n${text}`;
    const answer = toExtraction(await askOnce(session, prompt, DeviceDetailsSchema, timeoutMs));
    return { ...answer, units: guardUnits(answer.units, text) };
  }
  const prompt = `${DEVICE_INSTRUCTIONS.events}\n${contextLine(ctx)}\n\nLíneas:\n${text}`;
  const answer = toExtraction(await askOnce(session, prompt, DeviceEventsSchema, timeoutMs));
  const events = guardDates(answer.events, text, ctx.term.year).filter((e) => !isOrdinaryClass(e));
  return { ...answer, events: events.map((e) => markCallForFinals(e, text)) };
}

export async function extractOnDevice(
  session: LanguageModelSession,
  input: DeviceInput,
  ctx: ExtractContext,
  onProgress?: (progress: DeviceProgress) => void,
  { timeoutMs = DEFAULT_TIMEOUT_MS }: DeviceOptions = {},
): Promise<Extraction> {
  const reader = { session, ctx, timeoutMs };
  if (input.kind === "images") {
    onProgress?.({ part: 1, parts: 1 });
    return readImages(reader, input.images);
  }

  const pages = input.pages.map(cleanPage);
  const detailParts = chunkPages(pages, partBudget(session.contextWindow));
  if (detailParts.length === 0) throw new DeviceError("no_text");
  const eventParts = chunkPages(dateBlocks(pages).filter(mentionsEvent), EVENT_PART_CHARS);
  const queue: Task[] = [
    ...eventParts.map((text) => ({ pass: "events" as const, text })),
    ...detailParts.map((text) => ({ pass: "details" as const, text })),
  ];

  const answers: Extraction[] = [];
  let failed = 0;
  for (let task = queue.shift(); task; task = queue.shift()) {
    const done = answers.length + failed;
    onProgress?.({ part: done + 1, parts: done + 1 + queue.length });
    try {
      answers.push(await readPart(reader, task));
    } catch (error) {
      // One part the model cannot read should not throw away what the other parts found.
      if (error instanceof DeviceError && error.code === "unreadable") failed++;
      else if (!isQuotaError(error)) throw error;
      else if (task.text.length < SMALLEST_SPLIT) throw new DeviceError("too_large");
      else queue.unshift(...splitInHalf(task.text).map((text) => ({ pass: task.pass, text })));
    }
  }
  if (answers.length === 0) throw new DeviceError("unreadable");
  const merged = mergeExtractions(answers);
  return { ...merged, pending: guardPending(merged.pending, merged.events) };
}
