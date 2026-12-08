import { describe, expect, test } from "vitest";
import type { Extraction } from "./schema";
import {
  chunkPages,
  DeviceError,
  deviceAvailability,
  extractOnDevice,
  guardDates,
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
    originalText: date ?? "",
    yearInferred: false,
    units: null,
    modality: null,
    page: null,
    ...overrides,
  };
}

/** A stand-in for Chrome's session: records prompts and answers from a script. */
function fakeSession(answers: (string | Error | DOMException)[], contextWindow = 20000) {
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

describe("extractOnDevice", () => {
  const answer = (e: Extraction) => JSON.stringify(e);

  test("sends the document with the Spanish instructions and a JSON schema, and validates the answer", async () => {
    const fake = fakeSession([answer(extraction({ events: [event("2026-05-11")] }))]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["Parcial 11/05"] }, ctx);
    expect(result.events[0]?.date).toBe("2026-05-11");
    expect(JSON.stringify(fake.prompts[0])).toContain("Parcial 11/05");
    expect(JSON.stringify(fake.prompts[0])).toContain("Materia: Física I");
    expect(fake.options[0]).toHaveProperty("responseConstraint.type", "object");
  });

  test("throws out dates the document does not contain", async () => {
    const fake = fakeSession([answer(extraction({ events: [event("2026-05-12")] }))]);
    const result = await extractOnDevice(fake.session, { kind: "text", pages: ["Parcial 11/05"] }, ctx);
    expect(result.events[0]?.date).toBeNull();
  });

  test("reads a long document in parts and reports progress", async () => {
    const fake = fakeSession([answer(extraction()), answer(extraction())], 1200);
    const parts: string[] = [];
    await extractOnDevice(fake.session, { kind: "text", pages: ["a".repeat(2000), "b".repeat(2000)] }, ctx, (p) =>
      parts.push(`${p.part}/${p.parts}`),
    );
    expect(parts).toEqual(["1/2", "2/2"]);
  });

  test("splits a part again when the model says it does not fit", async () => {
    const fake = fakeSession([quotaError(), answer(extraction()), answer(extraction())]);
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

  test("sends photos as images in one message", async () => {
    const fake = fakeSession([answer(extraction())]);
    const photo = new Blob(["x"], { type: "image/jpeg" });
    await extractOnDevice(fake.session, { kind: "images", images: [photo, photo] }, ctx);
    const message = (fake.prompts[0] as { content: { type: string }[] }[])[0];
    expect(message?.content.filter((c) => c.type === "image")).toHaveLength(2);
  });
});
