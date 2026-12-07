import { describe, expect, test } from "vitest";
import { buildAgenda, thisWeek } from "./agenda";
import type { StoredEvent, Subject } from "./schema";

function event(id: string, overrides: Partial<StoredEvent>): StoredEvent {
  return {
    id,
    kind: "parcial",
    title: "1er parcial",
    sequence: 1,
    date: null,
    originalText: "",
    yearInferred: false,
    units: null,
    modality: null,
    page: null,
    origins: [],
    editedByHand: false,
    outsideTerm: false,
    ...overrides,
  };
}

function subject(id: string, name: string, events: StoredEvent[]): Subject {
  return {
    id,
    name,
    term: { year: 2026, number: 1 },
    documents: [],
    units: [1, 2, 3, 4].map((number) => ({
      number,
      title: `Unidad ${number}`,
      topics: [`Tema ${number}`],
      hours: null,
      origins: [],
      editedByHand: false,
    })),
    events,
    pending: [],
    conflicts: [],
    passingRules: [],
    isExample: false,
  };
}

const today = "2026-05-04";

const basesDeDatos = subject("bd", "Bases de Datos", [
  event("p1", { date: "2026-05-11", units: [1, 2, 3] }),
  event("c1", { kind: "clase", title: "Clase: SQL", sequence: null, date: "2026-05-05" }),
  event("p2", { title: "2do parcial", sequence: 2, date: "2026-06-25", units: [4] }),
]);
const sistemas = subject("so", "Sistemas Operativos", [
  event("tp", { kind: "entrega_tp", title: "Entrega parcial del TPI", sequence: null, date: "2026-05-08" }),
  event("fer", { kind: "feriado", title: "Feriado", sequence: null, date: "2026-05-06" }),
  event("sin", { kind: "laboratorio", title: "Laboratorio 2", sequence: 2, date: null }),
]);

describe("thisWeek", () => {
  test("the next evaluation within 21 days, with its units and topics", () => {
    const { focus } = thisWeek([basesDeDatos], today);
    expect(focus).toHaveLength(1);
    expect(focus[0]).toMatchObject({ subjectName: "Bases de Datos", daysLeft: 7, unitsUnknown: false });
    expect(focus[0]?.event.id).toBe("p1");
    expect(focus[0]?.units.map((u) => u.number)).toEqual([1, 2, 3]);
  });

  test("an evaluation without units says they are unknown", () => {
    const { focus } = thisWeek([sistemas], today);
    expect(focus[0]).toMatchObject({ unitsUnknown: true, units: [] });
    expect(focus[0]?.event.id).toBe("tp");
  });

  test("holidays never become a study focus, but they show in the next seven days", () => {
    const { focus, next7Days } = thisWeek([sistemas], today);
    expect(focus.map((f) => f.event.kind)).not.toContain("feriado");
    expect(next7Days.map((i) => i.event.id)).toEqual(["fer", "tp"]);
  });

  test("the next seven days leave classes out", () => {
    const { next7Days } = thisWeek([basesDeDatos], today);
    expect(next7Days.map((i) => i.event.id)).toEqual([]);
  });

  test("nothing within 21 days means no focus", () => {
    const { focus } = thisWeek([basesDeDatos], "2026-05-12");
    expect(focus).toEqual([]);
  });
});

describe("buildAgenda", () => {
  test("groups dated events by week, sorted by date, without classes by default", () => {
    const { weeks } = buildAgenda([basesDeDatos, sistemas], { showClasses: false });
    expect(weeks.map((w) => w.weekStart)).toEqual(["2026-05-04", "2026-05-11", "2026-06-22"]);
    expect(weeks[0]?.items.map((i) => i.event.id)).toEqual(["fer", "tp"]);
  });

  test("shows classes when asked", () => {
    const { weeks } = buildAgenda([basesDeDatos], { showClasses: true });
    expect(weeks[0]?.items.map((i) => i.event.id)).toEqual(["c1"]);
  });

  test("events without a date go to undated", () => {
    const { undated } = buildAgenda([sistemas], { showClasses: false });
    expect(undated.map((i) => i.event.id)).toEqual(["sin"]);
  });

  test("filters by subject", () => {
    const { weeks } = buildAgenda([basesDeDatos, sistemas], { showClasses: false, subjectIds: ["so"] });
    expect(weeks.flatMap((w) => w.items).every((i) => i.subjectId === "so")).toBe(true);
  });

  test("lists pending items with their subject", () => {
    const withPending: Subject = {
      ...sistemas,
      pending: [{ id: "x", kind: "parcial", description: "Parcial globalizador", count: 1, origins: [] }],
    };
    const { pending } = buildAgenda([withPending], { showClasses: false });
    expect(pending).toEqual([{ subjectId: "so", subjectName: "Sistemas Operativos", item: withPending.pending[0] }]);
  });
});
