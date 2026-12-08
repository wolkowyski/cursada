"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { formatShort, todayIso } from "@/lib/dates";
import { ERROR_COPY, type UploadErrorCode } from "@/lib/errorCopy";
import type { ExtractResponse } from "@/lib/extractContract";
import { prepareUpload, shrinkImage } from "@/lib/prepareUpload";
import type { Extraction } from "@/lib/schema";
import { summarize } from "@/lib/storage";
import { useAppState } from "@/lib/useAppState";

type Phase =
  | { name: "idle" }
  | { name: "working"; stage: string }
  | { name: "done"; extraction: Extraction; fixture: boolean }
  | { name: "error"; code: UploadErrorCode; retryAfterSeconds?: number };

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

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!subject) return null;

  async function read() {
    if (!subject) return;
    const prepared = await prepareUpload(
      files,
      text,
      { subjectName: subject.name, term: subject.term, today: todayIso() },
      shrinkImage,
    );
    if (!prepared.ok) {
      setPhase({ name: "error", code: prepared.error });
      return;
    }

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
    setPhase({ name: "done", extraction: body.extraction, fixture: body.mode === "fixture" });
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
        ? `Listo: ${summarize(phase.extraction)}.${phase.fixture ? " Es una respuesta de ejemplo: el servidor no tiene configurada la clave del modelo." : ""}`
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
            Planificación, programa analítico o fotos del aviso del foro. Hasta 4 MB.
          </p>
        </div>
        <label className="field">
          O pegá el texto del documento
          <textarea ref={textRef} value={text} onChange={(e) => setText(e.target.value)} rows={4} />
        </label>
        <button type="submit" className="btn justify-self-start" disabled={working}>
          Leer documento
        </button>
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
              {event.title}: {event.date ? formatShort(event.date) : "sin fecha todavía"}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
