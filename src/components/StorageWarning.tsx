"use client";

import type { StorageWarning as Warning } from "@/lib/storage";
import { useAppState } from "@/lib/useAppState";

const COPY: Record<Exclude<Warning, null>, string> = {
  unavailable:
    "Este navegador no deja guardar datos (puede ser una ventana privada). Lo que cargues se pierde al cerrar la pestaña: exportá un respaldo antes de irte.",
  corrupt:
    "Los datos guardados no se pudieron leer. No los borramos: guardamos una copia aparte en este navegador y empezamos de cero.",
  save_failed:
    "No pudimos guardar el último cambio, quizás porque el navegador se quedó sin espacio. Exportá un respaldo para no perderlo.",
};

export function StorageWarning() {
  const { warning } = useAppState();
  if (!warning) return null;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4">
      <p role="alert" className="notice">
        {COPY[warning]}
      </p>
    </div>
  );
}
