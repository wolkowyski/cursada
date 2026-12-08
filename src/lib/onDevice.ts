import { z } from "zod";
import { buildSystemPrompt, buildUserText, type ExtractContext } from "./prompt";
import { ExtractionSchema, type Extraction } from "./schema";

/*
  Reading on the student's own computer with the model Chrome ships (Gemini Nano, through the
  Prompt API). No key, no account, no cost, and the document never leaves the browser. It is a much
  smaller model than the one behind /api/extract, so this module adds guard rails around it: long
  documents go in parts, every answer is validated, and dates the text never wrote are dropped.
*/

export type DeviceAvailability = "unavailable" | "downloadable" | "downloading" | "available";

export type LanguageModelSession = {
  prompt(input: string | unknown[], options?: { responseConstraint?: object }): Promise<string>;
  clone?(): Promise<LanguageModelSession>;
  destroy(): void;
  contextWindow?: number;
};

export type LanguageModelApi = {
  availability(options?: object): Promise<DeviceAvailability>;
  create(options?: object): Promise<LanguageModelSession>;
};

export type DeviceInput = { kind: "text"; pages: string[] } | { kind: "images"; images: Blob[] };
export type DeviceErrorCode = "unreadable" | "too_large" | "no_text";

export class DeviceError extends Error {
  constructor(readonly code: DeviceErrorCode) {
    super(code);
    this.name = "DeviceError";
  }
}

const EXPECTED_IO = {
  expectedInputs: [{ type: "text", languages: ["es"] }, { type: "image" }],
  expectedOutputs: [{ type: "text", languages: ["es"] }],
};

/** Chrome's LanguageModel global, when this browser has one. */
export function getLanguageModel(): LanguageModelApi | null {
  const api = (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;
  return api ?? null;
}

export async function deviceAvailability(
  api: LanguageModelApi | null = getLanguageModel(),
): Promise<DeviceAvailability> {
  if (!api) return "unavailable";
  try {
    return await api.availability(EXPECTED_IO);
  } catch {
    return "unavailable";
  }
}

/**
 * Creates the session, downloading the model the first time. Call it straight from the click
 * handler: Chrome only starts a download while the page has a fresh user gesture.
 */
export function createDeviceSession(
  api: LanguageModelApi,
  onDownload?: (loaded: number) => void,
): Promise<LanguageModelSession> {
  return api.create({
    ...EXPECTED_IO,
    initialPrompts: [{ role: "system", content: buildSystemPrompt() }],
    monitor(monitor: EventTarget) {
      monitor.addEventListener("downloadprogress", (event) =>
        onDownload?.((event as Event & { loaded: number }).loaded),
      );
    },
  });
}

// The same schema the server sends to Claude, as plain JSON Schema for Chrome's responseConstraint.
const RESPONSE_SCHEMA: Record<string, unknown> = { ...z.toJSONSchema(ExtractionSchema) };
delete RESPONSE_SCHEMA.$schema;

// Room left for the instructions, the schema and the answer when sizing a part of the document.
const RESERVED_TOKENS = 4000;
// Spanish averages a little over 3 characters per token; 2.5 leaves a margin.
const CHARS_PER_TOKEN = 2.5;
const MIN_PART_CHARS = 2000;
const DEFAULT_PART_CHARS = 12000;
const SMALLEST_SPLIT = 200;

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

function textWritesDate(source: string, iso: string): boolean {
  const [, month, day] = iso.split("-").map(Number);
  if (!month || !day) return false;
  const numeric = new RegExp(`(?<!\\d)0?${day}\\s*[/.-]\\s*0?${month}(?!\\d)`);
  const named = new RegExp(`(?<!\\d)0?${day}\\s+de\\s+${MONTHS[month - 1]}`, "i");
  return numeric.test(source) || named.test(source);
}

/** Never invent dates: a date whose day and month do not appear in the text goes back to "no date yet". */
export function guardDates(extraction: Extraction, source: string): Extraction {
  return {
    ...extraction,
    events: extraction.events.map((event) =>
      event.date !== null && !textWritesDate(source, event.date)
        ? { ...event, date: null, yearInferred: false }
        : event,
    ),
  };
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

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

// DOMException is not an Error subclass everywhere, so check the name only.
function isQuotaError(error: unknown): boolean {
  return (error as { name?: unknown } | null)?.name === "QuotaExceededError";
}

async function askOnce(session: LanguageModelSession, input: string | unknown[]): Promise<Extraction> {
  // A small model sometimes answers with broken or off-schema JSON; one more try usually fixes it.
  for (let attempt = 0; attempt < 2; attempt++) {
    const forked = session.clone ? await session.clone() : session;
    try {
      const raw = await forked.prompt(input, { responseConstraint: RESPONSE_SCHEMA });
      const parsed = ExtractionSchema.safeParse(safeJson(raw));
      if (parsed.success) return parsed.data;
    } finally {
      if (forked !== session) forked.destroy();
    }
  }
  throw new DeviceError("unreadable");
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export type DeviceProgress = { part: number; parts: number };

export async function extractOnDevice(
  session: LanguageModelSession,
  input: DeviceInput,
  ctx: ExtractContext,
  onProgress?: (progress: DeviceProgress) => void,
): Promise<Extraction> {
  const instructions = buildUserText(ctx);

  if (input.kind === "images") {
    onProgress?.({ part: 1, parts: 1 });
    const message = {
      role: "user",
      content: [
        ...input.images.map((image) => ({ type: "image", value: image })),
        { type: "text", value: instructions },
      ],
    };
    try {
      return await askOnce(session, [message]);
    } catch (error) {
      throw isQuotaError(error) ? new DeviceError("too_large") : error;
    }
  }

  const queue = chunkPages(input.pages, partBudget(session.contextWindow));
  if (queue.length === 0) throw new DeviceError("no_text");

  const answers: Extraction[] = [];
  let total = queue.length;
  while (queue.length > 0) {
    const part = queue.shift() as string;
    onProgress?.({ part: answers.length + 1, parts: total });
    const note = total > 1 ? "\nEs una parte del documento: extraé solo lo que aparece en este fragmento." : "";
    try {
      const answer = await askOnce(session, `${part}\n\n---\n${instructions}${note}`);
      answers.push(guardDates(answer, part));
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      if (part.length < SMALLEST_SPLIT) throw new DeviceError("too_large");
      queue.unshift(...splitInHalf(part));
      total++;
    }
  }
  return mergeExtractions(answers);
}
