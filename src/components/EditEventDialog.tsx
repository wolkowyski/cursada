"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { KIND_LABEL } from "@/lib/labels";
import { EVENT_KINDS, type EventKind, type StoredEvent } from "@/lib/schema";

export type EventEdit = {
  title: string;
  kind: EventKind;
  date: string | null;
  endDate: string | null;
  units: number[] | null;
};

function parseUnits(text: string): number[] | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const parts = trimmed.split(/[,\s]+/).filter(Boolean);
  const numbers = parts.map(Number);
  return numbers.every((n) => Number.isInteger(n) && n > 0) ? numbers : "invalid";
}

/** Built on the native <dialog>: showModal() gives focus trapping, Escape and an inert page for free. */
export function EditEventDialog({
  event,
  onSave,
  onClose,
}: {
  event: StoredEvent;
  onSave: (edit: EventEdit) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [title, setTitle] = useState(event.title);
  const [kind, setKind] = useState<EventKind>(event.kind);
  const [date, setDate] = useState(event.date ?? "");
  const [endDate, setEndDate] = useState(event.endDate ?? "");
  const [units, setUnits] = useState(event.units?.join(", ") ?? "");
  const [unitsError, setUnitsError] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseUnits(units);
    if (parsed === "invalid") {
      setUnitsError(true);
      return;
    }
    onSave({ title: title.trim() || event.title, kind, date: date || null, endDate: endDate || null, units: parsed });
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded border border-rule bg-paper p-6 backdrop:bg-text/40"
    >
      <form onSubmit={onSubmit} className="grid gap-4">
        <h2 id={`${id}-title`} className="text-2xl font-extrabold">
          Editar {event.title}
        </h2>
        <div className="field">
          <label htmlFor={`${id}-name`}>Título</label>
          <input id={`${id}-name`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-kind`}>Tipo</label>
          <select id={`${id}-kind`} value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-date`}>Fecha</label>
          <input id={`${id}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-end`}>Hasta (si dura varios días)</label>
          <input
            id={`${id}-end`}
            type="date"
            value={endDate}
            min={date || undefined}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-units`}>Unidades que entran (números separados por comas)</label>
          <input
            id={`${id}-units`}
            value={units}
            inputMode="numeric"
            aria-invalid={unitsError}
            aria-describedby={unitsError ? `${id}-units-error` : undefined}
            onChange={(e) => {
              setUnits(e.target.value);
              setUnitsError(false);
            }}
          />
          {unitsError && (
            <span id={`${id}-units-error`} className="font-normal text-margin">
              Escribí los números de unidad separados por comas, por ejemplo 1, 2, 3.
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn">
            Guardar
          </button>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  );
}
