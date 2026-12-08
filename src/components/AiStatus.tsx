"use client";

import { useDeviceAvailability } from "@/lib/useDeviceAvailability";

const STATUS = {
  available: "Este navegador tiene la IA de Chrome lista: tus documentos se leen acá mismo.",
  downloadable:
    "Este navegador puede usar la IA de Chrome. La primera vez que leas un documento, Chrome descarga el modelo.",
  downloading: "Chrome está descargando el modelo de IA. Cuando termine, los documentos se leen acá mismo.",
  unavailable:
    "Este navegador no puede usar la IA de Chrome (no es Chrome de escritorio o la computadora no llega a los requisitos). Los documentos van al servidor.",
} as const;

/** Live answer to "will it work here?", next to the requirements on the about page. */
export function AiStatus() {
  const availability = useDeviceAvailability();
  return (
    <p role="status" className="notice">
      {availability === null ? "Revisando si este navegador tiene la IA de Chrome…" : STATUS[availability]}
    </p>
  );
}
