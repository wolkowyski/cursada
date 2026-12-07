import { formatShort } from "@/lib/dates";
import { thisWeek, type StudyFocus } from "@/lib/agenda";
import { KIND_LABEL } from "@/lib/labels";
import type { Subject } from "@/lib/schema";
import { EventDate } from "./EventDate";

function when(daysLeft: number): string {
  if (daysLeft === 0) return "hoy";
  if (daysLeft === 1) return "mañana";
  return `en ${daysLeft} días`;
}

function Focus({ focus, subject }: { focus: StudyFocus; subject: Subject | undefined }) {
  const headingId = `focus-${focus.subjectId}`;
  const urgent = focus.daysLeft <= 7;
  // Units the event names but no document described yet still deserve a line.
  const missing = (focus.event.units ?? []).filter((n) => !subject?.units.some((u) => u.number === n));

  return (
    <article
      aria-labelledby={headingId}
      className={`grid gap-4 border-l-4 py-1 pl-4 sm:grid-cols-[7rem_1fr] ${urgent ? "border-margin" : "border-ink"}`}
    >
      <p aria-hidden="true" className={`font-display leading-none ${urgent ? "text-margin" : "text-ink"}`}>
        <span className="block text-6xl font-extrabold tabular-nums">{focus.daysLeft}</span>
        <span className="text-lg font-bold">{focus.daysLeft === 1 ? "día" : "días"}</span>
      </p>
      <div className="grid gap-2">
        <h3 id={headingId} className="text-2xl font-bold">
          {focus.subjectName}
        </h3>
        <p className="text-lg">
          {focus.event.title} {when(focus.daysLeft)} ({formatShort(focus.event.date as string)})
          {focus.event.modality ? `, ${focus.event.modality}` : ""}
        </p>
        {focus.unitsUnknown ? (
          <p className="text-graphite">Todavía no se sabe qué unidades entran.</p>
        ) : (
          <ul aria-label="Unidades que entran" className="grid gap-2">
            {focus.units.map((unit) => (
              <li key={unit.number}>
                <span className="marker font-bold">
                  Unidad {unit.number}: {unit.title}
                </span>
                {unit.topics.length > 0 && <span className="block text-graphite">{unit.topics.join(", ")}</span>}
              </li>
            ))}
            {missing.map((n) => (
              <li key={n}>
                <span className="marker font-bold">Unidad {n}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export function ThisWeek({ subjects, today }: { subjects: Subject[]; today: string }) {
  const { focus, next7Days } = thisWeek(subjects, today);

  return (
    <section aria-labelledby="this-week" className="sheet grid gap-6">
      <h2 id="this-week" className="text-3xl font-extrabold">
        Esta semana estudiá esto
      </h2>
      {focus.length === 0 ? (
        <p className="text-lg">
          No hay evaluaciones en las próximas tres semanas. Sumá la planificación de tus materias para ver qué se viene.
        </p>
      ) : (
        focus.map((f) => <Focus key={f.subjectId} focus={f} subject={subjects.find((s) => s.id === f.subjectId)} />)
      )}
      {next7Days.length > 0 && (
        <div>
          <h3 className="mb-2 text-lg font-bold">Próximos 7 días</h3>
          <ul className="grid gap-1">
            {next7Days.map((item) => (
              <li key={item.event.id} className="flex flex-wrap gap-x-3">
                <EventDate event={item.event} />
                <span>
                  {item.event.title} <span className="text-graphite">({KIND_LABEL[item.event.kind]})</span>
                </span>
                <span className="text-graphite">{item.subjectName}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
