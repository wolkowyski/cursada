/*
  The small, always-loaded half of the on-device reader: whether this browser has Chrome's built-in
  model, and opening a session. The reader itself (`onDevice.ts`, with its schemas) is loaded only
  when a student uploads something, so it stays out of every page's first download.
*/

export type DeviceAvailability = "unavailable" | "downloadable" | "downloading" | "available";

export type LanguageModelSession = {
  prompt(input: string | unknown[], options?: { responseConstraint?: object; signal?: AbortSignal }): Promise<string>;
  clone?(): Promise<LanguageModelSession>;
  destroy(): void;
  contextWindow?: number;
};

export type LanguageModelApi = {
  availability(options?: object): Promise<DeviceAvailability>;
  create(options?: object): Promise<LanguageModelSession>;
};

export type DeviceErrorCode = "unreadable" | "locked" | "too_large" | "no_text";

export class DeviceError extends Error {
  constructor(readonly code: DeviceErrorCode) {
    super(code);
    this.name = "DeviceError";
  }
}

const EXPECTED_IO = {
  expectedInputs: [{ type: "text", languages: ["es"] }, { type: "image" }],
  expectedOutputs: [{ type: "text", languages: ["es"] }],
};

/** Chrome's LanguageModel global, when this browser has one. */
export function getLanguageModel(): LanguageModelApi | null {
  const api = (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;
  return api ?? null;
}

export async function deviceAvailability(
  api: LanguageModelApi | null = getLanguageModel(),
): Promise<DeviceAvailability> {
  if (!api) return "unavailable";
  try {
    return await api.availability(EXPECTED_IO);
  } catch {
    return "unavailable";
  }
}

/**
 * Creates the session, downloading the model the first time. Call it straight from the click
 * handler: Chrome only starts a download while the page has a fresh user gesture. The instructions
 * go with each request, since the two passes ask different things.
 */
export function createDeviceSession(
  api: LanguageModelApi,
  onDownload?: (loaded: number) => void,
): Promise<LanguageModelSession> {
  return api.create({
    ...EXPECTED_IO,
    monitor(monitor: EventTarget) {
      monitor.addEventListener("downloadprogress", (event) =>
        onDownload?.((event as Event & { loaded: number }).loaded),
      );
    },
  });
}
