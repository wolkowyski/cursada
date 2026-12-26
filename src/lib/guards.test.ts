import { describe, expect, test } from "vitest";
import { guardDates, guardPending, guardUnits, numberFromTitle } from "./guards";
import type { Extraction } from "./schema";

function event(date: string | null, overrides: Partial<Extraction["events"][number]> = {}) {
  return {
    kind: "parcial" as const,
    title: "1er parcial",
    sequence: 1,
    date,
    endDate: null,
    originalText: date ?? "",
    yearInferred: false,
    units: null,
    modality: null,
    page: null,
    ...overrides,
  };
}

describe("guardDates", () => {
  const source = "1er parcial: 11/05/2026. Entrega del TP el 3 de junio.";

  test("keeps a date the text writes as DD/MM", () => {
    expect(guardDates([event("2026-05-11")], source, 2026)[0]?.date).toBe("2026-05-11");
  });

  test("keeps a date the text writes with the month's name", () => {
    expect(guardDates([event("2026-06-03")], source, 2026)[0]?.date).toBe("2026-06-03");
  });

  test("removes a date the text never wrote, keeping the event", () => {
    const guarded = guardDates([event("2026-05-12", { yearInferred: true })], source, 2026);
    expect(guarded[0]).toMatchObject({ title: "1er parcial", date: null, yearInferred: false });
  });

  describe("with a range written in the text", () => {
    const week = "08 al 12/09 – Exámenes Finales – 4to Llamado";

    test("keeps the first day, which the text never writes as DD/MM, and adds the last", () => {
      const guarded = guardDates([event("2026-09-08")], week, 2026);
      expect(guarded[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12" });
    });

    test("moves a day inside the range to its first day", () => {
      const guarded = guardDates([event("2026-09-10")], week, 2026);
      expect(guarded[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12" });
    });

    test("leaves alone a day inside the range that another line writes on its own", () => {
      const lines = `${week}\nJueves 10/09 Entrega del TP`;
      const guarded = guardDates([event("2026-09-10")], lines, 2026);
      expect(guarded[0]).toMatchObject({ date: "2026-09-10", endDate: null });
    });

    test("still removes a date outside every range that the text never wrote", () => {
      const guarded = guardDates([event("2026-09-15")], week, 2026);
      expect(guarded[0]).toMatchObject({ date: null, endDate: null });
    });
  });
});

test.each([
  ["2do Parcial", 2],
  ["1° Examen Parcial", 1],
  ["Segundo recuperatorio", 2],
  ["TP N° 3", 3],
  ["Parcial 1", 1],
  ["Recuperatorio de los parciales", null],
  ["Entrega final 2026", null],
])("numberFromTitle reads %s as %s", (title, number) => {
  expect(numberFromTitle(title)).toBe(number);
});

test("guardPending drops what already has a date, and keeps a count and an undated second chance", () => {
  const events = [
    event("2026-05-11"),
    event("2026-06-03", { kind: "entrega_tp", title: "Entrega del TP", sequence: null }),
    event("2026-07-13", { kind: "recuperatorio", title: "1er recuperatorio" }),
    event(null, { title: "2do parcial", sequence: 2 }),
  ];
  const item = (
    kind: "parcial" | "entrega_tp" | "recuperatorio",
    description: string,
    count: number | null = null,
  ) => ({
    kind,
    description,
    count,
  });
  const kept = [
    item("parcial", "3 instancias de evaluación", 3),
    item("parcial", "Parcial 2"),
    item("recuperatorio", "Segunda instancia de recuperatorio", 1),
  ];
  expect(
    guardPending(
      [item("parcial", "1er Parcial (unidades 1 y 2)"), item("parcial", "Entrega del TP", 1), ...kept],
      events,
    ),
  ).toEqual(kept);
});

test("guardPending drops a count once that many have a date", () => {
  const three = [{ kind: "parcial" as const, description: "Tres parciales", count: 3 }];
  const dated = [1, 2, 3].map((n) => event(`2026-0${n + 3}-11`, { sequence: n, title: `Parcial ${n}` }));
  expect(guardPending(three, dated.slice(1))).toEqual(three);
  expect(guardPending(three, dated)).toEqual([]);
});

describe("guardUnits", () => {
  const unit = (number: number) => ({ number, title: `U${number}`, topics: [], hours: null });

  test("keeps units the text names, in Arabic or Roman numerals", () => {
    const source = "Unidad 1: Números complejos\nUnidad   IV . Interpolación\nUNIDAD N° 6";
    expect(guardUnits([unit(1), unit(4), unit(6)], source).map((u) => u.number)).toEqual([1, 4, 6]);
  });

  test("keeps units named with a word between ('Unidad Temática I'), as the SO plan writes them", () => {
    const source =
      "Unidad Temática I - Introducción\nUnidad Temática VIII – Sistemas de tiempo real\nUnidad didáctica 3";
    expect(guardUnits([unit(1), unit(8), unit(3)], source).map((u) => u.number)).toEqual([1, 8, 3]);
  });

  test("renumbers a list the model numbered wrong when the text writes one heading per unit, in order", () => {
    // Nano returned the SO list as units 10 to 17, all titled "Planificación Anual".
    const source =
      "6. Programa Analítico, Unidades Temáticas:\nUnidad Temática I - Introducción\nConcepto de Sistema Operativo.\nUnidad Temática II – Administración de memoria\nFundamentos. Intercambio.";
    const wrong = [
      { ...unit(10), title: "Planificación Anual", topics: ["Concepto de Sistema Operativo"] },
      { ...unit(11), title: "Planificación Anual", topics: ["Fundamentos", "Intercambio"] },
    ];
    expect(guardUnits(wrong, source)).toEqual([
      { ...unit(1), title: "Introducción", topics: ["Concepto de Sistema Operativo"] },
      { ...unit(2), title: "Administración de memoria", topics: ["Fundamentos", "Intercambio"] },
    ]);
  });

  test("places a wrongly numbered unit by where its topics are written, even out of order", () => {
    // In the SO schedule the units appear as I, III, II; Nano returned them as 20, 21, 22.
    const source =
      "Martes 11/08 Unidad I: Introducción\nLlamadas al sistema\nViernes 14/08 Unidad III: Procesos\nHilos\nMartes 18/08 Unidad II: Memoria\nPaginación";
    const wrong = [
      { ...unit(20), title: "Planificación Anual", topics: ["Paginación"] },
      { ...unit(21), title: "Planificación Anual", topics: ["Llamadas al sistema"] },
      { ...unit(22), title: "Planificación Anual", topics: ["Hilos"] },
    ];
    expect(guardUnits(wrong, source).map((u) => [u.number, u.title, u.topics])).toEqual([
      [2, "Memoria", ["Paginación"]],
      [1, "Introducción", ["Llamadas al sistema"]],
      [3, "Procesos", ["Hilos"]],
    ]);
  });

  test("drops a wrongly numbered unit whose topics are under no heading", () => {
    const source = "Unidad I - Introducción\nUnidad II - Memoria\nUnidad III - Procesos";
    expect(guardUnits([unit(10), { ...unit(11), topics: ["Redes neuronales"] }], source)).toEqual([]);
  });

  test("drops a unit the text never names, and topics it never writes", () => {
    const source = "Unidad 1: Cinemática. Movimiento rectilíneo uniforme.";
    const guarded = guardUnits(
      [{ ...unit(1), topics: ["Movimiento  rectilíneo uniforme", "Leyes de Newton"] }, unit(2)],
      source,
    );
    expect(guarded).toEqual([{ ...unit(1), topics: ["Movimiento  rectilíneo uniforme"] }]);
  });
});
