"use client";

import { useState } from "react";
import { KIND_LABEL } from "@/lib/labels";
import type { StoredEvent } from "@/lib/schema";
import { EventDate } from "./EventDate";

function byDate(a: StoredEvent, b: StoredEvent): number {
  if (a.date === b.date) return a.title.localeCompare(b.title, "es");
  if (a.date === null) return 1;
  if (b.date === null) return -1;
  return a.date.localeCompare(b.date);
}

export function EventsTable({ events, onEdit }: { events: StoredEvent[]; onEdit: (eventId: string) => void }) {
  const [showClasses, setShowClasses] = useState(false);
  const visible = events.filter((e) => showClasses || e.kind !== "clase").sort(byDate);

  return (
    <section aria-labelledby="events" className="sheet grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="events" tabIndex={-1} className="text-2xl font-extrabold">
          Fechas
        </h2>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={showClasses} onChange={(e) => setShowClasses(e.target.checked)} />
          Mostrar clases
        </label>
      </div>
      {visible.length === 0 ? (
        <p>Todavía no hay fechas para esta materia.</p>
      ) : (
        // relative: without it the hidden "Acciones" heading makes the whole page wider than a phone.
        <div className="relative overflow-x-auto">
          <table className="w-full border-collapse text-left max-sm:table-fixed sm:wrap-normal">
            <caption className="sr-only">Fechas de la materia</caption>
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-3 max-sm:w-24">
                  Fecha
                </th>
                <th scope="col" className="py-2 pr-3">
                  Evento
                </th>
                <th scope="col" className="py-2 pr-3 max-sm:hidden">
                  Tipo
                </th>
                <th scope="col" className="py-2 pr-3 max-sm:hidden">
                  Unidades
                </th>
                <th scope="col" className="py-2 max-sm:w-12">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((event) => (
                <tr key={event.id} className="border-b border-rule align-top">
                  <td className="py-2 pr-3">
                    <EventDate event={event} />
                    {event.editedByHand && <span className="flag block w-fit">corregido a mano</span>}
                  </td>
                  <td className="py-2 pr-3">
                    {event.title}
                    {/* On a phone these two go under the title, so "Editar" stays in sight. */}
                    <span className="block text-sm text-graphite sm:hidden">
                      {KIND_LABEL[event.kind]}
                      {event.units ? `, unidades ${event.units.join(", ")}` : ""}
                    </span>
                  </td>
                  <td className="py-2 pr-3 max-sm:hidden">{KIND_LABEL[event.kind]}</td>
                  <td className="py-2 pr-3 max-sm:hidden">{event.units?.join(", ") ?? "—"}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      className="min-h-11 font-bold text-ink underline"
                      onClick={() => onEdit(event.id)}
                      aria-label={`Editar ${event.title}`}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
