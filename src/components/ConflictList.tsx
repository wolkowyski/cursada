import { formatRange } from "@/lib/dates";
import type { Conflict, Subject } from "@/lib/schema";

const FIELD_LABEL: Record<Conflict["field"], string> = { date: "fecha", units: "unidades", title: "título" };

/** What each side says. Dates carry their year only when that is what changes between them. */
function describe(subject: Subject, conflict: Conflict): { current: string; incoming: string } {
  const { field, target, current, incoming, incomingEnd } = conflict;
  if (field !== "date") return { current: current || "sin dato", incoming: incoming || "sin dato" };
  const event = target.type === "event" ? subject.events.find((e) => e.id === target.eventId) : undefined;
  const years = [current, incoming].map((iso) => iso.slice(0, 4));
  const year = (iso: string) => (current && years[0] !== years[1] ? ` de ${iso.slice(0, 4)}` : "");
  return {
    current: current ? formatRange(current, event?.endDate ?? null) + year(current) : "sin dato",
    incoming: formatRange(incoming, incomingEnd) + year(incoming),
  };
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
    <section aria-labelledby="conflicts" className="sheet sheet-alert grid gap-3">
      <h2 id="conflicts" tabIndex={-1} className="text-2xl font-extrabold">
        Datos que no coinciden
      </h2>
      <p>Dos documentos dicen cosas distintas. Elegí cuál vale; el otro queda descartado.</p>
      <ul className="grid gap-4">
        {subject.conflicts.map((conflict) => {
          const doc = subject.documents.find((d) => d.id === conflict.incomingOrigin.documentId);
          const page = conflict.incomingOrigin.page;
          const source = `${doc?.fileName ?? "Otro documento"}${page !== null ? ` (pág. ${page})` : ""}`;
          const { current, incoming } = describe(subject, conflict);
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
