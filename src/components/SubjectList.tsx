"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { termLabel } from "@/lib/labels";
import type { Term } from "@/lib/schema";
import { subjectColor } from "@/lib/subjectColor";
import { useAppState } from "@/lib/useAppState";
import { useToday } from "@/lib/useToday";

const PERIODS: { value: string; label: string; number: Term["number"] }[] = [
  { value: "1", label: "1.er cuatrimestre", number: 1 },
  { value: "2", label: "2.º cuatrimestre", number: 2 },
  { value: "anual", label: "Anual", number: "anual" },
];

export function SubjectList() {
  const { state, createSubject } = useAppState();
  const [name, setName] = useState("");
  const today = useToday();
  // Empty until the student types; shows the current year once the browser knows it.
  const [typedYear, setYear] = useState<string | null>(null);
  const year = typedYear ?? today?.slice(0, 4) ?? "";
  const [period, setPeriod] = useState("1");
  const id = useId();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    const number = PERIODS.find((p) => p.value === period)?.number ?? 1;
    const termYear = Number(year);
    if (!trimmed || year === "" || !Number.isInteger(termYear) || termYear < 2000 || termYear > 2100) return;
    createSubject(trimmed, { year: termYear, number });
    setName("");
  }

  return (
    <section aria-labelledby={`${id}-title`} className="sheet grid gap-4">
      <h2 id={`${id}-title`} className="text-2xl font-extrabold">
        Materias
      </h2>
      {state.subjects.length === 0 ? (
        <p>Todavía no cargaste materias. Agregá una y subí su planificación, o probá con los ejemplos.</p>
      ) : (
        <ul className="grid gap-2">
          {state.subjects.map((s) => (
            <li key={s.id}>
              <Link href={`/materias/${s.id}`} className="grid justify-items-start font-bold">
                <span className={`hl-${subjectColor(state.subjects, s.id)} marker`}>{s.name}</span>
                <span className="text-sm font-normal text-graphite">
                  {termLabel(s.term)}
                  {s.isExample ? ", ejemplo" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} className="grid gap-3 border-t-2 border-dashed border-rule pt-4">
        <div className="field">
          <label htmlFor={`${id}-name`}>Nombre de la materia</label>
          <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label htmlFor={`${id}-year`}>Año</label>
            <input
              id={`${id}-year`}
              type="number"
              min={2000}
              max={2100}
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-period`}>Período</label>
            <select id={`${id}-period`} value={period} onChange={(e) => setPeriod(e.target.value)}>
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" className="btn justify-self-start">
          Agregar materia
        </button>
      </form>
    </section>
  );
}
