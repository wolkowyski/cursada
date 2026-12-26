import { isOutsideTerm } from "./dates";
import { isExamPeriod } from "./examPeriod";
import type { Conflict, Extraction, Origin, Pending, SourceDoc, StoredEvent, StoredUnit, Subject } from "./schema";
import { fold } from "./text";

/*
  Documents for one subject arrive weeks apart and overlap. Merging is idempotent (the same
  document twice changes nothing), fills gaps silently, and never overwrites a value it already
  has: a disagreement becomes a Conflict that the student resolves.
*/

type ExtractedEvent = Extraction["events"][number];
export type EventPatch = Partial<Pick<StoredEvent, "date" | "endDate" | "title" | "units" | "kind">>;
type NewConflict = Omit<Conflict, "id">;

/** The last day of a range only counts when it comes after the first. */
const validEnd = (date: string | null, endDate: string | null) =>
  date !== null && endDate !== null && endDate > date ? endDate : null;

function eventKey(event: Pick<ExtractedEvent, "kind" | "sequence" | "title">): string {
  return event.sequence === null ? `${event.kind}:${fold(event.title)}` : `${event.kind}#${event.sequence}`;
}

/** Classes, days off and calls for finals happen many times under one title: another date is another event. */
const repeats = ({ kind, title }: ExtractedEvent) => kind === "clase" || kind === "feriado" || isExamPeriod(title);

/** An empty list means the document does not say, like null. */
const knownUnits = (units: number[] | null) => (units?.length ? [...new Set(units)].sort((a, b) => a - b) : null);
const unitsText = (units: number[] | null) => knownUnits(units)?.join(", ") ?? "";

/** What `incoming` adds to `known`, once each, accents and case aside. */
function newTexts(known: string[], incoming: string[]): string[] {
  const seen = new Set(known.map(fold));
  return incoming.filter((text) => !seen.has(fold(text)) && seen.add(fold(text)));
}

function withOrigin(origins: Origin[], origin: Origin): Origin[] {
  return origins.some((o) => o.documentId === origin.documentId) ? origins : [...origins, origin];
}

function outsideTerm(date: string | null, subject: Subject): boolean {
  return date !== null && isOutsideTerm(date, subject.term);
}

/** Units are keyed by number. */
function mergeUnits(subject: Subject, extraction: Extraction, doc: SourceDoc, addConflict: (c: NewConflict) => void) {
  const units: StoredUnit[] = subject.units.map((u) => ({ ...u }));
  const origin: Origin = { documentId: doc.id, page: null };
  for (const incoming of extraction.units) {
    const current = units.find((u) => u.number === incoming.number);
    if (!current) {
      units.push({ ...incoming, topics: newTexts([], incoming.topics), origins: [origin], editedByHand: false });
      continue;
    }
    if (current.title.trim() === "") current.title = incoming.title;
    else if (fold(current.title) !== fold(incoming.title)) {
      addConflict({
        target: { type: "unit", number: current.number },
        field: "title",
        current: current.title,
        incoming: incoming.title,
        incomingEnd: null,
        incomingOrigin: origin,
      });
    }
    current.topics = [...current.topics, ...newTexts(current.topics, incoming.topics)];
    current.hours ??= incoming.hours;
    current.origins = withOrigin(current.origins, origin);
  }
  return units.sort((a, b) => a.number - b.number);
}

/** Fills in what a stored event lacks from the same event in another document. Returns true when it gains its date. */
function fillEvent(
  current: StoredEvent,
  incoming: ExtractedEvent,
  subject: Subject,
  addConflict: (c: Pick<Conflict, "field" | "current" | "incoming" | "incomingEnd">) => void,
): boolean {
  const incomingEnd = validEnd(incoming.date, incoming.endDate);
  const gainsDate = current.date === null && incoming.date !== null;
  if (gainsDate) {
    current.date = incoming.date;
    current.endDate = incomingEnd;
    current.originalText = incoming.originalText;
    current.yearInferred = incoming.yearInferred;
    current.outsideTerm = outsideTerm(incoming.date, subject);
  } else if (current.date === incoming.date) {
    // Conflicts compare the first day only; a last day the event lacked is simply added.
    current.endDate ??= incomingEnd;
  } else if (current.date !== null && incoming.date !== null) {
    addConflict({ field: "date", current: current.date, incoming: incoming.date, incomingEnd });
  }

  const units = knownUnits(incoming.units);
  if (knownUnits(current.units) === null) current.units = units;
  else if (units !== null && unitsText(current.units) !== unitsText(units))
    addConflict({ field: "units", current: unitsText(current.units), incoming: unitsText(units), incomingEnd: null });
  current.modality ??= incoming.modality;
  return gainsDate;
}

/** Events are keyed by kind and number, or by title when they have none. Also returns the kinds that got a date. */
function mergeEvents(
  subject: Subject,
  extraction: Extraction,
  doc: SourceDoc,
  newId: () => string,
  addConflict: (c: NewConflict) => void,
) {
  const events: StoredEvent[] = subject.events.map((e) => ({ ...e }));
  const datedKinds: ExtractedEvent["kind"][] = [];
  const sameDay = (incoming: ExtractedEvent) =>
    events.find((e) => e.date === incoming.date && eventKey(e) === eventKey(incoming));
  // Events this document already matched: a second row with the same key (a schedule's many "Entrega"
  // rows) is another event, not a disagreement with the first. Rows that agree on the date go first,
  // so a row that moved cannot take their event.
  const matched = new Set(extraction.events.flatMap((incoming) => sameDay(incoming)?.id ?? []));

  for (const incoming of extraction.events) {
    const origin: Origin = { documentId: doc.id, page: incoming.page };
    const current =
      sameDay(incoming) ??
      events.find(
        (e) =>
          !matched.has(e.id) &&
          eventKey(e) === eventKey(incoming) &&
          (!repeats(incoming) || e.date === null || incoming.date === null),
      );
    if (!current) {
      const id = newId();
      matched.add(id);
      events.push({
        ...incoming,
        endDate: validEnd(incoming.date, incoming.endDate),
        units: knownUnits(incoming.units),
        id,
        origins: [origin],
        editedByHand: false,
        outsideTerm: outsideTerm(incoming.date, subject),
      });
      if (incoming.date !== null) datedKinds.push(incoming.kind);
      continue;
    }
    matched.add(current.id);
    current.origins = withOrigin(current.origins, origin);
    const gainedDate = fillEvent(current, incoming, subject, (conflict) =>
      addConflict({ ...conflict, target: { type: "event", eventId: current.id }, incomingOrigin: origin }),
    );
    if (gainedDate) datedKinds.push(current.kind);
  }
  return { events, datedKinds };
}

