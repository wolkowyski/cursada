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
      endDate: null,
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

  test("accepts a range with its last day", () => {
    const range = { ...sample, events: [{ ...sample.events[0], date: "2026-09-08", endDate: "2026-09-12" }] };
    expect(ExtractionSchema.safeParse(range).success).toBe(true);
  });

  test("rejects an end date that is not ISO", () => {
    const bad = { ...sample, events: [{ ...sample.events[0], endDate: "12/09" }] };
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

  test("reads an event saved before ranges existed as a single day", () => {
    const oldEvent: Record<string, unknown> = { ...sample.events[0] };
    delete oldEvent.endDate;
    const saved = {
      version: 1,
      subjects: [
        {
          id: "s1",
          name: "Bases de Datos",
          term: { year: 2026, number: 1 },
          documents: [],
          units: [],
          events: [{ ...oldEvent, id: "e1", origins: [], editedByHand: false, outsideTerm: false }],
          pending: [],
          conflicts: [],
          passingRules: [],
          isExample: false,
        },
      ],
    };
    const parsed = AppStateSchema.safeParse(saved);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.subjects[0]?.events[0]?.endDate).toBeNull();
  });

  test("rejects another version", () => {
    expect(AppStateSchema.safeParse({ version: 2, subjects: [] }).success).toBe(false);
  });
});
