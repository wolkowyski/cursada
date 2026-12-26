import { describe, expect, test } from "vitest";
import { mergeExtraction, resolveConflict, updateEvent } from "./merge";
import type { Extraction, SourceDoc, Subject } from "./schema";

function emptySubject(name: string): Subject {
  return {
    id: "s1",
    name,
    term: { year: 2026, number: 1 },
    documents: [],
    units: [],
    events: [],
    pending: [],
    conflicts: [],
    passingRules: [],
    isExample: false,
  };
}

function doc(id: string): SourceDoc {
  return { id, fileName: `${id}.pdf`, kind: "pdf", addedAt: "2026-03-10T12:00:00.000Z", summary: "" };
}

function idGenerator(): () => string {
  let next = 0;
  return () => `id${++next}`;
}

type ExtractedEvent = Extraction["events"][number];

function parcial(sequence: number, date: string | null, overrides: Partial<ExtractedEvent> = {}): ExtractedEvent {
  return {
    kind: "parcial",
    title: `${sequence}er parcial`,
    sequence,
    date,
    endDate: null,
    originalText: date ?? "a confirmar",
    yearInferred: false,
    units: null,
    modality: null,
    page: null,
    ...overrides,
  };
}

// Bases de Datos, first-term 2026 schedule: first parcial on 11/05 covering units I to III.
const basesDeDatos: Extraction = {
  subjectName: "Bases de Datos",
  units: [
    { number: 1, title: "Introducción a las bases de datos", topics: ["Conceptos", "Arquitectura"], hours: null },
    { number: 2, title: "Modelo relacional", topics: ["Álgebra relacional"], hours: null },
  ],
  events: [parcial(1, "2026-05-11", { units: [1, 2, 3] }), parcial(2, "2026-06-25", { units: [4, 5] })],
  pending: [{ kind: "recuperatorio", description: "2do recuperatorio", count: 1 }],
  passingRules: ["Aprobar los dos parciales"],
};

