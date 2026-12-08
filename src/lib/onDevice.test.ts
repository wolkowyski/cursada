import { describe, expect, test } from "vitest";
import type { Extraction } from "./schema";
import {
  chunkPages,
  dateBlocks,
  DeviceError,
  deviceAvailability,
  extractOnDevice,
  guardDates,
  guardUnits,
  mergeExtractions,
  type LanguageModelApi,
  type LanguageModelSession,
} from "./onDevice";

const ctx = { subjectName: "Física I", term: { year: 2026, number: 1 as const }, today: "2026-03-10" };

function extraction(overrides: Partial<Extraction> = {}): Extraction {
  return { subjectName: null, units: [], events: [], pending: [], passingRules: [], ...overrides };
}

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

const HANG = Symbol("hang");

/** A stand-in for Chrome's session: records prompts and answers from a script. */
function fakeSession(answers: (string | Error | DOMException | typeof HANG)[], contextWindow = 20000) {
  const prompts: unknown[] = [];
  const options: unknown[] = [];
  let destroyed = 0;
  const session: LanguageModelSession = {
    contextWindow,
    async prompt(input, opts) {
      prompts.push(input);
      options.push(opts);
      const next = answers.shift();
      if (next === undefined) throw new Error("no scripted answer");
      // Like the real model stuck in a loop: only the abort signal ends it.
      if (next === HANG)
        return new Promise<string>((_, reject) =>
          opts?.signal?.addEventListener("abort", () => reject(new DOMException("timed out", "TimeoutError"))),
        );
      if (typeof next !== "string") throw next;
      return next;
    },
    async clone() {
      return session;
    },
    destroy() {
      destroyed++;
    },
  };
  return { session, prompts, options, destroyed: () => destroyed };
}

const quotaError = () => new DOMException("too long", "QuotaExceededError");

describe("deviceAvailability", () => {
  test("is unavailable when the browser has no LanguageModel", async () => {
    expect(await deviceAvailability(null)).toBe("unavailable");
  });

  test("asks for Spanish text and images", async () => {
    let asked: unknown;
    const api: LanguageModelApi = {
      availability: async (options) => ((asked = options), "downloadable"),
      create: async () => fakeSession([]).session,
    };
    expect(await deviceAvailability(api)).toBe("downloadable");
    expect(JSON.stringify(asked)).toContain('"es"');
  });

  test("treats a throwing check as unavailable", async () => {
    const api: LanguageModelApi = {
      availability: async () => {
        throw new Error("boom");
      },
      create: async () => fakeSession([]).session,
    };
    expect(await deviceAvailability(api)).toBe("unavailable");
  });
});

