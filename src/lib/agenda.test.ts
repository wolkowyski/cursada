import { describe, expect, test } from "vitest";
import { buildAgenda, examPeriods, thisWeek } from "./agenda";
import type { StoredEvent, Subject } from "./schema";

function event(id: string, overrides: Partial<StoredEvent>): StoredEvent {
  return {
    id,
    kind: "parcial",
    title: "1er parcial",
    sequence: 1,
    date: null,
    endDate: null,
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
    const { focus } = thisWeek([basesDeDatos], () => today);
    expect(focus).toHaveLength(1);
    expect(focus[0]).toMatchObject({ subjectName: "Bases de Datos", daysLeft: 7, unitsUnknown: false });
    expect(focus[0]?.event.id).toBe("p1");
    expect(focus[0]?.units.map((u) => u.number)).toEqual([1, 2, 3]);
  });

  test("an evaluation without units says they are unknown", () => {
    const { focus } = thisWeek([sistemas], () => today);
    expect(focus[0]).toMatchObject({ unitsUnknown: true, units: [] });
    const emptyList = subject("x", "X", [event("p", { date: "2026-05-11", units: [] })]);
    expect(thisWeek([emptyList], () => today).focus[0]?.unitsUnknown).toBe(true);
    expect(focus[0]?.event.id).toBe("tp");
  });

  test("each subject is seen from its own day", () => {
    const { focus } = thisWeek([basesDeDatos, sistemas], (s) => (s.id === "bd" ? "2026-06-20" : today));
    expect(focus.map((f) => [f.event.id, f.daysLeft])).toEqual([
      ["tp", 4],
      ["p2", 5],
    ]);
  });

  test("holidays never become a study focus, but they show in the next seven days", () => {
    const { focus, next7Days } = thisWeek([sistemas], () => today);
    expect(focus.map((f) => f.event.kind)).not.toContain("feriado");
    expect(next7Days.map((i) => i.event.id)).toEqual(["fer", "tp"]);
  });

  test("the next seven days leave classes out", () => {
    const { next7Days } = thisWeek([basesDeDatos], () => today);
    expect(next7Days.map((i) => i.event.id)).toEqual([]);
  });

  test("nothing within 21 days means no focus", () => {
    const { focus } = thisWeek([basesDeDatos], () => "2026-05-12");
    expect(focus).toEqual([]);
  });
});

describe("a range", () => {
  const examWeek = subject("so", "Sistemas Operativos", [
    event("wk", { title: "Semana de parciales", sequence: null, date: "2026-09-08", endDate: "2026-09-12" }),
  ]);

  test("stays in the next seven days and the study focus until its last day, as under way", () => {
    const { next7Days, focus } = thisWeek([examWeek], () => "2026-09-10");
    expect(next7Days.map((i) => i.event.id)).toEqual(["wk"]);
    expect(focus[0]).toMatchObject({ daysLeft: 0, underway: true });
  });

  test("is not under way before it starts", () => {
    expect(thisWeek([examWeek], () => "2026-09-05").focus[0]).toMatchObject({ daysLeft: 3, underway: false });
  });

  test("leaves the next seven days once it is over", () => {
    expect(thisWeek([examWeek], () => "2026-09-13").next7Days).toEqual([]);
  });

  test("shows once in the agenda, in the week it starts", () => {
    const { weeks } = buildAgenda([examWeek], { showClasses: false });
    expect(weeks.map((w) => [w.weekStart, w.items.length])).toEqual([["2026-09-07", 1]]);
  });
});

describe("examPeriods", () => {
  const call = (id: string, overrides: Partial<StoredEvent> = {}) =>
    event(id, {
      kind: "otro",
      title: "Exámenes finales, 4.º llamado",
      sequence: null,
      date: "2026-09-08",
      endDate: "2026-09-12",
      ...overrides,
    });

  test("lists a call for finals in the next three weeks once, with every subject that names it", () => {
    const so = subject("so", "Sistemas Operativos", [call("a")]);
    const bd = subject("bd", "Bases de Datos", [call("b", { title: "Mesa de exámenes" })]);
    expect(examPeriods([so, bd], () => "2026-08-25")).toEqual([
      {
        start: "2026-09-08",
        end: "2026-09-12",
        underway: false,
        subjectNames: ["Bases de Datos", "Sistemas Operativos"],
      },
    ]);
  });

  test("is under way from its first day to its last", () => {
    const so = subject("so", "Sistemas Operativos", [call("a")]);
    expect(examPeriods([so], () => "2026-09-10")[0]).toMatchObject({ underway: true });
    expect(examPeriods([so], () => "2026-09-13")).toEqual([]);
  });

  test("ignores a call more than three weeks away", () => {
    const so = subject("so", "Sistemas Operativos", [call("a")]);
    expect(examPeriods([so], () => "2026-08-10")).toEqual([]);
  });

  test("reads the title, whatever kind the event has, and leaves a course's own final alone", () => {
    const so = subject("so", "Sistemas Operativos", [
      call("a", { kind: "final", date: "2026-10-20", endDate: null }),
      event("f", { kind: "final", title: "Examen final", sequence: null, date: "2026-10-22" }),
    ]);
    expect(examPeriods([so], () => "2026-10-10")).toEqual([
      { start: "2026-10-20", end: null, underway: false, subjectNames: ["Sistemas Operativos"] },
    ]);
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
