import { formatRange, formatShort } from "@/lib/dates";
import { examPeriods, thisWeek, type ExamPeriod, type StudyFocus } from "@/lib/agenda";
import { KIND_LABEL } from "@/lib/labels";
import type { Subject } from "@/lib/schema";
import { subjectColor, type Highlighter } from "@/lib/subjectColor";
import { EventDate } from "./EventDate";

const NAMES = new Intl.ListFormat("es", { type: "conjunction" });

function when(daysLeft: number): string {
  if (daysLeft === 0) return "hoy";
  if (daysLeft === 1) return "mañana";
  return `en ${daysLeft} días`;
}

function Focus({ focus, subject, color }: { focus: StudyFocus; subject: Subject | undefined; color: Highlighter }) {
  const headingId = `focus-${focus.subjectId}`;
  // Units the event names but no document described yet still deserve a line.
  const missing = (focus.event.units ?? []).filter((n) => !subject?.units.some((u) => u.number === n));

  return (
    <article
      aria-labelledby={headingId}
      className={`hl-${color} grid items-start gap-4 border-t-2 border-dashed border-rule pt-5 first-of-type:border-0 first-of-type:pt-0 sm:grid-cols-[7.5rem_1fr]`}
    >
      <p aria-hidden="true" className="countdown font-display leading-none">
        <span className="text-5xl font-extrabold tabular-nums">{focus.daysLeft}</span>
        <span className="text-base font-bold">{focus.daysLeft === 1 ? "día" : "días"}</span>
      </p>
      <div className="grid gap-2">
        <h3 id={headingId} className="text-2xl font-extrabold">
          {focus.subjectName}
        </h3>
        <p className="text-lg">
          {focus.underway && focus.event.endDate
            ? `${focus.event.title} en curso, hasta ${formatShort(focus.event.endDate)}`
            : `${focus.event.title} ${when(focus.daysLeft)} (${formatRange(focus.event.date as string, focus.event.endDate)})`}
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

function ExamNote({ period }: { period: ExamPeriod }) {
  const id = `exam-${period.start}-${period.end ?? "day"}`;
  const when =
    period.underway && period.end
      ? ` en curso, hasta ${formatShort(period.end)}`
      : `: ${formatRange(period.start, period.end)}`;
  return (
    <div role="note" aria-labelledby={id} className="notice grid gap-1">
      <p>
        <strong id={id}>Mesa de exámenes</strong>
        {when}.
      </p>
      <p>
        Esos días suele no haber clases. Si estás preparando un final, anotate unos días antes y aprovechá para
        repasarlo.
      </p>
      <p className="text-graphite">Figura en {NAMES.format(period.subjectNames)}.</p>
    </div>
  );
}

/** `demoDate` is the day the example subjects are seen from; the student's own always use today. */
export function ThisWeek({ subjects, today, demoDate }: { subjects: Subject[]; today: string; demoDate?: string }) {
  const todayOf = (subject: Subject) => (subject.isExample && demoDate) || today;
  const { focus, next7Days } = thisWeek(subjects, todayOf);
  const exams = examPeriods(subjects, todayOf);

  return (
    <section aria-labelledby="this-week" className="sheet grid gap-6">
      <h2 id="this-week" tabIndex={-1} className="text-3xl font-extrabold sm:text-4xl">
        Esta semana estudiá esto
      </h2>
      {exams.map((period) => (
        <ExamNote key={`${period.start}-${period.end}`} period={period} />
      ))}
      {focus.length === 0 ? (
        <p className="text-lg">
          No hay evaluaciones en las próximas tres semanas. Sumá la planificación de tus materias para ver qué se viene.
        </p>
      ) : (
        focus.map((f) => (
          <Focus
            key={f.subjectId}
            focus={f}
            subject={subjects.find((s) => s.id === f.subjectId)}
            color={subjectColor(subjects, f.subjectId)}
          />
        ))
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
                <span className={`hl-${subjectColor(subjects, item.subjectId)} marker`}>{item.subjectName}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
