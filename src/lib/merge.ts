import { isOutsideTerm } from "./dates";
import type { Conflict, Extraction, Origin, Pending, SourceDoc, StoredEvent, StoredUnit, Subject } from "./schema";

/*
  Documents for one subject arrive weeks apart and overlap. Merging is idempotent (the same
  document twice changes nothing), fills gaps silently, and never overwrites a value it already
  has: a disagreement becomes a Conflict that the student resolves.
*/

type ExtractedEvent = Extraction["events"][number];
type EventPatch = Partial<Pick<StoredEvent, "date" | "endDate" | "title" | "units" | "kind">>;

/** The last day of a range only counts when it comes after the first. */
const validEnd = (date: string | null, endDate: string | null) =>
  date !== null && endDate !== null && endDate > date ? endDate : null;

/** Lowercase, no accents, single spaces: "  1er  Parcial " and "1er parcial" match. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function eventKey(event: Pick<ExtractedEvent, "kind" | "sequence" | "title">): string {
  return event.sequence === null ? `${event.kind}:${normalize(event.title)}` : `${event.kind}#${event.sequence}`;
}

function unitsText(units: number[] | null): string {
  return units === null ? "" : units.join(", ");
}

function withOrigin(origins: Origin[], origin: Origin): Origin[] {
  return origins.some((o) => o.documentId === origin.documentId) ? origins : [...origins, origin];
}

function outsideTerm(date: string | null, subject: Subject): boolean {
  return date !== null && isOutsideTerm(date, subject.term);
}

export function mergeExtraction(
  subject: Subject,
  extraction: Extraction,
  doc: SourceDoc,
  newId: () => string,
): Subject {
  const conflicts = [...subject.conflicts];
  const addConflict = (conflict: Omit<Conflict, "id">) => {
    const exists = conflicts.some(
      (c) =>
        JSON.stringify(c.target) === JSON.stringify(conflict.target) &&
        c.field === conflict.field &&
        c.incoming === conflict.incoming,
    );
    if (!exists) conflicts.push({ id: newId(), ...conflict });
  };

  // Units, keyed by number.
  const units: StoredUnit[] = subject.units.map((u) => ({ ...u }));
  for (const incoming of extraction.units) {
    const origin: Origin = { documentId: doc.id, page: null };
    const current = units.find((u) => u.number === incoming.number);
    if (!current) {
      units.push({ ...incoming, origins: [origin], editedByHand: false });
      continue;
    }
    if (current.title.trim() === "") current.title = incoming.title;
    else if (normalize(current.title) !== normalize(incoming.title)) {
      addConflict({
        target: { type: "unit", number: current.number },
        field: "title",
        current: current.title,
        incoming: incoming.title,
        incomingOrigin: origin,
      });
    }
    const known = new Set(current.topics.map(normalize));
    current.topics = [...current.topics, ...incoming.topics.filter((t) => !known.has(normalize(t)))];
    current.hours ??= incoming.hours;
    current.origins = withOrigin(current.origins, origin);
  }
  units.sort((a, b) => a.number - b.number);

  // Events, keyed by kind + sequence (or title). Count the ones that gain a date here.
  const events: StoredEvent[] = subject.events.map((e) => ({ ...e }));
  const newlyDatedKinds: ExtractedEvent["kind"][] = [];
  // Events this document already matched: a second row of the same document with the same key (a
  // schedule's many "Clase" rows) is another event, not a disagreement with the first.
  const matched = new Set<string>();
  for (const incoming of extraction.events) {
    const origin: Origin = { documentId: doc.id, page: incoming.page };
    const candidates = events.filter((e) => eventKey(e) === eventKey(incoming));
    const current = candidates.find((e) => e.date === incoming.date) ?? candidates.find((e) => !matched.has(e.id));
    if (current) matched.add(current.id);
    if (!current) {
      const id = newId();
      matched.add(id);
      events.push({
        ...incoming,
        endDate: validEnd(incoming.date, incoming.endDate),
        id,
        origins: [origin],
        editedByHand: false,
        outsideTerm: outsideTerm(incoming.date, subject),
      });
      if (incoming.date !== null) newlyDatedKinds.push(incoming.kind);
      continue;
    }
    current.origins = withOrigin(current.origins, origin);

    if (incoming.date !== null) {
      if (current.date === null) {
        current.date = incoming.date;
        current.endDate = validEnd(incoming.date, incoming.endDate);
        current.originalText = incoming.originalText;
        current.yearInferred = incoming.yearInferred;
        current.outsideTerm = outsideTerm(incoming.date, subject);
        newlyDatedKinds.push(current.kind);
      } else if (current.date === incoming.date) {
        // Conflicts compare the first day only; a last day the event lacked is simply added.
        current.endDate ??= validEnd(incoming.date, incoming.endDate);
      } else {
        addConflict({
          target: { type: "event", eventId: current.id },
          field: "date",
          current: current.date,
          incoming: incoming.date,
          incomingOrigin: origin,
        });
      }
    }

    if (incoming.units !== null) {
      if (current.units === null) current.units = incoming.units;
      else if (unitsText(current.units) !== unitsText(incoming.units)) {
        addConflict({
          target: { type: "event", eventId: current.id },
          field: "units",
          current: unitsText(current.units),
          incoming: unitsText(incoming.units),
          incomingOrigin: origin,
        });
      }
    }
    current.modality ??= incoming.modality;
  }

  // Pending items from earlier documents shrink as dated events arrive.
  let pending: Pending[] = subject.pending.map((p) => ({ ...p }));
  for (const kind of newlyDatedKinds) {
    const match = pending.find((p) => p.kind === kind);
    if (!match) continue;
    if (match.count !== null && match.count > 1) match.count -= 1;
    else pending = pending.filter((p) => p !== match);
  }
  for (const incoming of extraction.pending) {
    const origin: Origin = { documentId: doc.id, page: null };
    const current = pending.find(
      (p) => p.kind === incoming.kind && normalize(p.description) === normalize(incoming.description),
    );
    if (current) current.origins = withOrigin(current.origins, origin);
    else pending.push({ ...incoming, id: newId(), origins: [origin] });
  }

  const knownRules = new Set(subject.passingRules.map(normalize));
  const passingRules = [
    ...subject.passingRules,
    ...extraction.passingRules.filter((r) => !knownRules.has(normalize(r))),
  ];

  const documents = subject.documents.some((d) => d.id === doc.id) ? subject.documents : [...subject.documents, doc];

  return { ...subject, documents, units, events, pending, conflicts, passingRules };
}

export function resolveConflict(subject: Subject, conflictId: string, choice: "current" | "incoming"): Subject {
  const conflict = subject.conflicts.find((c) => c.id === conflictId);
  if (!conflict) return subject;
  const conflicts = subject.conflicts.filter((c) => c.id !== conflictId);
  if (choice === "current") return { ...subject, conflicts };

  const { target, field, incoming, incomingOrigin } = conflict;
  if (target.type === "unit") {
    const units = subject.units.map((u) =>
      u.number === target.number ? { ...u, title: incoming, origins: withOrigin(u.origins, incomingOrigin) } : u,
    );
    return { ...subject, units, conflicts };
  }

  const events = subject.events.map((e) => {
    if (e.id !== target.eventId) return e;
    const origins = withOrigin(e.origins, incomingOrigin);
    if (field === "date")
      return {
        ...e,
        date: incoming,
        endDate: validEnd(incoming, e.endDate),
        yearInferred: false,
        outsideTerm: outsideTerm(incoming, subject),
        origins,
      };
    if (field === "units") return { ...e, units: incoming === "" ? null : incoming.split(", ").map(Number), origins };
    return { ...e, title: incoming, origins };
  });
  return { ...subject, events, conflicts };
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
  return { ...subject, events };
}
