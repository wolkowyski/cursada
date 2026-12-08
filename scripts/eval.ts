/*
  Measures how well a model extracts the three example documents, against the hand-written answers
  in src/examples. It calls the real API, so it costs money: run it by hand, never in CI.

    CURSADA_EVAL_DIR="C:/path/to/pdfs" ANTHROPIC_API_KEY=... npx tsx scripts/eval.ts --model claude-opus-5-5

  The original PDFs are not in the repo; CURSADA_EVAL_DIR points at a folder that has them under the
  file names the examples record. Results go to docs/eval-results.md, one section per model.
*/
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { EXAMPLES } from "@/examples";
import { termRange } from "@/lib/dates";
import { extractWithClaude, ExtractError } from "@/server/extract";
// Every date written anywhere in each document, classes and meetings included: a returned date
// that is not in this list was invented.
import documentDates from "./eval-dates.json";
import { estimateCostUsd, scoreExtraction, upsertSection, type Score } from "./evalScore";

type Row = { subject: string; score?: Score; error?: string; inputTokens: number; outputTokens: number };

const RESULTS_FILE = path.join("docs", "eval-results.md");

async function main() {
  const { values } = parseArgs({ options: { model: { type: "string" } } });
  const model = values.model;
  const dir = process.env.CURSADA_EVAL_DIR;
  if (!model || !dir) throw new Error("Usage: CURSADA_EVAL_DIR=<folder> npx tsx scripts/eval.ts --model <id>");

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
      const dates = (documentDates as Record<string, string[]>)[subject.id] ?? [];
      rows.push({ subject: subject.name, score: scoreExtraction(subject, result.extraction, dates), ...result.usage });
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

function renderSection(model: string, rows: Row[]): string {
  const usd = (n: number | null) => (n === null ? "n/d" : `US$ ${n.toFixed(4)}`);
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
  lines.push("", `Total: ${total.inputTokens} / ${total.outputTokens} tokens, ${usd(estimateCostUsd(model, total))}.`);
  return lines.join("\n");
}

/** Replaces this model's section in the results file, keeping the other models' runs. */
async function saveSection(model: string, section: string) {
  let current = "";
  try {
    current = await readFile(RESULTS_FILE, "utf8");
  } catch {
    current = "# Evaluación de la extracción\n\nGenerado por `scripts/eval.ts`. Se corre a mano: cuesta plata.\n";
  }
  const next = upsertSection(current, model, section);
  await mkdir(path.dirname(RESULTS_FILE), { recursive: true });
  await writeFile(RESULTS_FILE, next);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
