"use client";

import { useId } from "react";

/** The example subjects are from 2026; this lets the demo be seen from a day inside their term. */
export function DemoDateControl({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const id = useId();
  return (
    <div className="field max-w-xs">
      <label htmlFor={id}>Ver como si fuera el</label>
      <input
        id={id}
        type="date"
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          if (e.target.value) onChange(e.target.value);
        }}
      />
      <span id={`${id}-hint`} className="text-sm font-normal text-graphite">
        Las materias de ejemplo son de 2026. Con tus propias materias se usa la fecha de hoy.
      </span>
    </div>
  );
}