describe("mergeExtraction", () => {
  test("merging the same extraction twice changes nothing", () => {
    const newId = idGenerator();
    const once = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const twice = mergeExtraction(once, basesDeDatos, doc("d1"), newId);
    expect(twice).toEqual(once);
    expect(twice.events).toHaveLength(2);
    expect(twice.units).toHaveLength(2);
    expect(twice.pending).toHaveLength(1);
  });

  test("repeated rows of one document are separate events, not conflicts", () => {
    // A schedule lists many classes with the same title on different days.
    const clase = (date: string) => parcial(1, date, { kind: "clase", title: "Clase", sequence: null });
    const schedule: Extraction = {
      ...basesDeDatos,
      events: [clase("2026-03-16"), clase("2026-03-19"), clase("2026-03-26")],
    };
    const newId = idGenerator();
    const once = mergeExtraction(emptySubject("Bases de Datos"), schedule, doc("d1"), newId);
    expect(once.events.map((e) => e.date)).toEqual(["2026-03-16", "2026-03-19", "2026-03-26"]);
    expect(once.conflicts).toEqual([]);
    expect(mergeExtraction(once, schedule, doc("d1"), newId)).toEqual(once);
  });

  test("another day off in a second document is a new event, while an evaluation that moved is a conflict", () => {
    const row = (kind: ExtractedEvent["kind"], title: string, date: string) =>
      parcial(1, date, { kind, title, sequence: null });
    const newId = idGenerator();
    const first = {
      ...basesDeDatos,
      events: [row("feriado", "Feriado", "2026-05-01"), row("entrega_tp", "Entrega", "2026-05-08")],
    };
    const second = {
      ...basesDeDatos,
      events: [row("feriado", "Feriado", "2026-05-25"), row("entrega_tp", "Entrega", "2026-05-15")],
    };
    const merged = mergeExtraction(
      mergeExtraction(emptySubject("BD"), first, doc("d1"), newId),
      second,
      doc("d2"),
      newId,
    );
    expect(merged.events.map((e) => e.date)).toEqual(["2026-05-01", "2026-05-08", "2026-05-25"]);
    expect(merged.conflicts).toMatchObject([{ current: "2026-05-08", incoming: "2026-05-15" }]);
  });

  test("a row that kept its date is matched before one that is new", () => {
    const entrega = (date: string) => parcial(1, date, { kind: "entrega_tp", title: "Entrega", sequence: null });
    const newId = idGenerator();
    const first = mergeExtraction(
      emptySubject("BD"),
      { ...basesDeDatos, events: [entrega("2026-05-10")] },
      doc("d1"),
      newId,
    );
    const both = { ...basesDeDatos, events: [entrega("2026-05-03"), entrega("2026-05-10")] };
    const merged = mergeExtraction(first, both, doc("d2"), newId);
    expect(merged.events.map((e) => e.date)).toEqual(["2026-05-10", "2026-05-03"]);
    expect(merged.conflicts).toEqual([]);
  });

  test("the same units in another order, or none, are not a conflict", () => {
    const newId = idGenerator();
    const first = mergeExtraction(emptySubject("BD"), basesDeDatos, doc("d1"), newId);
    for (const units of [[3, 2, 1, 1], []]) {
      const again = { ...basesDeDatos, events: [parcial(1, "2026-05-11", { units })] };
      expect(mergeExtraction(first, again, doc("d2"), newId).conflicts).toEqual([]);
    }
  });

  test("keeps where each fact came from", () => {
    const merged = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), idGenerator());
    expect(merged.events[0]?.origins).toEqual([{ documentId: "d1", page: null }]);
    expect(merged.documents.map((d) => d.id)).toEqual(["d1"]);
  });

  test("a dated parcial from a later document lowers the count of an earlier pending item", () => {
    // Análisis Numérico: the programa only says there are 3 evaluations, with no dates.
    const programa: Extraction = {
      subjectName: "Análisis Numérico",
      units: [],
      events: [],
      pending: [{ kind: "parcial", description: "3 instancias de evaluación", count: 3 }],
      passingRules: [],
    };
    const planificacion: Extraction = { ...programa, pending: [], events: [parcial(1, "2026-04-20")] };
    const newId = idGenerator();
    const afterPrograma = mergeExtraction(emptySubject("Análisis Numérico"), programa, doc("d1"), newId);
    const afterBoth = mergeExtraction(afterPrograma, planificacion, doc("d2"), newId);
    expect(afterBoth.pending).toHaveLength(1);
    expect(afterBoth.pending[0]?.count).toBe(2);
  });

  test("a hand-edited date is not overwritten by a later document; a conflict is raised instead", () => {
    const newId = idGenerator();
    const merged = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const firstId = merged.events[0]!.id;
    const edited = updateEvent(merged, firstId, { date: "2026-05-11" });
    const update: Extraction = { ...basesDeDatos, events: [parcial(1, "2026-05-18")] };
    const result = mergeExtraction(edited, update, doc("d2"), newId);

    expect(result.events.find((e) => e.id === firstId)?.date).toBe("2026-05-11");
    expect(result.conflicts).toEqual([
      {
        id: expect.any(String),
        target: { type: "event", eventId: firstId },
        field: "date",
        current: "2026-05-11",
        incoming: "2026-05-18",
        incomingEnd: null,
        incomingOrigin: { documentId: "d2", page: null },
      },
    ]);
  });

  test("an unknown date is filled in by a later document without a conflict", () => {
    const newId = idGenerator();
    const first = mergeExtraction(
      emptySubject("Sistemas Operativos"),
      { ...basesDeDatos, events: [parcial(1, null)] },
      doc("d1"),
      newId,
    );
    const second = mergeExtraction(first, { ...basesDeDatos, events: [parcial(1, "2026-05-11")] }, doc("d2"), newId);
    expect(second.events[0]?.date).toBe("2026-05-11");
    expect(second.conflicts).toEqual([]);
  });

  test("a range from a later document adds its last day without a conflict", () => {
    const newId = idGenerator();
    const week = (endDate: string | null) => ({ ...basesDeDatos, events: [parcial(1, "2026-09-08", { endDate })] });
    const first = mergeExtraction(emptySubject("Sistemas Operativos"), week(null), doc("d1"), newId);
    const second = mergeExtraction(first, week("2026-09-12"), doc("d2"), newId);
    expect(second.events[0]?.endDate).toBe("2026-09-12");
    expect(second.conflicts).toEqual([]);
    // A different last day alone is not worth a conflict: the first one read stays.
    const third = mergeExtraction(second, week("2026-09-11"), doc("d3"), newId);
    expect(third.events[0]?.endDate).toBe("2026-09-12");
    expect(third.conflicts).toEqual([]);
  });

  test("drops a last day that is not after the first", () => {
    const backwards = { ...basesDeDatos, events: [parcial(1, "2026-09-12", { endDate: "2026-09-08" })] };
    const merged = mergeExtraction(emptySubject("SO"), backwards, doc("d1"), idGenerator());
    expect(merged.events[0]).toMatchObject({ date: "2026-09-12", endDate: null });
  });

  test("an unknown date filled in by a range gets both days", () => {
    const newId = idGenerator();
    const first = mergeExtraction(
      emptySubject("SO"),
      { ...basesDeDatos, events: [parcial(1, null)] },
      doc("d1"),
      newId,
    );
    const ranged = { ...basesDeDatos, events: [parcial(1, "2026-09-08", { endDate: "2026-09-12" })] };
    const second = mergeExtraction(first, ranged, doc("d2"), newId);
    expect(second.events[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12" });
  });

  test("a new topic is added to an existing unit", () => {
    const newId = idGenerator();
    const first = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const more: Extraction = {
      ...basesDeDatos,
      units: [
        { number: 2, title: "Modelo relacional", topics: ["Álgebra relacional", "Cálculo relacional"], hours: 14 },
      ],
    };
    const result = mergeExtraction(first, more, doc("d2"), newId);
    const unit = result.units.find((u) => u.number === 2);
    expect(unit?.topics).toEqual(["Álgebra relacional", "Cálculo relacional"]);
    expect(unit?.hours).toBe(14);
  });

  test("a different unit title raises a conflict", () => {
    const newId = idGenerator();
    const first = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const renamed: Extraction = {
      ...basesDeDatos,
      units: [{ number: 2, title: "Diseño lógico", topics: [], hours: null }],
    };
    const result = mergeExtraction(first, renamed, doc("d2"), newId);
    expect(result.units.find((u) => u.number === 2)?.title).toBe("Modelo relacional");
    expect(result.conflicts).toMatchObject([
      { target: { type: "unit", number: 2 }, field: "title", current: "Modelo relacional", incoming: "Diseño lógico" },
    ]);
  });

  test("flags a date far outside the subject's term", () => {
    const merged = mergeExtraction(
      emptySubject("Bases de Datos"),
      { ...basesDeDatos, events: [parcial(1, "2026-10-23")] },
      doc("d1"),
      idGenerator(),
    );
    expect(merged.events[0]?.outsideTerm).toBe(true);
  });
});

