"use client";

import { useId, useState, type ChangeEvent } from "react";
import { exportState, importState } from "@/lib/storage";
import { useAppState } from "@/lib/useAppState";

type Result = { ok: true; message: string } | { ok: false; message: string } | null;

/** Data lives only in this browser, so a file backup is how a student moves it or keeps it safe. */
export function BackupControls() {
  const { state, replaceState } = useAppState();
  const [result, setResult] = useState<Result>(null);
  const hintId = useId();

  function exportData() {
    const blob = new Blob([exportState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cursada-respaldo.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const imported = importState(await file.text());
      replaceState(imported);
      const count = imported.subjects.length;
      setResult({ ok: true, message: `Importamos ${count} ${count === 1 ? "materia" : "materias"}.` });
    } catch {
      setResult({ ok: false, message: "Ese archivo no es un respaldo de Cursada. No cambiamos nada." });
    } finally {
      // Lets the same file be picked again after fixing it.
      input.value = "";
    }
  }

  return (
    <section aria-labelledby={`${hintId}-title`} className="sheet grid gap-3 p-4">
      <h2 id={`${hintId}-title`} className="text-xl font-bold text-ink">
        Respaldo
      </h2>
      <p id={hintId} className="text-graphite">
        Tus datos viven solo en este navegador. Exportalos para pasarlos a otra compu; importar reemplaza lo que tenés
        cargado.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-quiet" onClick={exportData}>
          Exportar datos
        </button>
        <label className="btn-quiet cursor-pointer focus-within:outline-2 focus-within:outline-ink">
          Importar datos
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-describedby={hintId}
            onChange={(e) => void importData(e)}
          />
        </label>
      </div>
      {result?.ok === false && <p role="alert">{result.message}</p>}
      <p role="status">{result?.ok ? result.message : ""}</p>
    </section>
  );
}
