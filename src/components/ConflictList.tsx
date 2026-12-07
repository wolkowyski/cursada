import { formatShort } from "@/lib/dates";
import type { Conflict, Subject } from "@/lib/schema";

const FIELD_LABEL: Record<Conflict["field"], string> = { date: "fecha", units: "unidades", title: "título" };

function show(conflict: Conflict, value: string): string {
  if (conflict.field === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatShort(value);
  return value === "" ? "sin dato" : value;
}

function targetName(subject: Subject, conflict: Conflict): string {
  const { target } = conflict;
  if (target.type === "unit") return `Unidad ${target.number}`;
  return subject.events.find((e) => e.id === target.eventId)?.title ?? "Evento";
}

export function ConflictList({
  subject,
  onResolve,
}: {
  subject: Subject;
  onResolve: (conflictId: string, choice: "current" | "incoming") => void;
}) {
  if (subject.conflicts.length === 0) return null;

  return (
    <section aria-labelledby="conflicts" className="sheet grid gap-3 border-l-4 border-l-margin">
      <h2 id="conflicts" className="text-2xl font-extrabold">
        Datos que no coinciden
      </h2>
      <p>Dos documentos dicen cosas distintas. Elegí cuál vale; el otro queda descartado.</p>
      <ul className="grid gap-4">
        {subject.conflicts.map((conflict) => {
          const doc = subject.documents.find((d) => d.id === conflict.incomingOrigin.documentId);
          const page = conflict.incomingOrigin.page;
          const source = `${doc?.fileName ?? "Otro documento"}${page !== null ? ` (pág. ${page})` : ""}`;
          const current = show(conflict, conflict.current);
          const incoming = show(conflict, conflict.incoming);
          return (
            <li key={conflict.id} className="grid gap-2">
              <p>
                <strong>
                  {targetName(subject, conflict)}: {FIELD_LABEL[conflict.field]}
                </strong>
                <br />
                Ahora: {current}. {source} dice: {incoming}.
              </p>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-quiet" onClick={() => onResolve(conflict.id, "current")}>
                  Quedarme con {current}
                </button>
                <button type="button" className="btn" onClick={() => onResolve(conflict.id, "incoming")}>
                  Usar {incoming}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