describe("resolveConflict", () => {
  test("choosing the incoming value applies it and clears the conflict", () => {
    const newId = idGenerator();
    const merged = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const firstId = merged.events[0]!.id;
    const withConflict = mergeExtraction(
      merged,
      { ...basesDeDatos, events: [parcial(1, "2026-05-18")] },
      doc("d2"),
      newId,
    );
    const resolved = resolveConflict(withConflict, withConflict.conflicts[0]!.id, "incoming");
    expect(resolved.events.find((e) => e.id === firstId)?.date).toBe("2026-05-18");
    expect(resolved.conflicts).toEqual([]);
  });

  test("choosing an incoming first day after the range's last day drops the last day", () => {
    const newId = idGenerator();
    const ranged = { ...basesDeDatos, events: [parcial(1, "2026-05-11", { endDate: "2026-05-15" })] };
    const merged = mergeExtraction(emptySubject("Bases de Datos"), ranged, doc("d1"), newId);
    const withConflict = mergeExtraction(
      merged,
      { ...basesDeDatos, events: [parcial(1, "2026-05-18")] },
      doc("d2"),
      newId,
    );
    const resolved = resolveConflict(withConflict, withConflict.conflicts[0]!.id, "incoming");
    expect(resolved.events[0]).toMatchObject({ date: "2026-05-18", endDate: null });
  });

  test("choosing a range keeps its last day", () => {
    const newId = idGenerator();
    const merged = mergeExtraction(emptySubject("SO"), basesDeDatos, doc("d1"), newId);
    const week = { ...basesDeDatos, events: [parcial(1, "2026-05-18", { endDate: "2026-05-22" })] };
    const withConflict = mergeExtraction(merged, week, doc("d2"), newId);
    const resolved = resolveConflict(withConflict, withConflict.conflicts[0]!.id, "incoming");
    expect(resolved.events[0]).toMatchObject({ date: "2026-05-18", endDate: "2026-05-22" });
  });

  test("the conflicts left open compare with the value just chosen or written by hand", () => {
    const newId = idGenerator();
    let subject = mergeExtraction(emptySubject("BD"), basesDeDatos, doc("d1"), newId);
    for (const [id, date] of [
      ["d2", "2026-05-18"],
      ["d3", "2026-05-20"],
    ] as const)
      subject = mergeExtraction(subject, { ...basesDeDatos, events: [parcial(1, date)] }, doc(id), newId);
    const chosen = resolveConflict(subject, subject.conflicts[0]!.id, "incoming");
    expect(chosen.conflicts).toMatchObject([{ current: "2026-05-18", incoming: "2026-05-20" }]);
    expect(updateEvent(chosen, chosen.events[0]!.id, { date: "2026-05-20" }).conflicts).toEqual([]);
  });

  test("keeping the current value only clears the conflict", () => {
    const newId = idGenerator();
    const merged = mergeExtraction(emptySubject("Bases de Datos"), basesDeDatos, doc("d1"), newId);
    const withConflict = mergeExtraction(
      merged,
      { ...basesDeDatos, events: [parcial(1, "2026-05-18")] },
      doc("d2"),
      newId,
    );
    const resolved = resolveConflict(withConflict, withConflict.conflicts[0]!.id, "current");
    expect(resolved.events[0]?.date).toBe("2026-05-11");
    expect(resolved.conflicts).toEqual([]);
  });
});

