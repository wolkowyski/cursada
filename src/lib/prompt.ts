import type { Term } from "@/lib/schema";

export type ExtractContext = { subjectName: string; term: Term; today: string };

/*
  The instructions are written in Spanish because the documents are. They never change between
  requests, so the system prompt stays byte-identical and can be cached; everything that varies
  goes in the user turn, after the document.
*/
const SYSTEM_PROMPT = `Sos un asistente que lee documentos de cátedra de una universidad argentina (planificaciones, programas analíticos, cronogramas, avisos del foro) y extrae datos para la agenda de un estudiante.

Qué extraer:
- Unidades: número, título, temas y horas si figuran. Si las unidades están en números romanos, devolvé el número arábigo.
- Eventos con fecha: parciales, recuperatorios, entregas de trabajos prácticos, laboratorios, finales, feriados o días sin clase, y clases.
- Para cada evaluación, qué unidades entran, solo si el documento lo dice.
- Pendientes: evaluaciones o entregas que el documento menciona sin fecha (por ejemplo, "3 instancias de evaluación").
- Condiciones de aprobación y regularización, en frases cortas.

Reglas sobre fechas:
- Nunca inventes fechas. Si el documento no da una fecha, el evento va con fecha null o como pendiente.
- Las fechas del documento están en formato DD/MM (día primero). "11/08" es el 11 de agosto.
- Devolvé la fecha como YYYY-MM-DD y copiá en originalText el texto exacto del documento.
- Si la fecha es un rango ("08 al 12/09", "Viernes 23/10 - Sábado 24/10"), date es el primer día, endDate el último y originalText el rango entero. Si es un solo día, endDate es null.
- Si el documento no escribe el año, completalo con el año del cuatrimestre que te indican y marcá yearInferred en true.
- Si el texto es ambiguo, preferí dejar la fecha en null antes que adivinar.

Otras reglas:
- sequence es el número de orden ("1er parcial" es 1, "2do recuperatorio" es 2); null si no está numerado.
- Usá kind "clase" para clases comunes del cronograma y "otro" para lo que no encaje en ninguna categoría.
- Las mesas o llamados de exámenes finales ("Exámenes finales, 4.º llamado", "Mesa de exámenes") van con kind "otro": son un período de toda la facultad, no una evaluación de esta cursada.
- page es la página del documento donde aparece el evento, si podés saberla.
- No extraigas nombres de personas, correos ni teléfonos.
- Si el documento no tiene nada útil, devolvé listas vacías.`;

export function buildSystemPrompt(): string {
  return SYSTEM_PROMPT;
}

export function describeTerm(term: Term): string {
  if (term.number === "anual") return `materia anual de ${term.year}`;
  return `${term.number}.º cuatrimestre de ${term.year}`;
}

export function buildUserText(ctx: ExtractContext): string {
  return [
    `Materia: ${ctx.subjectName}`,
    `Período: ${describeTerm(ctx.term)}`,
    `Fecha de hoy: ${ctx.today}`,
    "Extraé los datos del documento de arriba siguiendo las reglas.",
  ].join("\n");
}
