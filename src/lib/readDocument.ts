import {
  createDeviceSession,
  deviceAvailability,
  DeviceError,
  getLanguageModel,
  type DeviceAvailability,
  type DeviceErrorCode,
  type LanguageModelSession,
} from "./deviceModel";
import type { UploadErrorCode } from "./errorCopy";
import { DEVICE_MAX_BYTES, errorForStatus, MAX_TOTAL_BYTES, type ExtractResponse } from "./extractContract";
import type { DeviceInput } from "./onDevice";
import { checkUpload, prepareUpload, shrinkImage, type PreparedUpload } from "./prepareUpload";
import type { ExtractContext } from "./prompt";
import type { Extraction, SourceDoc } from "./schema";

/* Reads what the student chose with Chrome's built-in model or, without it, through the server. */

/** Who read the document: Chrome's model on this computer, the model behind the server, or a stored example. */
export type Engine = "device" | "live" | "fixture";
export type ReadResult = { extraction: Extraction; engine: Engine; source: Pick<SourceDoc, "fileName" | "kind"> };
type ReadRequest = {
  files: File[];
  text: string;
  ctx: ExtractContext;
  /** Null while the browser is still checking. */
  availability: DeviceAvailability | null;
};
type OnStage = (stage: string) => void;
type ReadyUpload = Extract<PreparedUpload, { ok: true }>;

export class UploadError extends Error {
  constructor(
    readonly code: UploadErrorCode,
    readonly retryAfterSeconds?: number,
  ) {
    super(code);
    this.name = "UploadError";
  }
}

const DEVICE_ERROR: Record<DeviceErrorCode, UploadErrorCode> = {
  unreadable: "unreadable",
  locked: "locked",
  too_large: "device_too_long",
  no_text: "no_text",
};

/** How long the server may take before the message changes from sending to reading. */
const READING_DELAY_MS = 1500;

export async function readDocument(
  { files, text, ctx, availability }: ReadRequest,
  onStage: OnStage,
): Promise<ReadResult> {
  const api = getLanguageModel();
  // Not known yet when the click came right after opening the page. Without waiting for it, a document
  // that could be read here would go to the server.
  const onDevice = (availability ?? (await deviceAvailability(api))) !== "unavailable";
  const maxBytes = onDevice ? DEVICE_MAX_BYTES : MAX_TOTAL_BYTES;
  const problem = checkUpload(files, text, maxBytes);
  if (problem) throw new UploadError(problem);

  // Created before any other await: Chrome only starts the first model download during a user gesture.
  const session =
    api && onDevice
      ? createDeviceSession(api, (loaded) => onStage(`Descargando la IA de Chrome: ${Math.round(loaded * 100)} %`))
      : null;
  session?.catch(() => {});

  const prepared = await prepareUpload(files, text, ctx, shrinkImage, maxBytes);
  if (!prepared.ok) {
    void session?.then(
      (s) => s.destroy(),
      () => {},
    );
    throw new UploadError(prepared.error);
  }
  const answer = session
    ? await readOnDevice(session, prepared, ctx, onStage)
    : await readOnServer(prepared.form, onStage);
  return { ...answer, source: prepared.source };
}

async function readOnDevice(
  sessionPromise: Promise<LanguageModelSession>,
  prepared: ReadyUpload,
  ctx: ExtractContext,
  onStage: OnStage,
): Promise<Omit<ReadResult, "source">> {
  let session: LanguageModelSession | undefined;
  try {
    session = await sessionPromise;
    const input = await deviceInput(prepared);
    onStage("Leyendo en tu navegador…");
    // Loaded on demand, like pdf.js: the reader and its schemas are only needed once there is a file.
    const { extractOnDevice } = await import("./onDevice");
    const extraction = await extractOnDevice(session, input, ctx, ({ part, parts }) =>
      onStage(parts > 1 ? `Leyendo en tu navegador: parte ${part} de ${parts}…` : "Leyendo en tu navegador…"),
    );
    return { extraction, engine: "device" };
  } catch (error) {
    throw new UploadError(error instanceof DeviceError ? DEVICE_ERROR[error.code] : "device_failed");
  } finally {
    session?.destroy();
  }
}

async function deviceInput({ form, source }: ReadyUpload): Promise<DeviceInput> {
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (source.kind === "image") return { kind: "images", images: files };
  const [pdf] = files;
  if (!pdf) return { kind: "text", pages: [String(form.get("text") ?? "")] };
  const { pdfPages } = await import("./pdfText");
  return { kind: "text", pages: await pdfPages(pdf) };
}

async function readOnServer(form: FormData, onStage: OnStage): Promise<Omit<ReadResult, "source">> {
  onStage("Subiendo el documento…");
  const timer = setTimeout(() => onStage("Leyendo el documento…"), READING_DELAY_MS);
  try {
    const response = await fetch("/api/extract", { method: "POST", body: form }).catch(() => null);
    if (!response) throw new UploadError("offline");
    const body = (await response.json().catch(() => null)) as ExtractResponse | null;
    if (!body) throw new UploadError(errorForStatus(response.status));
    if (!body.ok) throw new UploadError(body.error, body.retryAfterSeconds);
    return { extraction: body.extraction, engine: body.mode };
  } finally {
    clearTimeout(timer);
  }
}
