"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { formatRange, todayIso } from "@/lib/dates";
import { ERROR_COPY, type UploadErrorCode } from "@/lib/errorCopy";
import { readDocument, UploadError, type Engine } from "@/lib/readDocument";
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

const DONE_NOTE: Record<Engine, string> = {
  device: " Lo leyó la IA de Chrome en tu computadora: revisá las fechas contra el documento.",
  live: "",
  fixture: " Es una respuesta de ejemplo: el servidor no tiene configurada la clave del modelo.",
};

const ACTION_LABEL = { retry: "Probar de nuevo", paste: "Pegar el texto", pick: "Elegir otro archivo" } as const;

export function UploadPanel({ subjectId }: { subjectId: string }) {
  const { state, addExtraction } = useAppState();
  const subject = state.subjects.find((s) => s.id === subjectId);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const fileHintId = useId();
  const availability = useDeviceAvailability();
  const onDevice = availability !== null && availability !== "unavailable";

  if (!subject) return null;

  function clearFiles() {
    setFiles([]);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function read() {
    if (!subject || phase.name === "working") return;
    setPhase({ name: "working", stage: onDevice ? "Preparando la IA de Chrome…" : "Subiendo el documento…" });
    const ctx = { subjectName: subject.name, term: subject.term, today: todayIso() };
    try {
      const { extraction, engine, source } = await readDocument({ files, text, ctx, availability }, (stage) =>
        // The model's download goes on after an error, and its progress must not cover the message.
        setPhase((current) => (current.name === "working" ? { name: "working", stage } : current)),
      );
      addExtraction(subject.id, extraction, { ...source, isSample: engine === "fixture" });
      // What was read leaves the form, so the next click reads the next document and not this one again.
      // Something else chosen in the meantime stays.
      if (source.kind === "text") setText((current) => (current === text ? "" : current));
      else if (Array.from(fileRef.current?.files ?? []).every((file, i) => file === files[i])) clearFiles();
      setPhase({ name: "done", extraction, engine });
    } catch (error) {
      if (!(error instanceof UploadError)) console.error(error);
      const { code, retryAfterSeconds } = error instanceof UploadError ? error : new UploadError("unreadable");
      setPhase({ name: "error", code, retryAfterSeconds });
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void read();
  }

  /** The form reads a file or a text: writing one lets go of a file, which would be read instead. */
  function onType(value: string) {
    setText(value);
    if (files.length > 0) clearFiles();
  }

  function onAction(action: keyof typeof ACTION_LABEL) {
    if (action === "retry") {
      // The button that was pressed goes away with the error; the focus stays in the form.
      submitRef.current?.focus();
      void read();
    } else if (action === "paste") {
      clearFiles();
      textRef.current?.focus();
    } else fileRef.current?.click();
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
          <textarea ref={textRef} value={text} onChange={(e) => onType(e.target.value)} rows={4} />
        </label>
        <button ref={submitRef} type="submit" className="btn justify-self-start" aria-disabled={working}>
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
