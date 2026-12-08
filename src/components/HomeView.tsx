"use client";

import { useState } from "react";
import { EXAMPLES } from "@/examples";
import { useAppState } from "@/lib/useAppState";
import { useHydrated } from "@/lib/useHydrated";
import { useToday } from "@/lib/useToday";
import { Agenda } from "./Agenda";
import { BackupControls } from "./BackupControls";
import { DemoDateControl } from "./DemoDateControl";
import { ExamplesButton } from "./ExamplesButton";
import { SubjectList } from "./SubjectList";
import { ThisWeek } from "./ThisWeek";

/** A day inside the examples' first term, a week before Bases de Datos' first parcial. */
export const DEFAULT_DEMO_DATE = "2026-05-04";

export function HomeView() {
  const { state } = useAppState();
  const hydrated = useHydrated();
  const [demoDate, setDemoDate] = useState(DEFAULT_DEMO_DATE);
  const realToday = useToday();
  const hasExamples = state.subjects.some((s) => s.isExample);
  // Before hydration there is no saved data and no real date yet; the demo date stands in harmlessly.
  const today = hasExamples ? demoDate : (realToday ?? demoDate);

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-8">
      <header className="grid gap-2">
        <h1 className="text-4xl font-extrabold sm:text-6xl">
          Tu cuatrimestre, <span className="marker">semana por semana</span>
        </h1>
        <p className="max-w-[65ch] text-lg">
          Subí la planificación o el programa de cada materia, aunque sea una foto del foro. Cursada saca las fechas y
          las unidades, y te dice qué estudiar para lo que viene.
        </p>
      </header>

      {/* The server cannot see the saved data. An empty agenda sent from here would be replaced on load
          and push everything down (Lighthouse measured a layout shift of 0.46), so this part waits for the
          browser, holding a screen's height so the footer does not jump either. */}
      {!hydrated ? (
        <main id="contenido" className="min-h-dvh" />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <main id="contenido" className="grid gap-6">
            {hasExamples && <DemoDateControl value={demoDate} onChange={setDemoDate} />}
            <ThisWeek subjects={state.subjects} today={today} />
            <Agenda subjects={state.subjects} />
          </main>
          <aside aria-label="Tus materias" className="grid gap-6">
            <SubjectList />
            {!hasExamples && <ExamplesButton examples={EXAMPLES} />}
            <BackupControls />
          </aside>
        </div>
      )}
    </div>
  );
}
