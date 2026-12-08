"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { buildAgenda, type AgendaItem } from "@/lib/agenda";
import { formatShort } from "@/lib/dates";
import { KIND_LABEL } from "@/lib/labels";
import { EVALUATION_KINDS, type Subject } from "@/lib/schema";
import { subjectColor, type Highlighter } from "@/lib/subjectColor";
import { EventDate } from "./EventDate";

function Row({ item, color }: { item: AgendaItem; color: Highlighter }) {
  const evaluation = EVALUATION_KINDS.includes(item.event.kind);
  return (
    <li className="grid gap-x-4 border-b-2 border-dashed border-rule py-2.5 last:border-0 sm:grid-cols-[8rem_1fr_auto]">
      <EventDate event={item.event} />
      <span className={evaluation ? "font-bold" : undefined}>
        {item.event.title} <span className="font-normal text-graphite">({KIND_LABEL[item.event.kind]})</span>
      </span>
      <Link
        href={`/materias/${item.subjectId}`}
        className={`hl-${color} marker self-start justify-self-start font-bold`}
      >
        {item.subjectName}
      </Link>
    </li>
  );
}

export function Agenda({ subjects }: { subjects: Subject[] }) {
  const [subjectId, setSubjectId] = useState("");
  const [showClasses, setShowClasses] = useState(false);
  const selectId = useId();
  const { weeks, undated, pending } = buildAgenda(subjects, {
    showClasses,
    subjectIds: subjectId ? [subjectId] : undefined,
  });

  return (
    <section aria-labelledby="agenda" className="sheet grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="agenda" className="text-3xl font-extrabold sm:text-4xl">
          Agenda
        </h2>
        <div className="flex flex-wrap items-end gap-4">
          <div className="field">
            <label htmlFor={selectId}>Materia</label>
            <select id={selectId} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Todas</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={showClasses} onChange={(e) => setShowClasses(e.target.checked)} />
            Mostrar clases
          </label>
        </div>
      </div>

      {weeks.length === 0 && undated.length === 0 && (
        <p>Todavía no hay fechas. Cuando sumes documentos, los parciales y entregas aparecen acá.</p>
      )}

      {weeks.map((week) => (
        <section key={week.weekStart} aria-labelledby={`week-${week.weekStart}`}>
          <h3 id={`week-${week.weekStart}`} className="text-lg font-extrabold">
            Semana del {formatShort(week.weekStart)}
          </h3>
          <ul>
            {week.items.map((item) => (
              <Row key={item.event.id} item={item} color={subjectColor(subjects, item.subjectId)} />
            ))}
          </ul>
        </section>
      ))}

      {undated.length > 0 && (
        <section aria-labelledby="undated">
          <h3 id="undated" className="text-lg font-bold">
            Sin fecha todavía
          </h3>
          <ul aria-label="Sin fecha todavía">
            {undated.map((item) => (
              <Row key={item.event.id} item={item} color={subjectColor(subjects, item.subjectId)} />
            ))}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <section aria-labelledby="pending">
          <h3 id="pending" className="text-lg font-bold">
            Pendientes
          </h3>
          <p className="text-graphite">Los documentos los mencionan, pero sin fecha.</p>
          <ul aria-label="Pendientes" className="grid gap-1">
            {pending.map(({ subjectId: id, subjectName, item }) => (
              <li key={item.id}>
                <Link href={`/materias/${id}`}>{subjectName}</Link>: {item.description}
                {item.count !== null && item.count > 1 ? ` (${item.count})` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
