// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Extraction } from "@/lib/schema";

const extraction: Extraction = { subjectName: "Bases de Datos", units: [], events: [], pending: [], passingRules: [] };

vi.mock("@/server/extract", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/extract")>();
  return { ...original, extractWithClaude: vi.fn() };
});

const { extractWithClaude, ExtractError } = await import("@/server/extract");
const { POST } = await import("./route");
const mockedExtract = vi.mocked(extractWithClaude);

let ipCounter = 0;
function request(fields: Record<string, string | File | File[]>, ip = `10.0.0.${++ipCounter}`): Request {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) form.append(key, item);
  }
  return new Request("http://localhost/api/extract", {
    method: "POST",
    body: form,
    headers: { "x-forwarded-for": ip },
  });
}

const context = { subjectName: "Bases de Datos", termYear: "2026", termNumber: "1", today: "2026-03-10" };
const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], "planificacion.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.spyOn(console, "log").mockImplementation(() => {});
  mockedExtract.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/extract", () => {
  test("returns the extraction", async () => {
    mockedExtract.mockResolvedValue({
      extraction,
      usage: { inputTokens: 1, outputTokens: 1 },
      model: "claude-opus-5-5",
      retries: 0,
    });
    const response = await POST(request({ ...context, files: pdf() }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, extraction, mode: "live" });
  });

  test("sends a PDF as a base64 document block", async () => {
    mockedExtract.mockResolvedValue({
      extraction,
      usage: { inputTokens: 1, outputTokens: 1 },
      model: "m",
      retries: 0,
    });
    await POST(request({ ...context, files: pdf() }));
    expect(mockedExtract.mock.calls[0]?.[0].blocks[0]).toMatchObject({
      type: "document",
      source: { type: "base64", media_type: "application/pdf" },
    });
    expect(mockedExtract.mock.calls[0]?.[0].ctx).toEqual({
      subjectName: "Bases de Datos",
      term: { year: 2026, number: 1 },
      today: "2026-03-10",
    });
  });

  test("refuses an unsupported type", async () => {
    const html = new File(["<p>hola</p>"], "aviso.html", { type: "text/html" });
    const response = await POST(request({ ...context, files: html }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: "unsupported_type" });
    expect(mockedExtract).not.toHaveBeenCalled();
  });

  test("refuses more than 4 MB", async () => {
    const response = await POST(request({ ...context, files: pdf(4.1 * 1024 * 1024) }));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ ok: false, error: "too_large" });
  });

  test("refuses a request without a document", async () => {
    const response = await POST(request(context));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, error: "bad_request" });
  });

  test("without an API key it answers with a fixture", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const response = await POST(request({ ...context, files: pdf() }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, mode: "fixture" });
    expect(mockedExtract).not.toHaveBeenCalled();
  });

  test("a refusal becomes a 422 with its code", async () => {
    mockedExtract.mockRejectedValue(new ExtractError("refused"));
    const response = await POST(request({ ...context, text: "Cronograma de parciales" }));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ ok: false, error: "refused" });
  });

  test("the eleventh request from one address in ten minutes is rate limited", async () => {
    mockedExtract.mockResolvedValue({
      extraction,
      usage: { inputTokens: 1, outputTokens: 1 },
      model: "m",
      retries: 0,
    });
    for (let i = 0; i < 10; i++) await POST(request({ ...context, text: "x" }, "9.9.9.9"));
    const response = await POST(request({ ...context, text: "x" }, "9.9.9.9"));
    expect(response.status).toBe(429);
    const body = await response.json();
    expect(body.error).toBe("rate_limited");
    expect(body.retryAfterSeconds).toBeGreaterThan(0);
    expect(response.headers.get("Retry-After")).toBe(String(body.retryAfterSeconds));
  });

  test("logs one line per request without the document's content", async () => {
    mockedExtract.mockResolvedValue({
      extraction,
      usage: { inputTokens: 1200, outputTokens: 300 },
      model: "claude-opus-5-5",
      retries: 1,
    });
    await POST(request({ ...context, text: "Contenido secreto del documento" }));
    const line = vi.mocked(console.log).mock.calls[0]?.[0] as string;
    expect(JSON.parse(line)).toMatchObject({
      event: "extract",
      model: "claude-opus-5-5",
      inputTokens: 1200,
      outputTokens: 300,
      valid: true,
      retries: 1,
      error: null,
    });
    expect(line).not.toContain("secreto");
  });
});
