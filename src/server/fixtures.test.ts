import { expect, test } from "vitest";
import { ExtractionSchema } from "@/lib/schema";
import { fixtureFor, subjectToExtraction } from "./fixtures";
import { EXAMPLES } from "@/examples";

test("answers with the example whose document has the same file name", () => {
  expect(fixtureFor("Planificación 2026.pdf").subjectName).toBe("Sistemas Operativos");
});

test("matches a subject name too, ignoring case and accents", () => {
  expect(fixtureFor("analisis numerico").subjectName).toBe("Análisis Numérico");
});

test("falls back to Bases de Datos for anything else", () => {
  expect(fixtureFor("foto.jpg").subjectName).toBe("Bases de Datos");
});

test("turns a stored subject back into what the model would return", () => {
  const extraction = subjectToExtraction(EXAMPLES[0]!);
  expect(ExtractionSchema.safeParse(extraction).success).toBe(true);
  expect(extraction.events[0]).not.toHaveProperty("id");
  expect(extraction.units).toHaveLength(EXAMPLES[0]!.units.length);
});
