import type { StoredUnit } from "@/lib/schema";
import type { Highlighter } from "@/lib/subjectColor";

export function UnitsList({ units, color }: { units: StoredUnit[]; color: Highlighter }) {
  return (
    <section aria-labelledby="units" className={`hl-${color} sheet grid gap-3`}>
      <h2 id="units" className="text-2xl font-extrabold">
        Unidades
      </h2>
      {units.length === 0 ? (
        <p>Ningún documento describió las unidades todavía.</p>
      ) : (
        <ol className="grid gap-3">
          {units.map((unit) => (
            <li key={unit.number}>
              <span className="marker font-bold">
                Unidad {unit.number}: {unit.title}
                {unit.hours !== null ? ` (${unit.hours} h)` : ""}
              </span>
              {unit.topics.length > 0 && <span className="block text-graphite">{unit.topics.join(", ")}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
