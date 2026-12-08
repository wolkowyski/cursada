import { describe, expect, test, vi } from "vitest";
import { DEVICE_MAX_BYTES } from "./extractContract";
import { prepareUpload } from "./prepareUpload";

const ctx = { subjectName: "Bases de Datos", term: { year: 2026, number: 1 as const }, today: "2026-03-10" };
const MB = 1024 * 1024;

function file(name: string, type: string, bytes: number): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("prepareUpload", () => {
  test("a 12 MB phone photo is shrunk before it is sent", async () => {
    const shrink = vi.fn(async () => new Blob([new Uint8Array(900 * 1024)], { type: "image/jpeg" }));
    const result = await prepareUpload([file("foro.jpg", "image/jpeg", 12 * MB)], "", ctx, shrink);
    expect(shrink).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sent = result.form.getAll("files");
    expect(sent).toHaveLength(1);
    expect((sent[0] as File).size).toBe(900 * 1024);
    expect(result.source).toEqual({ fileName: "foro.jpg", kind: "image" });
  });

  test("a PDF over 4 MB is refused before any request", async () => {
    const result = await prepareUpload([file("plan.pdf", "application/pdf", 4.2 * MB)], "", ctx, vi.fn());
    expect(result).toEqual({ ok: false, error: "too_large" });
  });

  test("read on this computer, a PDF can weigh up to 20 MB", async () => {
    const big = [file("plan.pdf", "application/pdf", 4.5 * MB)];
    expect(await prepareUpload(big, "", ctx, vi.fn(), DEVICE_MAX_BYTES)).toMatchObject({ ok: true });
    const huge = [file("plan.pdf", "application/pdf", 21 * MB)];
    expect(await prepareUpload(huge, "", ctx, vi.fn(), DEVICE_MAX_BYTES)).toEqual({ ok: false, error: "too_large" });
  });

  test("an HTML file is refused", async () => {
    const result = await prepareUpload([file("aviso.html", "text/html", 100)], "", ctx, vi.fn());
    expect(result).toEqual({ ok: false, error: "unsupported_type" });
  });

  test("nothing chosen and nothing pasted", async () => {
    expect(await prepareUpload([], "   ", ctx, vi.fn())).toEqual({ ok: false, error: "empty" });
  });

  test("more than five photos at once", async () => {
    const photos = Array.from({ length: 6 }, (_, i) => file(`foto${i}.png`, "image/png", 10));
    expect(await prepareUpload(photos, "", ctx, vi.fn())).toEqual({ ok: false, error: "too_many" });
  });

  test("a PDF together with photos", async () => {
    const mixed = [file("plan.pdf", "application/pdf", 10), file("foto.png", "image/png", 10)];
    expect(await prepareUpload(mixed, "", ctx, vi.fn())).toEqual({ ok: false, error: "too_many" });
  });

  test("pasted text is sent with the subject, term and today", async () => {
    const result = await prepareUpload([], "1er parcial: 11/05", ctx, vi.fn());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.fromEntries(result.form.entries())).toEqual({
      text: "1er parcial: 11/05",
      subjectName: "Bases de Datos",
      termYear: "2026",
      termNumber: "1",
      today: "2026-03-10",
    });
    expect(result.source).toEqual({ fileName: "Texto pegado", kind: "text" });
  });

  test("several photos of one forum post become one document", async () => {
    const photos = [file("a.png", "image/png", 10), file("b.png", "image/png", 10)];
    const result = await prepareUpload(photos, "", ctx, async (f) => f);
    expect(result.ok && result.source).toEqual({ fileName: "a.png y 1 foto más", kind: "image" });
  });
});
