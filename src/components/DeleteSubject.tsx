"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";

/** Asks once more before deleting. Each step replaces the last one, so the focus is moved along with it. */
export function DeleteSubject({ name, onDelete }: { name: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  const askRef = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);

  function ask() {
    flushSync(() => setAsking(true));
    questionRef.current?.focus();
  }

  function cancel() {
    flushSync(() => setAsking(false));
    askRef.current?.focus();
  }

  if (!asking)
    return (
      <div className="grid gap-2">
        <button ref={askRef} type="button" className="btn-quiet justify-self-start" onClick={ask}>
          Borrar materia
        </button>
      </div>
    );
  return (
    <div className="grid gap-2">
      <p ref={questionRef} tabIndex={-1}>
        Se borran sus fechas, unidades y documentos de este navegador.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn bg-margin text-white" onClick={onDelete}>
          Sí, borrar {name}
        </button>
        <button type="button" className="btn-quiet" onClick={cancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