/** Pending items from earlier documents shrink as dated events arrive. */
function mergePending(
  subject: Subject,
  extraction: Extraction,
  doc: SourceDoc,
  newId: () => string,
  datedKinds: ExtractedEvent["kind"][],
) {
  let pending: Pending[] = subject.pending.map((p) => ({ ...p }));
  for (const kind of datedKinds) {
    const match = pending.find((p) => p.kind === kind);
    if (!match) continue;
    if (match.count !== null && match.count > 1) match.count -= 1;
    else pending = pending.filter((p) => p !== match);
  }
  const origin: Origin = { documentId: doc.id, page: null };
  for (const incoming of extraction.pending) {
    const current = pending.find((p) => p.kind === incoming.kind && fold(p.description) === fold(incoming.description));
    if (current) current.origins = withOrigin(current.origins, origin);
    else pending.push({ ...incoming, id: newId(), origins: [origin] });
  }
  return pending;
}

export function mergeExtraction(
  subject: Subject,
  extraction: Extraction,
  doc: SourceDoc,
  newId: () => string,
): Subject {
  const conflicts = [...subject.conflicts];
  const addConflict = (conflict: NewConflict) => {
    const exists = conflicts.some((c) => sameField(c, conflict) && c.incoming === conflict.incoming);
    if (!exists) conflicts.push({ id: newId(), ...conflict });
  };

  const units = mergeUnits(subject, extraction, doc, addConflict);
  const { events, datedKinds } = mergeEvents(subject, extraction, doc, newId, addConflict);
  const pending = mergePending(subject, extraction, doc, newId, datedKinds);
  const passingRules = [...subject.passingRules, ...newTexts(subject.passingRules, extraction.passingRules)];
  const documents = subject.documents.some((d) => d.id === doc.id) ? subject.documents : [...subject.documents, doc];
  return { ...subject, documents, units, events, pending, conflicts, passingRules };
}

function sameField(a: Pick<Conflict, "target" | "field">, b: Pick<Conflict, "target" | "field">): boolean {
  return a.field === b.field && JSON.stringify(a.target) === JSON.stringify(b.target);
}

/** The value a conflict is about, as the subject has it now. Undefined when its event or unit is gone. */
function currentValue({ events, units }: Subject, { target, field }: Conflict): string | undefined {
  if (target.type === "unit") return units.find((u) => u.number === target.number)?.title;
  const event = events.find((e) => e.id === target.eventId);
  if (!event) return undefined;
  if (field === "date") return event.date ?? "";
  return field === "units" ? unitsText(event.units) : event.title;
}

/** After a change, open conflicts compare with the new value, and one that now agrees is settled. */
function refreshConflicts(subject: Subject): Subject {
  const conflicts = subject.conflicts.flatMap((conflict) => {
    const current = currentValue(subject, conflict);
    return current === undefined || current === conflict.incoming ? [] : [{ ...conflict, current }];
  });
  return { ...subject, conflicts };
}

export function resolveConflict(subject: Subject, conflictId: string, choice: "current" | "incoming"): Subject {
  const conflict = subject.conflicts.find((c) => c.id === conflictId);
  if (!conflict) return subject;
  const conflicts = subject.conflicts.filter((c) => c.id !== conflictId);
  if (choice === "current") return { ...subject, conflicts };

  const { target, field, incoming, incomingEnd, incomingOrigin } = conflict;
  if (target.type === "unit") {
    const units = subject.units.map((u) =>
      u.number === target.number ? { ...u, title: incoming, origins: withOrigin(u.origins, incomingOrigin) } : u,
    );
    return refreshConflicts({ ...subject, units, conflicts });
  }

  const events = subject.events.map((e) => {
    if (e.id !== target.eventId) return e;
    const origins = withOrigin(e.origins, incomingOrigin);
    if (field === "date")
      return {
        ...e,
        date: incoming,
        endDate: validEnd(incoming, incomingEnd),
        yearInferred: false,
        outsideTerm: outsideTerm(incoming, subject),
        origins,
      };
    if (field === "units") return { ...e, units: incoming === "" ? null : incoming.split(", ").map(Number), origins };
    return { ...e, title: incoming, origins };
  });
  return refreshConflicts({ ...subject, events, conflicts });
}

export function updateEvent(subject: Subject, eventId: string, patch: EventPatch): Subject {
  const events = subject.events.map((e) => {
    if (e.id !== eventId) return e;
    const next = { ...e, ...patch, editedByHand: true };
    next.endDate = validEnd(next.date, next.endDate);
    if (patch.date !== undefined) {
      next.yearInferred = false;
      next.outsideTerm = outsideTerm(patch.date, subject);
    }
    return next;
  });
  return refreshConflicts({ ...subject, events });
}
