import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { ZodType } from "zod";
import type { ExtractErrorCode } from "@/lib/extractContract";
import { ExtractionSchema, type Extraction } from "@/lib/schema";
import { buildSystemPrompt, buildUserText, type ExtractContext } from "@/lib/prompt";

export class ExtractError extends Error {
  constructor(readonly code: ExtractErrorCode) {
    super(code);
    this.name = "ExtractError";
  }
}

export type ExtractInput = { blocks: Anthropic.ContentBlockParam[]; ctx: ExtractContext };

/** The slice of a parsed response this module reads; lets tests stand in for the SDK. */
export type ParseResult = {
  parsed_output: unknown;
  stop_reason: string | null;
  usage: { input_tokens: number; output_tokens: number };
  model: string;
};

export const DEFAULT_MODEL = "claude-opus-5-5";

// Models that accept the server-side refusal fallback: on a policy decline the API re-runs the
// request on a fallback model within the same call. Haiku has no server-side fallback.
const SERVER_FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2"]);

function buildParams(input: ExtractInput, model: string) {
  return {
    model,
    max_tokens: 16000,
    thinking: { type: "adaptive" as const },
    system: buildSystemPrompt(),
    messages: [
      {
        role: "user" as const,
        // The document goes first and the instructions after it.
        content: [...input.blocks, { type: "text" as const, text: buildUserText(input.ctx) }],
      },
    ],
    // The schema is zod/mini (see schema.ts); the helper is typed for full zod but only calls
    // toJSONSchema and parse, which mini schemas share. extract.test.ts checks the schema it sends.
    output_config: { format: zodOutputFormat(ExtractionSchema as unknown as ZodType<Extraction>) },
    ...(SERVER_FALLBACK_MODELS.has(model)
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  };
}

export type ParseFn = (params: ReturnType<typeof buildParams>) => Promise<ParseResult>;

let client: Anthropic | null = null;
const sdkParse: ParseFn = (params) => {
  client ??= new Anthropic();
  return client.beta.messages.parse(params);
};

function toExtractError(error: unknown): ExtractError {
  if (error instanceof ExtractError) return error;
  if (error instanceof Anthropic.RateLimitError) return new ExtractError("rate_limited");
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new ExtractError("timeout");
  if (error instanceof Anthropic.APIError) return new ExtractError("upstream_unavailable");
  return new ExtractError("upstream_unavailable");
}

const ATTEMPTS = 2;

export async function extractWithClaude(
  input: ExtractInput,
  deps: { parse?: ParseFn; model?: string } = {},
): Promise<{
  extraction: Extraction;
  usage: { inputTokens: number; outputTokens: number };
  model: string;
  retries: number;
}> {
  const parse = deps.parse ?? sdkParse;
  const model = deps.model ?? DEFAULT_MODEL;
  const params = buildParams(input, model);
  const usage = { inputTokens: 0, outputTokens: 0 };

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    let response: ParseResult;
    try {
      response = await parse(params);
    } catch (error) {
      throw toExtractError(error);
    }
    usage.inputTokens += response.usage.input_tokens;
    usage.outputTokens += response.usage.output_tokens;

    if (response.stop_reason === "refusal") throw new ExtractError("refused");
    if (response.stop_reason === "max_tokens") throw new ExtractError("unreadable");

    // Structured outputs already constrain the shape; validating again catches anything the
    // API-side schema could not express (the ISO date pattern) and keeps one source of truth.
    const checked = ExtractionSchema.safeParse(response.parsed_output);
    if (checked.success) return { extraction: checked.data, usage, model: response.model, retries: attempt };
  }
  throw new ExtractError("unreadable");
}