describe("chunkPages", () => {
  test("keeps pages together while they fit", () => {
    expect(chunkPages(["aaa", "bbb", "ccc"], 8)).toEqual(["aaa\n\nbbb", "ccc"]);
  });

  test("cuts a single page longer than the budget", () => {
    expect(chunkPages(["abcdefghij"], 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  test("drops empty pages", () => {
    expect(chunkPages(["", "  ", "x"], 10)).toEqual(["x"]);
  });
});

describe("guardDates", () => {
  const source = "1er parcial: 11/05/2026. Entrega del TP el 3 de junio.";

  test("keeps a date the text writes as DD/MM", () => {
    expect(guardDates(extraction({ events: [event("2026-05-11")] }), source).events[0]?.date).toBe("2026-05-11");
  });

  test("keeps a date the text writes with the month's name", () => {
    expect(guardDates(extraction({ events: [event("2026-06-03")] }), source).events[0]?.date).toBe("2026-06-03");
  });

  test("removes a date the text never wrote, keeping the event", () => {
    const guarded = guardDates(extraction({ events: [event("2026-05-12", { yearInferred: true })] }), source);
    expect(guarded.events[0]).toMatchObject({ title: "1er parcial", date: null, yearInferred: false });
  });

  describe("with a range written in the text", () => {
    const week = "08 al 12/09 – Exámenes Finales – 4to Llamado";

    test("keeps the first day, which the text never writes as DD/MM, and adds the last", () => {
      const guarded = guardDates(extraction({ events: [event("2026-09-08")] }), week, 2026);
      expect(guarded.events[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12" });
    });

    test("moves a day inside the range to its first day", () => {
      const guarded = guardDates(extraction({ events: [event("2026-09-10")] }), week, 2026);
      expect(guarded.events[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12" });
    });

    test("leaves alone a day inside the range that another line writes on its own", () => {
      const lines = `${week}\nJueves 10/09 Entrega del TP`;
      const guarded = guardDates(extraction({ events: [event("2026-09-10")] }), lines, 2026);
      expect(guarded.events[0]).toMatchObject({ date: "2026-09-10", endDate: null });
    });

    test("still removes a date outside every range that the text never wrote", () => {
      const guarded = guardDates(extraction({ events: [event("2026-09-15")] }), week, 2026);
      expect(guarded.events[0]).toMatchObject({ date: null, endDate: null });
    });
  });
});

describe("mergeExtractions", () => {
  test("joins parts without repeating units, events or rules", () => {
    const unit = { number: 1, title: "Intro", topics: ["a"], hours: null };
    const merged = mergeExtractions([
      extraction({ subjectName: "Física I", units: [unit], events: [event("2026-05-11")], passingRules: ["75 %"] }),
      extraction({
        units: [
          { ...unit, topics: ["a", "b"] },
          { ...unit, number: 2 },
        ],
        events: [event("2026-05-11"), event("2026-06-25", { title: "2do parcial", sequence: 2 })],
        passingRules: ["75 %", "Nota 6"],
      }),
    ]);
    expect(merged.subjectName).toBe("Física I");
    expect(merged.units.map((u) => u.number)).toEqual([1, 2]);
    expect(merged.units[0]?.topics).toEqual(["a", "b"]);
    expect(merged.events.map((e) => e.date)).toEqual(["2026-05-11", "2026-06-25"]);
    expect(merged.passingRules).toEqual(["75 %", "Nota 6"]);
  });
});

describe("dateBlocks", () => {
  test("keeps each line with a date and the lines under it, until the next date", () => {
    const pages = [
      "Cronograma\nTodos 11/05/2026 / 1°P-\n8\n1° Examen Parcial-Unid I, II y\nIII RA1\nTodos 14/05/2026 / 13-8 Unidad IV",
    ];
    expect(dateBlocks(pages)).toEqual([
      "Todos 11/05/2026 / 1°P- 8 1° Examen Parcial-Unid I, II y III RA1",
      "Todos 14/05/2026 / 13-8 Unidad IV",
    ]);
  });

  test("joins a date range split over two lines", () => {
    expect(dateBlocks(["Viernes 23/10 -\nSábado 24/10\nClase 19\n1er Parcial Globalizador"])).toEqual([
      "Viernes 23/10 - Sábado 24/10 Clase 19 1er Parcial Globalizador",
    ]);
  });

  test("finds dates written with the month's name and skips numbers that are not dates", () => {
    expect(dateBlocks(["Aula 2.1\nRA 1-2 y 3\nEntrega del TP el 3 de junio"])).toEqual([
      "Entrega del TP el 3 de junio",
    ]);
  });

  test("stops a block after a few lines", () => {
    const block = dateBlocks([["Martes 06/10", ...Array.from({ length: 20 }, (_, i) => `línea ${i}`)].join("\n")]);
    expect(block).toHaveLength(1);
    expect(block[0]).not.toContain("línea 10");
  });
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

describe("extractOnDevice", () => {
  const events = (list: object[]) => JSON.stringify({ events: list });
  const details = (overrides: object = {}) =>
    JSON.stringify({ units: [], pending: [], passingRules: [], ...overrides });
  const deviceEvent = (overrides: object = {}) => ({
    kind: "parcial",
    title: "1er parcial",
    sequence: 1,
    date: "2026-05-11",
    originalText: "1er parcial: 11/05/2026",
    units: [1, 2],
    ...overrides,
  });

  test("reads the dated lines for events and the whole text for units, pending items and rules", async () => {
    const fake = fakeSession([
      events([deviceEvent()]),
      details({
        units: [{ number: 1, title: "Intro", topics: [] }],
        pending: [{ kind: "entrega_tp", description: "Portafolio", count: 3 }],
        passingRules: ["75 % de asistencia"],
      }),
    ]);
    const pages = ["Unidad 1: Intro\nCondiciones: 75 % de asistencia", "1er parcial: 11/05/2026 (unidades 1 y 2)"];
    const result = await extractOnDevice(fake.session, { kind: "text", pages }, ctx);

    expect(result.events).toEqual([
      {
        kind: "parcial",
        title: "1er parcial",
        sequence: 1,
        date: "2026-05-11",
        endDate: null,
        originalText: "1er parcial: 11/05/2026",
        yearInferred: false,
        units: [1, 2],
        modality: null,
        page: null,
      },
    ]);
    expect(result.units).toEqual([{ number: 1, title: "Intro", topics: [], hours: null }]);
    expect(result.pending).toEqual([{ kind: "entrega_tp", description: "Portafolio", count: 3 }]);
    expect(result.passingRules).toEqual(["75 % de asistencia"]);
    // The events pass only sees the dated line; both say which subject and term it is.
    expect(String(fake.prompts[0])).toContain("1er parcial: 11/05/2026 (unidades 1 y 2)");
    expect(String(fake.prompts[0])).not.toContain("Unidad 1: Intro");
    expect(String(fake.prompts[0])).toContain("1.º cuatrimestre de 2026");
    expect(String(fake.prompts[1])).toContain("Unidad 1: Intro");
    expect(fake.options[0]).toHaveProperty("responseConstraint.properties.events");
    expect(fake.options[1]).toHaveProperty("responseConstraint.properties.units");
  });

  test("reads an exam week written as a range with its first and last day", async () => {
    const fake = fakeSession([
      events([
        deviceEvent({
          kind: "final",
          title: "Exámenes finales",
          sequence: 4,
          date: "2026-09-12",
          originalText: "12/09",
          units: null,
        }),
      ]),
      details(),
    ]);
    const pages = ["Semana 4\n08 al 12/09 – Exámenes Finales – 4to Llamado"];
    const result = await extractOnDevice(
      fake.session,
      { kind: "text", pages },
      { ...ctx, term: { year: 2026, number: 2 } },
    );
    expect(result.events[0]).toMatchObject({ date: "2026-09-08", endDate: "2026-09-12", yearInferred: true });
  });

  test("marks a date whose year the text does not write as an assumed year", async () => {
    const fake = fakeSession([
      events([deviceEvent({ date: "2026-06-03", originalText: "Entrega: 3 de junio", kind: "entrega_tp" })]),
      details(),
    ]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["Entrega: 3 de junio"] }, ctx);
    expect(result.events[0]?.yearInferred).toBe(true);
  });

  test("throws out dates and units the document does not contain", async () => {
    const fake = fakeSession([
      events([deviceEvent({ date: "2026-05-12" })]),
      details({ units: [{ number: 7, title: "Inventada", topics: [] }] }),
    ]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["1er parcial: 11/05/2026"] }, ctx);
    expect(result.events[0]?.date).toBeNull();
    expect(result.units).toEqual([]);
  });

  test("puts an unwritten year far from the term back in the term's year", async () => {
    const fake = fakeSession([
      events([
        deviceEvent({ date: "2020-10-23", originalText: "Viernes 23/10" }),
        deviceEvent({ date: "2027-02-26", originalText: "26/02/27", kind: "recuperatorio" }),
      ]),
      details(),
    ]);
    const pages = ["Viernes 23/10 1er Parcial Globalizador", "Viernes 26/02/27 2do Recuperatorio"];
    const result = await extractOnDevice(fake.session, { kind: "text", pages }, ctx);
    expect(result.events.map((e) => [e.date, e.yearInferred])).toEqual([
      ["2026-10-23", true],
      ["2027-02-26", false],
    ]);
  });

  test("leaves out ordinary classes", async () => {
    const fake = fakeSession([
      events([deviceEvent(), deviceEvent({ kind: "otro", title: "Clase", sequence: null, date: "2026-05-14" })]),
      details(),
    ]);
    const pages = ["1er parcial: 11/05/2026", "14/05/2026 Parcial de práctica en clase"];
    const result = await extractOnDevice(fake.session, { kind: "text", pages }, ctx);
    expect(result.events.map((e) => e.title)).toEqual(["1er parcial"]);
  });

  test("only sends the dated lines that mention an evaluation, a delivery or a day off", async () => {
    const fake = fakeSession([events([]), details()]);
    const pages = [
      [
        "Todos 07/05/2026 / 12-7 Unidad III - Modelo Relacional",
        "Todos 11/05/2026 / 1°P-",
        "1° Examen Parcial",
        "Lunes 25/05 Feriado",
        "13/03/2026 Reunión de cátedra",
        "06/07/2026 Entrega de T.F.",
      ].join("\n"),
    ];
    await extractOnDevice(fake.session, { kind: "text", pages }, ctx);
    const sent = String(fake.prompts[0]);
    expect(sent).toContain("1° Examen Parcial");
    expect(sent).toContain("Feriado");
    expect(sent).toContain("Entrega de T.F.");
    expect(sent).not.toContain("07/05/2026");
    expect(sent).not.toContain("Reunión de cátedra");
  });

  test("reads kinds written loosely and drops dates that are not real dates", async () => {
    const fake = fakeSession([
      events([
        deviceEvent({ kind: " Parcial " }),
        deviceEvent({ kind: "Entrega del TP", title: "Entrega", sequence: null, date: "6 de julio" }),
        deviceEvent({ kind: "charla", title: "Charla", sequence: null, date: "2026-02-30" }),
      ]),
      details({ pending: [{ kind: "examen final", description: "Final", count: null }] }),
    ]);
    const pages = ["1er parcial: 11/05/2026. Entrega el 6 de julio. Charla 30/02. Examen final."];
    const result = await extractOnDevice(fake.session, { kind: "text", pages }, ctx);
    expect(result.events.map((e) => [e.kind, e.date])).toEqual([
      ["parcial", "2026-05-11"],
      ["entrega_tp", null],
      ["otro", null],
    ]);
    expect(result.pending[0]?.kind).toBe("final");
  });

  test("when the title says what it is, the title wins over the kind the model picked", async () => {
    const fake = fakeSession([
      events([
        deviceEvent({ kind: "final", title: "1er Parcial Globalizador", date: null }),
        deviceEvent({ kind: "entrega_tp", title: "Actividad de Laboratorio integrador", date: null }),
        deviceEvent({ kind: "laboratorio", title: "Coloquios TPI", date: null }),
        deviceEvent({ kind: "parcial", title: "1er Recuperatorio de los parciales", date: null }),
        deviceEvent({ kind: "parcial", title: "Laboratorio: entrega parcial", date: null }),
        deviceEvent({ kind: "final", title: "Exámenes Finales – 4to Llamado", date: null }),
        deviceEvent({ kind: "final", title: "Examen final", date: null }),
      ]),
      details(),
    ]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["Viernes 23/10 parcial"] }, ctx);
    expect(result.events.map((e) => e.kind)).toEqual([
      "parcial",
      "laboratorio",
      "entrega_tp",
      "recuperatorio",
      "laboratorio",
      // A call for finals is a period of the faculty, not an evaluation of this course.
      "otro",
      "final",
    ]);
  });

  test("a final whose line is a call for finals is 'otro', even when the model shortened the title", async () => {
    const fake = fakeSession([
      events([
        deviceEvent({ kind: "final", title: "Exámenes", sequence: null, date: "2026-10-20", originalText: "20/10" }),
        deviceEvent({ kind: "final", title: "Final", sequence: null, date: "2026-11-10", originalText: "10/11" }),
      ]),
      details(),
    ]);
    const pages = ["Martes 20/10 – Exámenes 5to Llamado\nCuenca Pletsch\nMartes 10/11 Examen final de la materia"];
    const result = await extractOnDevice(fake.session, { kind: "text", pages }, ctx);
    expect(result.events.map((e) => [e.date, e.kind])).toEqual([
      ["2026-10-20", "otro"],
      ["2026-11-10", "final"],
    ]);
  });

  test("sends text with runs of spaces collapsed, which the model reads much faster", async () => {
    const fake = fakeSession([events([]), details()]);
    await extractOnDevice(fake.session, { kind: "text", pages: ["Martes   06/10   Entrega   del   TPI"] }, ctx);
    expect(String(fake.prompts[0])).toContain("Martes 06/10 Entrega del TPI");
    expect(String(fake.prompts[1])).toContain("Martes 06/10 Entrega del TPI");
  });

  test("keeps what the other parts found when one part keeps failing", async () => {
    const fake = fakeSession([HANG, HANG, details({ units: [{ number: 1, title: "Intro", topics: [] }] })]);
    const result = await extractOnDevice(
      fake.session,
      { kind: "text", pages: ["Unidad 1: Intro. 1er parcial: 11/05/2026"] },
      ctx,
      undefined,
      { timeoutMs: 20 },
    );
    expect(result.units).toHaveLength(1);
    expect(result.events).toEqual([]);
  });

  test("accepts an answer wrapped in a markdown code block", async () => {
    const fake = fakeSession(["```json\n" + events([deviceEvent()]) + "\n```", details()]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["1er parcial: 11/05/2026"] }, ctx);
    expect(result.events).toHaveLength(1);
  });

  test("gives up on an answer that never ends and tries again", async () => {
    const fake = fakeSession([HANG, events([deviceEvent()]), details()]);
    const result = await extractOnDevice(
      fake.session,
      { kind: "text", pages: ["1er parcial: 11/05/2026"] },
      ctx,
      undefined,
      { timeoutMs: 20 },
    );
    expect(result.events).toHaveLength(1);
    expect(fake.prompts).toHaveLength(3);
  });

  test("skips the events pass when the document has no dates", async () => {
    const fake = fakeSession([details({ units: [{ number: 1, title: "Intro", topics: [] }] })]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["Unidad 1: Intro"] }, ctx);
    expect(result.units).toHaveLength(1);
    expect(fake.prompts).toHaveLength(1);
  });

  test("reads a long document in parts and reports progress", async () => {
    const fake = fakeSession([details(), details()], 1200);
    const parts: string[] = [];
    await extractOnDevice(fake.session, { kind: "text", pages: ["a".repeat(2000), "b".repeat(2000)] }, ctx, (p) =>
      parts.push(`${p.part}/${p.parts}`),
    );
    expect(parts).toEqual(["1/2", "2/2"]);
  });

  test("splits a part again when the model says it does not fit", async () => {
    const fake = fakeSession([quotaError(), details(), details()]);
    await extractOnDevice(fake.session, { kind: "text", pages: ["x".repeat(3000)] }, ctx);
    expect(fake.prompts).toHaveLength(3);
  });

  test("retries once when the answer is not valid, then gives up", async () => {
    const fake = fakeSession(["{nope", '{"units": "x"}']);
    await expect(extractOnDevice(fake.session, { kind: "text", pages: ["algo"] }, ctx)).rejects.toEqual(
      new DeviceError("unreadable"),
    );
    expect(fake.prompts).toHaveLength(2);
  });

  test("says when a PDF has no text to read", async () => {
    const fake = fakeSession([]);
    await expect(extractOnDevice(fake.session, { kind: "text", pages: ["", " "] }, ctx)).rejects.toEqual(
      new DeviceError("no_text"),
    );
  });

  test("sends photos as images in one message and asks for everything at once", async () => {
    const fake = fakeSession([JSON.stringify({ events: [deviceEvent()], units: [], pending: [], passingRules: [] })]);
    const photo = new Blob(["x"], { type: "image/jpeg" });
    const result = await extractOnDevice(fake.session, { kind: "images", images: [photo, photo] }, ctx);
    const message = (fake.prompts[0] as { content: { type: string }[] }[])[0];
    expect(message?.content.filter((c) => c.type === "image")).toHaveLength(2);
    expect(result.events).toHaveLength(1);
  });
});
