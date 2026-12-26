"use client";

import type { Subject } from "@/lib/schema";
import { flushSync } from "react-dom";
import { useAppState } from "@/lib/useAppState";

export function ExamplesButton({ examples }: { examples: Subject[] }) {
  const { loadExamples } = useAppState();

  /** The button goes away once the examples are in, so the focus moves to what they show first. */
  function load() {
    flushSync(() => loadExamples(examples));
    document.getElementById("this-week")?.focus();
  }

  return (
    <div className="grid gap-2">
      <button type="button" className="btn-quiet justify-self-start" onClick={load}>
        Probar con materias de ejemplo
      </button>
      <p className="text-sm text-graphite">
        Tres materias reales de Ingeniería en Sistemas (UTN FRRe), ya leídas. No gastan pedidos.
      </p>
    </div>
  );
}
