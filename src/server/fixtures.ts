import { EXAMPLES } from "@/examples";
import type { Extraction, Subject } from "@/lib/schema";

/*
  Without ANTHROPIC_API_KEY (a fresh clone, CI, the e2e tests) the endpoint answers with one of the
  hand-checked example subjects instead of calling the model, so the whole app runs with no account.
*/

/** The stored subject as the model would have returned it: no ids, origins or local flags. */
export function subjectToExtraction(subject: Subject): Extraction {
  return {
    subjectName: subject.name,
    units: subject.units.map(({ number, title, topics, hours }) => ({ number, title, topics, hours })),
    events: subject.events.map(
      ({ kind, title, sequence, date, endDate, originalText, yearInferred, units, modality, page }) => ({
        kind,
        title,
        sequence,
        date,
        endDate,
        originalText,
        yearInferred,
        units,
        modality,
        page,
      }),
    ),
    pending: subject.pending.map(({ kind, description, count }) => ({ kind, description, count })),
    passingRules: subject.passingRules,
  };
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Picks the example by its document's file name or by subject name; Bases de Datos otherwise. */
export function fixtureFor(fileNameOrSubject: string): Extraction {
  const key = fold(fileNameOrSubject);
  const match =
    EXAMPLES.find((s) => s.documents.some((d) => fold(d.fileName) === key)) ??
    EXAMPLES.find((s) => key.includes(fold(s.name)));
  const subject = match ?? EXAMPLES[0];
  if (!subject) throw new Error("No example subjects bundled");
  return subjectToExtraction(subject);
}
