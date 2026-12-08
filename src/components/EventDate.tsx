import { formatShort } from "@/lib/dates";
import type { StoredEvent } from "@/lib/schema";

/** An event's date with the warnings a student needs before trusting it. */
export function EventDate({
  event,
}: {
  event: Pick<StoredEvent, "date" | "endDate" | "yearInferred" | "outsideTerm">;
}) {
  if (event.date === null) return <span className="text-graphite">sin fecha todavía</span>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className="font-bold tabular-nums">
        <time dateTime={event.date}>{formatShort(event.date)}</time>
        {event.endDate && (
          <>
            {" al "}
            <time dateTime={event.endDate}>{formatShort(event.endDate)}</time>
          </>
        )}
      </span>
      {event.yearInferred && (
        <span className="flag" title="El documento no decía el año; se tomó el del cuatrimestre.">
          año supuesto
        </span>
      )}
      {event.outsideTerm && <span className="flag-warn">fuera del cuatrimestre, revisá</span>}
    </span>
  );
}
