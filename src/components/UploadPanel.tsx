"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatRange, todayIso } from "@/lib/dates";
import { ERROR_COPY, type UploadErrorCode } from "@/lib/errorCopy";
import { DEVICE_MAX_BYTES, MAX_TOTAL_BYTES, type ExtractResponse } from "@/lib/extractContract";
import {
  createDeviceSession,
  DeviceError,
  getLanguageModel,
  type DeviceErrorCode,
  type LanguageModelSession,
} from "@/lib/deviceModel";
import type { DeviceInput } from "@/lib/onDevice";
import { pdfPages } from "@/lib/pdfText";
import { prepareUpload, shrinkImage, type PreparedUpload } from "@/lib/prepareUpload";
import type { ExtractContext } from "@/lib/prompt";
import type { Extraction } from "@/lib/schema";
import { summarize } from "@/lib/storage";
import { useAppState } from "@/lib/useAppState";
import { useDeviceAvailability } from "@/lib/useDeviceAvailability";
import { AiNotice } from "./AiNotice";

type Phase =
  | { name: "idle" }
  | { name: "working"; stage: string }
  | { name: "done"; extraction: Extraction; engine: Engine }
  | { name: "error"; code: UploadErrorCode; retryAfterSeconds?: number };

/** Who read the document: Chrome's model on this computer, the model behind the server, or a stored example. */
type Engine = "device" | "live" | "fixture";

const DONE_NOTE: Record<Engine, string> = {
  device: " Lo leyó la IA de Chrome en tu computadora: revisá las fechas contra el documento.",
  live: "",
  fixture: " Es una respuesta de ejemplo: el servidor no tiene configurada la clave del modelo.",
};

const DEVICE_ERROR: Record<DeviceErrorCode, UploadErrorCode> = {
  unreadable: "unreadable",
  too_large: "device_too_long",
  no_text: "no_text",
};

const ACTION_LABEL = { retry: "Probar de nuevo", paste: "Pegar el texto", pick: "Elegir otro archivo" } as const;

/** Shown while the model reads; the second stage appears if the answer takes more than a moment. */
const READING_DELAY_MS = 1500;

