import type { Extraction, Subject } from "@/lib/schema";

export type Score = {
  /** Events in the expected answer that have a date. */
  datedExpected: number;
  /** Of those, how many the model returned with the same kind and the same date. */
  datedHit: number;
  /** Dates the model returned that appear nowhere in the document: the failure that matters most. */
  invented: string[];
  unitsExpected: number;
  unitsHit: number;
};

export function scoreExtraction(expected: Subject, got: Extraction, documentDates: string[]): Score {
  const dated = expected.events.filter((e) => e.date !== null);
  const datedHit = dated.filter((e) => got.events.some((g) => g.kind === e.kind && g.date === e.date)).length;

  const written = new Set(documentDates);
  const invented = got.events.flatMap((g) => (g.date !== null && !written.has(g.date) ? [g.date] : []));

  const gotUnits = new Set(got.units.map((u) => u.number));
  const unitsHit = expected.units.filter((u) => gotUnits.has(u.number)).length;

  return { datedExpected: dated.length, datedHit, invented, unitsExpected: expected.units.length, unitsHit };
}

/** US dollars per million tokens, input and output, from Anthropic's pricing page. */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

/** Null for a model whose price is not in the table: better no number than a made-up one. */
export function estimateCostUsd(model: string, usage: { inputTokens: number; outputTokens: number }): number | null {
  const price = PRICES[model];
  if (!price) return null;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Puts a model's section in the results file, replacing that model's previous run and keeping the rest. */
export function upsertSection(current: string, model: string, section: string): string {
  const start = `<!-- eval:${model} -->`;
  const end = `<!-- /eval:${model} -->`;
  const block = `${start}\n${section}\n${end}`;
  const pattern = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`);
  return pattern.test(current) ? current.replace(pattern, () => block) : `${current.trimEnd()}\n\n${block}\n`;
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/**
 * The subject a Cursada backup holds for one of the examples: same name, accents and case aside.
 * The examples themselves (ids starting with "ex-") are skipped, since they are the expected answer.
 */
export function findBackupSubject(expected: Subject, subjects: Subject[]): Subject | undefined {
  return subjects.find((s) => !s.id.startsWith("ex-") && fold(s.name) === fold(expected.name));
}
