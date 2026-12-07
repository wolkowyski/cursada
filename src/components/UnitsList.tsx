import type { StoredUnit } from "@/lib/schema";

export function UnitsList({ units }: { units: StoredUnit[] }) {
  return (
    <section aria-labelledby="units" className="sheet grid gap-3">
      <h2 id="units" className="text-2xl font-extrabold">
        Unidades
      </h2>
      {units.length === 0 ? (
        <p>Ningún documento describió las unidades todavía.</p>
      ) : (
        <ol className="grid gap-3">
          {units.map((unit) => (
            <li key={unit.number}>
              <span className="font-bold">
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