export function UploadPanel({ subjectId }: { subjectId: string }) {
  const { state, addExtraction } = useAppState();
  const subject = state.subjects.find((s) => s.id === subjectId);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fileHintId = useId();
  const availability = useDeviceAvailability();
  const onDevice = availability !== null && availability !== "unavailable";

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!subject) return null;

  async function read() {
    if (!subject) return;
    const api = getLanguageModel();
    // Created before any await: Chrome only starts the first model download during a user gesture.
    const sessionPromise =
      api && availability && availability !== "unavailable"
        ? createDeviceSession(api, (loaded) =>
            setPhase({ name: "working", stage: `Descargando la IA de Chrome: ${Math.round(loaded * 100)} %` }),
          )
        : null;
    sessionPromise?.catch(() => {});

    const ctx: ExtractContext = { subjectName: subject.name, term: subject.term, today: todayIso() };
    const prepared = await prepareUpload(
      files,
      text,
      ctx,
      shrinkImage,
      sessionPromise ? DEVICE_MAX_BYTES : MAX_TOTAL_BYTES,
    );
    if (!prepared.ok) {
      void sessionPromise?.then(
        (session) => session.destroy(),
        () => {},
      );
      setPhase({ name: "error", code: prepared.error });
      return;
    }
    if (sessionPromise) return readOnDevice(sessionPromise, prepared, ctx);

    setPhase({ name: "working", stage: "Subiendo el documento…" });
    timer.current = setTimeout(() => setPhase({ name: "working", stage: "Leyendo el documento…" }), READING_DELAY_MS);
    let body: ExtractResponse;
    try {
      const response = await fetch("/api/extract", { method: "POST", body: prepared.form });
      body = (await response.json()) as ExtractResponse;
    } catch {
      clearTimeout(timer.current);
      setPhase({ name: "error", code: "offline" });
      return;
    }
    clearTimeout(timer.current);

    if (!body.ok) {
      setPhase({ name: "error", code: body.error, retryAfterSeconds: body.retryAfterSeconds });
      return;
    }
    setPhase({ name: "working", stage: "Ordenando fechas…" });
    addExtraction(subject.id, body.extraction, prepared.source);
    setPhase({ name: "done", extraction: body.extraction, engine: body.mode });
  }

  async function readOnDevice(
    sessionPromise: Promise<LanguageModelSession>,
    prepared: Extract<PreparedUpload, { ok: true }>,
    ctx: ExtractContext,
  ) {
    if (!subject) return;
    setPhase({ name: "working", stage: "Preparando la IA de Chrome…" });
    let session: LanguageModelSession;
    try {
      session = await sessionPromise;
    } catch {
      setPhase({ name: "error", code: "device_failed" });
      return;
    }
    try {
      const chosen = prepared.form.getAll("files").filter((f): f is File => f instanceof File);
      const first = chosen[0];
      const input: DeviceInput =
        prepared.source.kind === "image"
          ? { kind: "images", images: chosen }
          : { kind: "text", pages: first ? await pdfPages(first) : [String(prepared.form.get("text") ?? "")] };
      setPhase({ name: "working", stage: "Leyendo en tu navegador…" });
      // Loaded on demand, like pdf.js: the reader and its schemas are only needed once there is a file.
      const { extractOnDevice } = await import("@/lib/onDevice");
      const extraction = await extractOnDevice(session, input, ctx, ({ part, parts }) =>
        setPhase({
          name: "working",
          stage: parts > 1 ? `Leyendo en tu navegador: parte ${part} de ${parts}…` : "Leyendo en tu navegador…",
        }),
      );
      addExtraction(subject.id, extraction, prepared.source);
      setPhase({ name: "done", extraction, engine: "device" });
    } catch (error) {
      setPhase({ name: "error", code: error instanceof DeviceError ? DEVICE_ERROR[error.code] : "device_failed" });
    } finally {
      session.destroy();
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void read();
  }

  function onAction(action: keyof typeof ACTION_LABEL) {
    if (action === "retry") void read();
    else if (action === "paste") textRef.current?.focus();
    else fileRef.current?.click();
  }

  const working = phase.name === "working";
  const statusText =
    phase.name === "working"
      ? phase.stage
      : phase.name === "done"
        ? `Listo: ${summarize(phase.extraction)}.${DONE_NOTE[phase.engine]}`
        : "";

  return (
    <section aria-labelledby={`${fileHintId}-title`} className="sheet grid gap-4">
      <h2 id={`${fileHintId}-title`} className="text-xl font-bold text-ink">
        Sumar un documento
      </h2>
      <form onSubmit={onSubmit} className="grid gap-4">
        <div className="grid gap-1">
          <label className="field">
            Archivo: un PDF o hasta 5 fotos
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              multiple
              aria-describedby={fileHintId}
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </label>
          <p id={fileHintId} className="text-sm text-graphite">
            Planificación, programa analítico o fotos del aviso del foro. Hasta {onDevice ? "20 MB" : "4 MB"}.
          </p>
        </div>
        <label className="field">
          O pegá el texto del documento
          <textarea ref={textRef} value={text} onChange={(e) => setText(e.target.value)} rows={4} />
        </label>
        <button type="submit" className="btn justify-self-start" disabled={working}>
          Leer documento
        </button>
        <AiNotice availability={availability} />
      </form>

      <p role="status" className="empty:hidden">
        {statusText}
      </p>

      {phase.name === "error" && (
        <div role="alert" className="notice grid gap-2">
          <p>{ERROR_COPY[phase.code].message}</p>
          <p>
            {ERROR_COPY[phase.code].hint}
            {phase.retryAfterSeconds
              ? ` Se puede volver a probar en ${Math.ceil(phase.retryAfterSeconds / 60)} min.`
              : ""}
          </p>
          <button
            type="button"
            className="btn-quiet justify-self-start"
            onClick={() => onAction(ERROR_COPY[phase.code].action)}
          >
            {ACTION_LABEL[ERROR_COPY[phase.code].action]}
          </button>
        </div>
      )}

      {phase.name === "done" && phase.extraction.events.length > 0 && (
        <ul aria-label="Lo que se encontró" className="grid list-disc gap-1 pl-6">
          {phase.extraction.events.map((event) => (
            <li key={`${event.kind}-${event.title}-${event.date ?? "sin-fecha"}`}>
              {event.title}: {event.date ? formatRange(event.date, event.endDate) : "sin fecha todavía"}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
