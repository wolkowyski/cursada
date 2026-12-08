"use client";

import type { Subject } from "@/lib/schema";
import { useAppState } from "@/lib/useAppState";

export function ExamplesButton({ examples }: { examples: Subject[] }) {
  const { loadExamples } = useAppState();
  return (
    <div className="grid gap-2">
      <button type="button" className="btn-quiet justify-self-start" onClick={() => loadExamples(examples)}>
        Probar con materias de ejemplo
      </button>
      <p className="text-sm text-graphite">
        Tres materias reales de Ingeniería en Sistemas (UTN FRRe), ya leídas. No gastan pedidos.
      </p>
    </div>
  );
}
