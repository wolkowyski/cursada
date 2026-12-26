import { describe, expect, test } from "vitest";
import { deviceAvailability, type LanguageModelApi, type LanguageModelSession } from "./deviceModel";

const session: LanguageModelSession = { prompt: async () => "", destroy: () => {} };

describe("deviceAvailability", () => {
  test("is unavailable when the browser has no LanguageModel", async () => {
    expect(await deviceAvailability(null)).toBe("unavailable");
  });

  test("asks for Spanish text and images", async () => {
    let asked: unknown;
    const api: LanguageModelApi = {
      availability: async (options) => ((asked = options), "downloadable"),
      create: async () => session,
    };
    expect(await deviceAvailability(api)).toBe("downloadable");
    expect(JSON.stringify(asked)).toContain('"es"');
  });

  test("treats a throwing check as unavailable", async () => {
    const api: LanguageModelApi = {
      availability: async () => {
        throw new Error("boom");
      },
      create: async () => session,
    };
    expect(await deviceAvailability(api)).toBe("unavailable");
  });
});
