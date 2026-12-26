import { isImageType, MAX_IMAGES, MAX_TOTAL_BYTES, PDF_TYPE } from "./extractContract";
import type { SourceDoc, Term } from "./schema";

export type UploadContext = { subjectName: string; term: Term; today: string };
export type PrepareError = "unsupported_type" | "too_large" | "too_many" | "empty";
export type PreparedUpload =
  { ok: true; form: FormData; source: Pick<SourceDoc, "fileName" | "kind"> } | { ok: false; error: PrepareError };

const MAX_SIDE = 2000;
const JPEG_QUALITY = 0.85;
const SHRINK_ABOVE_BYTES = 1024 * 1024;

/**
 * Downscales a photo so its longest side is at most 2000 px, as JPEG. Phone photos of a forum post
 * are often 5–12 MB; at this size the text stays readable and the upload fits Vercel's limit.
 * Returns the file untouched when the browser cannot decode it.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= SHRINK_ABOVE_BYTES || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
  } catch {
    return file;
  }
}

function describeFiles(files: File[]): string {
  const [first, ...rest] = files;
  if (!first) return "Texto pegado";
  if (rest.length === 0) return first.name;
  return `${first.name} y ${rest.length} ${rest.length === 1 ? "foto más" : "fotos más"}`;
}

/**
 * What can be told before touching a file, without waiting: nothing to read, a wrong type, too many,
 * or a PDF or text over the limit. Photos are weighed after shrinking them.
 */
export function checkUpload(files: File[], text: string, maxBytes: number = MAX_TOTAL_BYTES): PrepareError | null {
  if (files.length === 0) {
    if (text.trim() === "") return "empty";
    return new Blob([text]).size > maxBytes ? "too_large" : null;
  }
  const pdfs = files.filter((f) => f.type === PDF_TYPE);
  const images = files.filter((f) => isImageType(f.type));
  if (pdfs.length + images.length !== files.length) return "unsupported_type";
  if (pdfs.length > 1 || (pdfs.length > 0 && images.length > 0) || images.length > MAX_IMAGES) return "too_many";
  return pdfs.some((f) => f.size > maxBytes) ? "too_large" : null;
}

export async function prepareUpload(
  files: File[],
  text: string,
  ctx: UploadContext,
  shrink: (file: File) => Promise<Blob>,
  maxBytes: number = MAX_TOTAL_BYTES,
): Promise<PreparedUpload> {
  const error = checkUpload(files, text, maxBytes);
  if (error) return { ok: false, error };

  const form = new FormData();
  let total = 0;
  for (const file of files) {
    const blob = isImageType(file.type) ? await shrink(file) : file;
    total += blob.size;
    form.append("files", blob instanceof File ? blob : new File([blob], file.name, { type: blob.type }));
  }
  if (total > maxBytes) return { ok: false, error: "too_large" };

  if (files.length === 0) form.append("text", text.trim());
  form.append("subjectName", ctx.subjectName);
  form.append("termYear", String(ctx.term.year));
  form.append("termNumber", String(ctx.term.number));
  form.append("today", ctx.today);

  const [first] = files;
  const kind = !first ? "text" : first.type === PDF_TYPE ? "pdf" : "image";
  return { ok: true, form, source: { fileName: describeFiles(files), kind } };
}
