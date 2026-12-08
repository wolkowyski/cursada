import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, test } from "vitest";
import type { Extraction } from "@/lib/schema";
import { ExtractError, extractWithClaude, type ParseFn, type ParseResult } from "./extract";

const valid: Extraction = { subjectName: "Bases de Datos", units: [], events: [], pending: [], passingRules: [] };
const input = {
  blocks: [{ type: "text" as const, text: "Cronograma" }],
  ctx: { subjectName: "Bases de Datos", term: { year: 2026, number: 1 as const }, today: "2026-03-10" },
};

function result(overrides: Partial<ParseResult>): ParseResult {
  return {
    parsed_output: valid,
    stop_reason: "end_turn",
    usage: { input_tokens: 1000, output_tokens: 200 },
    model: "claude-opus-5-5",
    ...overrides,
  };
}

function sequence(...steps: (ParseResult | Error)[]): { parse: ParseFn; calls: unknown[] } {
  const calls: unknown[] = [];
  const parse: ParseFn = async (params) => {
    calls.push(params);
    const step = steps[calls.length - 1];
    if (!step) throw new Error("unexpected call");
    if (step instanceof Error) throw step;
    return step;
  };
  return { parse, calls };
}

// The SDK's error classes, built without a real HTTP response; instanceof is what the code checks.
function sdkError<T extends object>(errorClass: { prototype: T }, status?: number): T {
  return Object.assign(Object.create(errorClass.prototype) as T, { status, message: "sdk error" });
}

describe("extractWithClaude", () => {
  test("asks for structured output with the extraction schema, nulls allowed only where declared", async () => {
    const { parse, calls } = sequence(result({}));
    await extractWithClaude(input, { parse, model: "claude-opus-5-5" });
    const format = (calls[0] as { output_config: { format: { schema: Record<string, unknown> } } }).output_config
      .format;
    const schema = format.schema as {
      required: string[];
      additionalProperties: boolean;
      properties: { events: { items: { required: string[]; properties: Record<string, unknown> } } };
    };
    expect(schema.required).toEqual(["subjectName", "units", "events", "pending", "passingRules"]);
    expect(schema.additionalProperties).toBe(false);
    const event = schema.properties.events.items;
    expect(event.required).toContain("date");
    expect(event.properties.date).toEqual({
      anyOf: [{ type: "string", description: expect.stringContaining("pattern") as unknown }, { type: "null" }],
    });
    expect(event.required).toContain("endDate");
    expect(event.properties.endDate).toEqual(event.properties.date);
    expect(event.properties.kind).toEqual({ enum: expect.arrayContaining(["parcial", "final"]) });
  });

  test("retries once when the first answer does not validate", async () => {
    const { parse, calls } = sequence(result({ parsed_output: null }), result({}));
    const out = await extractWithClaude(input, { parse, model: "claude-opus-5-5" });
    expect(out.extraction).toEqual(valid);
    expect(out.retries).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("gives up as unreadable after two invalid answers", async () => {
    const { parse } = sequence(result({ parsed_output: { nope: true } }), result({ parsed_output: null }));
    await expect(extractWithClaude(input, { parse, model: "claude-opus-5-5" })).rejects.toMatchObject({
      code: "unreadable",
    });
  });

  test("a refusal is reported as refused, without retrying", async () => {
    const { parse, calls } = sequence(result({ stop_reason: "refusal", parsed_output: null }));
    await expect(extractWithClaude(input, { parse, model: "claude-opus-5-5" })).rejects.toMatchObject({
      code: "refused",
    });
    expect(calls).toHaveLength(1);
  });

  test("an answer cut by max_tokens is unreadable", async () => {
    const { parse } = sequence(result({ stop_reason: "max_tokens", parsed_output: null }));
    await expect(extractWithClaude(input, { parse, model: "claude-opus-5-5" })).rejects.toBeInstanceOf(ExtractError);
  });

  test.each([
    [sdkError(Anthropic.RateLimitError, 429), "rate_limited"],
    [sdkError(Anthropic.APIConnectionTimeoutError), "timeout"],
    [sdkError(Anthropic.InternalServerError, 529), "upstream_unavailable"],
    [sdkError(Anthropic.AuthenticationError, 401), "upstream_unavailable"],
  ])("maps SDK errors to the contract (%#)", async (error, code) => {
    const { parse } = sequence(error);
    await expect(extractWithClaude(input, { parse, model: "claude-opus-5-5" })).rejects.toMatchObject({ code });
  });

  test("asks for the server-side fallback on Opus 5.5", async () => {
    const { parse, calls } = sequence(result({}));
    await extractWithClaude(input, { parse, model: "claude-opus-5-5" });
    expect(calls[0]).toMatchObject({ fallbacks: "default", betas: ["server-side-fallback-2026-07-01"] });
  });

  test("does not ask for a fallback on Haiku 5.5, which has none", async () => {
    const { parse, calls } = sequence(result({ model: "claude-haiku-5-5" }));
    await extractWithClaude(input, { parse, model: "claude-haiku-5-5" });
    expect(calls[0]).not.toHaveProperty("fallbacks");
  });

  test("sends the document before the instructions", async () => {
    const { parse, calls } = sequence(result({}));
    await extractWithClaude(input, { parse, model: "claude-opus-5-5" });
    const content = (calls[0] as { messages: { content: { type: string }[] }[] }).messages[0]?.content;
    expect(content?.map((b) => b.type)).toEqual(["text", "text"]);
    expect(JSON.stringify(content?.[0])).toContain("Cronograma");
  });
});