describe("updateEvent", () => {
  test("keeps a last day after the first and drops one that is not", () => {
    const merged = mergeExtraction(emptySubject("SO"), basesDeDatos, doc("d1"), idGenerator());
    const id = merged.events[0]!.id;
    expect(updateEvent(merged, id, { date: "2026-09-08", endDate: "2026-09-12" }).events[0]?.endDate).toBe(
      "2026-09-12",
    );
    expect(updateEvent(merged, id, { date: "2026-09-08", endDate: "2026-09-08" }).events[0]?.endDate).toBeNull();
    // Moving the first day past the last one drops the last one too.
    const ranged = updateEvent(merged, id, { date: "2026-09-08", endDate: "2026-09-12" });
    expect(updateEvent(ranged, id, { date: "2026-09-20" }).events[0]?.endDate).toBeNull();
  });

  test("marks the event as edited by hand and drops the inferred-year flag", () => {
    const merged = mergeExtraction(
      emptySubject("Bases de Datos"),
      { ...basesDeDatos, events: [parcial(1, "2026-05-11", { yearInferred: true })] },
      doc("d1"),
      idGenerator(),
    );
    const id = merged.events[0]!.id;
    const edited = updateEvent(merged, id, { date: "2026-05-12" });
    expect(edited.events[0]).toMatchObject({ date: "2026-05-12", editedByHand: true, yearInferred: false });
  });
});
