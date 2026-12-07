import { describe, expect, test } from "vitest";
import { AppStateSchema, ExtractionSchema, type Extraction } from "./schema";

const sample: Extraction = {
  subjectName: "Bases de Datos",
  units: [{ number: 1, title: "Introducción", topics: ["Modelo relacional"], hours: 12 }],
  events: [
    {
      kind: "parcial",
      title: "1er parcial",
      sequence: 1,
      date: "2026-05-11",
      originalText: "11/05",
      yearInferred: true,
      units: [1, 2, 3],
      modality: "escrito",
      page: 3,
    },
  ],
  pending: [{ kind: "parcial", description: "3 instancias de evaluación", count: 3 }],
  passingRules: ["75% de asistencia"],
};

describe("ExtractionSchema", () => {
  test("accepts a complete extraction", () => {
    expect(ExtractionSchema.safeParse(sample).success).toBe(true);
  });

  test("rejects a date that is not ISO", () => {
    const bad = { ...sample, events: [{ ...sample.events[0], date: "11/08/2026" }] };
    expect(ExtractionSchema.safeParse(bad).success).toBe(false);
  });

  test("accepts an event without a date when the original text says so", () => {
    const undated = { ...sample, events: [{ ...sample.events[0], date: null, originalText: "a confirmar" }] };
    expect(ExtractionSchema.safeParse(undated).success).toBe(true);
  });
});

describe("AppStateSchema", () => {
  test("accepts an empty state", () => {
    expect(AppStateSchema.safeParse({ version: 1, subjects: [] }).success).toBe(true);
  });

  test("rejects another version", () => {
    expect(AppStateSchema.safeParse({ version: 2, subjects: [] }).success).toBe(false);
  });
});
