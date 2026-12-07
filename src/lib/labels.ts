import type { EventKind, Term } from "./schema";

export const KIND_LABEL: Record<EventKind, string> = {
  parcial: "Parcial",
  recuperatorio: "Recuperatorio",
  entrega_tp: "Entrega de TP",
  laboratorio: "Laboratorio",
  final: "Final",
  feriado: "Sin clases",
  clase: "Clase",
  otro: "Otro",
};

export function termLabel(term: Term): string {
  if (term.number === "anual") return `Anual ${term.year}`;
  return `${term.number === 1 ? "1.er" : "2.º"} cuatrimestre ${term.year}`;
}
