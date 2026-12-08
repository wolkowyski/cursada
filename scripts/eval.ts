/*
  Measures how well a model extracts the three example documents, against the hand-written answers
  in src/examples. Results go to docs/eval-results.md, one section per model. Two ways to run it:

  1. Free: read the three documents in the app with Chrome's built-in AI, export the data ("Exportar
     datos"), and score that backup. Nothing is called; the subjects must be named like the examples.

       npx tsx scripts/eval.ts --backup cursada-respaldo.json --label gemini-nano

  2. Paid: call Claude directly. It needs an API key and costs money: run it by hand, never in CI.

       CURSADA_EVAL_DIR="C:/path/to/pdfs" ANTHROPIC_API_KEY=... npx tsx scripts/eval.ts --model claude-opus-5-5

     The original PDFs are not in the repo; CURSADA_EVAL_DIR points at a folder that has them under
     the file names the examples record.
*/
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { format, resolveConfig } from "prettier";
import path from "node:path";
import { parseArgs } from "node:util";
import { EXAMPLES } from "@/examples";
import { termRange } from "@/lib/dates";
import { importState } from "@/lib/storage";
import { extractWithClaude, ExtractError } from "@/server/extract";
import { subjectToExtraction } from "@/server/fixtures";
// Every date written anywhere in each document, classes and meetings included: a returned date
// that is not in this list was invented.
import documentDates from "./eval-dates.json";
import { estimateCostUsd, findBackupSubject, scoreExtraction, upsertSection, type Score } from "./evalScore";

type Row = { subject: string; score?: Score; error?: string; inputTokens: number; outputTokens: number };

const RESULTS_FILE = path.join("docs", "eval-results.md");

const datesFor = (id: string) => (documentDates as Record<string, string[]>)[id] ?? [];

async function main() {
  const { values } = parseArgs({
    options: { model: { type: "string" }, backup: { type: "string" }, label: { type: "string" } },
  });
  if (values.backup) return scoreBackup(values.backup, values.label ?? "backup");

  const model = values.model;
  const dir = process.env.CURSADA_EVAL_DIR;
  if (!model || !dir)
    throw new Error(
      "Usage: npx tsx scripts/eval.ts --backup <file> --label <name>\n   or: CURSADA_EVAL_DIR=<folder> npx tsx scripts/eval.ts --model <id>",
    );

  const rows: Row[] = [];
  for (const subject of EXAMPLES) {
    const fileName = subject.documents[0]?.fileName ?? "";
    process.stdout.write(`${subject.name}… `);
    const data = (await readFile(path.join(dir, fileName))).toString("base64");
    const ctx = { subjectName: subject.name, term: subject.term, today: termRange(subject.term).start };
    try {
      const result = await extractWithClaude(
        { blocks: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data } }], ctx },
        { model },
      );
      rows.push({
        subject: subject.name,
        score: scoreExtraction(subject, result.extraction, datesFor(subject.id)),
        ...result.usage,
      });
      console.log("ok");
    } catch (error) {
      const code = error instanceof ExtractError ? error.code : String(error);
      rows.push({ subject: subject.name, error: code, inputTokens: 0, outputTokens: 0 });
      console.log(`error: ${code}`);
    }
  }

  const section = renderSection(model, rows);
  console.log(`\n${section}`);
  await saveSection(model, section);
}

/** Scores what the app itself read and saved: the free path, with no model call from here. */
async function scoreBackup(file: string, label: string) {
  const state = importState(await readFile(file, "utf8"));
  const rows: Row[] = EXAMPLES.map((expected) => {
    const read = findBackupSubject(expected, state.subjects);
    if (!read) return { subject: expected.name, error: "no está en el respaldo", inputTokens: 0, outputTokens: 0 };
    const score = scoreExtraction(expected, subjectToExtraction(read), datesFor(expected.id));
    return { subject: expected.name, score, inputTokens: 0, outputTokens: 0 };
  });
  const section = renderSection(label, rows, true);
  console.log(section);
  await saveSection(label, section);
}

function renderSection(model: string, rows: Row[], free = false): string {
  const usd = (n: number | null) => (free ? "gratis" : n === null ? "n/d" : `US$ ${n.toFixed(4)}`);
  const lines = [
    `## ${model}`,
    "",
    `Corrida: ${new Date().toISOString().slice(0, 10)}`,
    "",
    "| Documento | Eventos con fecha acertados | Fechas inventadas | Unidades acertadas | Tokens (entrada / salida) | Costo estimado |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const r of rows) {
    const cost = usd(estimateCostUsd(model, r));
    const tokens = `${r.inputTokens} / ${r.outputTokens}`;
    if (!r.score) lines.push(`| ${r.subject} | error: ${r.error} | – | – | ${tokens} | ${cost} |`);
    else {
      const s = r.score;
      const invented = s.invented.length === 0 ? "0" : `${s.invented.length} (${s.invented.join(", ")})`;
      lines.push(
        `| ${r.subject} | ${s.datedHit}/${s.datedExpected} | ${invented} | ${s.unitsHit}/${s.unitsExpected} | ${tokens} | ${cost} |`,
      );
    }
  }
  const total = rows.reduce(
    (t, r) => ({ inputTokens: t.inputTokens + r.inputTokens, outputTokens: t.outputTokens + r.outputTokens }),
    {
      inputTokens: 0,
      outputTokens: 0,
    },
  );
  lines.push(
    "",
    free
      ? "Leído en el navegador: sin tokens facturados, costo cero."
      : `Total: ${total.inputTokens} / ${total.outputTokens} tokens, ${usd(estimateCostUsd(model, total))}.`,
  );
  return lines.join("\n");
}

/** Replaces this model's section in the results file, keeping the other models' runs. */
async function saveSection(model: string, section: string) {
  let current = "";
  try {
    current = await readFile(RESULTS_FILE, "utf8");
  } catch {
    current = "# Evaluación de la extracción\n\nGenerado por `scripts/eval.ts`. Se corre a mano.\n";
  }
  const next = upsertSection(current, model, section);
  await mkdir(path.dirname(RESULTS_FILE), { recursive: true });
  // Formatted like the rest of the repo, so `prettier --check` in CI passes right after a run.
  const options = await resolveConfig(RESULTS_FILE);
  await writeFile(RESULTS_FILE, await format(next, { ...options, filepath: RESULTS_FILE }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
