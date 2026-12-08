import { expect, test } from "vitest";
import type { Extraction } from "@/lib/schema";
import { makeEvent, makeSubject, makeUnit } from "@/test/factories";
import { estimateCostUsd, findBackupSubject, scoreExtraction, upsertSection } from "./evalScore";

const expected = makeSubject("ex", "Bases de Datos", {
  units: [makeUnit(1, "Intro"), makeUnit(2, "Modelado"), makeUnit(3, "Relacional")],
  events: [
    makeEvent("e1", { kind: "parcial", date: "2026-05-11" }),
    makeEvent("e2", { kind: "parcial", sequence: 2, title: "2do parcial", date: "2026-06-25" }),
    makeEvent("e3", { kind: "recuperatorio", date: null }),
  ],
});

function got(events: Partial<Extraction["events"][number]>[], units: number[] = []): Extraction {
  return {
    subjectName: null,
    units: units.map((number) => ({ number, title: "", topics: [], hours: null })),
    events: events.map((e) => ({
      kind: "parcial",
      title: "",
      sequence: null,
      date: null,
      endDate: null,
      originalText: "",
      yearInferred: false,
      units: null,
      modality: null,
      page: null,
      ...e,
    })),
    pending: [],
    passingRules: [],
  };
}

const documentDates = ["2026-05-11", "2026-06-25", "2026-05-14"];

test("counts dated events found with the same kind and date", () => {
  const score = scoreExtraction(
    expected,
    got([{ date: "2026-05-11" }, { kind: "entrega_tp", date: "2026-06-25" }]),
    documentDates,
  );
  expect(score.datedExpected).toBe(2);
  expect(score.datedHit).toBe(1);
});

test("a date that is in the document is not invented, even if it is a class", () => {
  const score = scoreExtraction(expected, got([{ kind: "clase", date: "2026-05-14" }]), documentDates);
  expect(score.invented).toEqual([]);
});

test("reports every date the document never wrote", () => {
  const score = scoreExtraction(expected, got([{ date: "2026-05-12" }, { date: null }]), documentDates);
  expect(score.invented).toEqual(["2026-05-12"]);
});

test("counts units found by number", () => {
  const score = scoreExtraction(expected, got([], [1, 3, 9]), documentDates);
  expect(score).toMatchObject({ unitsExpected: 3, unitsHit: 2 });
});

test("estimates cost from the published per-million-token prices", () => {
  expect(estimateCostUsd("claude-opus-5-5", { inputTokens: 1_000_000, outputTokens: 100_000 })).toBeCloseTo(6);
  expect(estimateCostUsd("claude-haiku-5-5", { inputTokens: 2_000_000, outputTokens: 0 })).toBeCloseTo(0.2);
  expect(estimateCostUsd("some-other-model", { inputTokens: 1, outputTokens: 1 })).toBeNull();
});

test("replaces only the section of the model that ran", () => {
  const first = upsertSection("# Evaluación\n", "claude-haiku-5-5", "## haiku v1");
  const both = upsertSection(first, "claude-opus-5-5", "## opus v1");
  const updated = upsertSection(both, "claude-haiku-5-5", "## haiku v2");
  expect(updated).toContain("## opus v1");
  expect(updated).toContain("## haiku v2");
  expect(updated).not.toContain("haiku v1");
  expect(updated.indexOf("haiku v2")).toBeLessThan(updated.indexOf("opus v1"));
});

test("finds the subject a backup holds for an example, by name and ignoring the example itself", () => {
  const read = makeSubject("s1", "bases de datos");
  const subjects = [makeSubject("ex-bd", "Bases de Datos"), makeSubject("s2", "Física"), read];
  expect(findBackupSubject(expected, subjects)).toBe(read);
  expect(findBackupSubject(makeSubject("ex-an", "Análisis Numérico"), subjects)).toBeUndefined();
});
