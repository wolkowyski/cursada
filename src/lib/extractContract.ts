import type { Extraction } from "./schema";

/*
  The contract between the upload panel and POST /api/extract. Both sides import the same limits,
  so the client can refuse a file before spending a request on it.
*/

export const EXTRACT_ERROR_CODES = [
  "unsupported_type",
  "too_large",
  "rate_limited",
  "unreadable",
  "refused",
  "upstream_unavailable",
  "timeout",
  "bad_request",
] as const;
export type ExtractErrorCode = (typeof EXTRACT_ERROR_CODES)[number];

/** The error behind a reply without our JSON: the platform in front of the server gave up on its own. */
export function errorForStatus(status: number): ExtractErrorCode {
  if (status === 413) return "too_large";
  if (status === 504) return "timeout";
  return "upstream_unavailable";
}

export type ExtractResponse =
  | { ok: true; extraction: Extraction; mode: "live" | "fixture" }
  | { ok: false; error: ExtractErrorCode; retryAfterSeconds?: number };

/** Vercel rejects request bodies over 4.5 MB on the Hobby plan; stay under it with room for the form. */
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
/** Read in the browser nothing is uploaded, so only the computer's memory limits it. */
export const DEVICE_MAX_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGES = 5;
export const PDF_TYPE = "application/pdf";
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

export function isImageType(type: string): type is ImageType {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}
