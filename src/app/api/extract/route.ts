import type Anthropic from "@anthropic-ai/sdk";
import {
  isImageType,
  MAX_IMAGES,
  MAX_TOTAL_BYTES,
  PDF_TYPE,
  type ExtractErrorCode,
  type ExtractResponse,
} from "@/lib/extractContract";
import type { Term } from "@/lib/schema";
import { fixtureFor } from "@/server/fixtures";
import type { ExtractContext } from "@/lib/prompt";
import { rateLimit } from "@/server/rateLimit";

// A long scanned PDF can take a while to read; Vercel's Hobby plan allows up to 300 s.
export const maxDuration = 120;

const STATUS: Record<ExtractErrorCode, number> = {
  bad_request: 400,
  unsupported_type: 400,
  too_large: 413,
  rate_limited: 429,
  refused: 422,
  unreadable: 422,
  upstream_unavailable: 503,
  timeout: 504,
};

function reply(body: ExtractResponse, headers?: HeadersInit): Response {
  const status = body.ok ? 200 : STATUS[body.error];
  return Response.json(body, { status, headers });
}

function fail(error: ExtractErrorCode): Response {
  return reply({ ok: false, error });
}

function readContext(form: FormData): ExtractContext | null {
  const subjectName = String(form.get("subjectName") ?? "").trim();
  const year = Number(form.get("termYear"));
  const numberField = String(form.get("termNumber") ?? "");
  const today = String(form.get("today") ?? "");
  const number: Term["number"] | null =
    numberField === "1" ? 1 : numberField === "2" ? 2 : numberField === "anual" ? "anual" : null;
  if (!subjectName || !Number.isInteger(year) || year < 2000 || year > 2100 || number === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return null;
  return { subjectName, term: { year, number }, today };
}

async function toBlocks(files: File[], text: string): Promise<Anthropic.ContentBlockParam[] | ExtractErrorCode> {
  if (files.length === 0) {
    if (Buffer.byteLength(text) > MAX_TOTAL_BYTES) return "too_large";
    return text ? [{ type: "text", text: `Documento pegado:\n\n${text}` }] : "bad_request";
  }

  const pdfs = files.filter((f) => f.type === PDF_TYPE);
  const images = files.filter((f) => isImageType(f.type));
  if (pdfs.length + images.length !== files.length) return "unsupported_type";
  if ((pdfs.length > 0 && images.length > 0) || pdfs.length > 1 || images.length > MAX_IMAGES) return "bad_request";
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL_BYTES) return "too_large";

  return Promise.all(
    files.map(async (file): Promise<Anthropic.ContentBlockParam> => {
      const data = Buffer.from(await file.arrayBuffer()).toString("base64");
      if (file.type === PDF_TYPE) return { type: "document", source: { type: "base64", media_type: PDF_TYPE, data } };
      return { type: "image", source: { type: "base64", media_type: file.type as "image/jpeg", data } };
    }),
  );
}

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function POST(request: Request): Promise<Response> {
  const limited = rateLimit(clientIp(request), Date.now());
  if (!limited.ok) {
    return reply(
      { ok: false, error: "rate_limited", retryAfterSeconds: limited.retryAfterSeconds },
      { "Retry-After": String(limited.retryAfterSeconds) },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("bad_request");
  }

  const ctx = readContext(form);
  if (!ctx) return fail("bad_request");
  const files = form.getAll("files").filter((v): v is File => v instanceof File);
  const text = String(form.get("text") ?? "").trim();
  const blocks = await toBlocks(files, text);
  if (typeof blocks === "string") return fail(blocks);

  if (!process.env.ANTHROPIC_API_KEY) {
    return reply({ ok: true, extraction: fixtureFor(files[0]?.name ?? ctx.subjectName), mode: "fixture" });
  }

  // Loaded only here: without a key, as in the public deployment, the SDK would only slow down the first reply.
  const { DEFAULT_MODEL, ExtractError, extractWithClaude } = await import("@/server/extract");
  const started = Date.now();
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  // One line per extraction for the Vercel logs: timing, model and tokens, never the document.
  const log = (fields: { inputTokens: number; outputTokens: number; retries: number; error: string | null }) =>
    console.log(
      JSON.stringify({ event: "extract", model, ms: Date.now() - started, valid: fields.error === null, ...fields }),
    );

  try {
    const result = await extractWithClaude({ blocks, ctx }, { model });
    log({
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      retries: result.retries,
      error: null,
    });
    return reply({ ok: true, extraction: result.extraction, mode: "live" });
  } catch (error) {
    const code: ExtractErrorCode = error instanceof ExtractError ? error.code : "upstream_unavailable";
    log({ inputTokens: 0, outputTokens: 0, retries: 0, error: code });
    return fail(code);
  }
}
