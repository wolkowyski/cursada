import { z } from "zod/mini";

// zod/mini rather than the full zod: these schemas validate saved data on every page load, and the
// full library is not tree-shakable, so it added ~32 KB to the first download of every page.

export const EVENT_KINDS = [
  "parcial",
  "recuperatorio",
  "entrega_tp",
  "laboratorio",
  "final",
  "feriado",
  "clase",
  "otro",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** Kinds that count as something to study for in the "this week" view. */
export const EVALUATION_KINDS: readonly EventKind[] = ["parcial", "recuperatorio", "entrega_tp", "final"];

// A new schema on each use: one shared instance becomes a $ref in the JSON schema sent to the API.
const isoDate = () => z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO date (YYYY-MM-DD)"));

const ExtractedUnitSchema = z.object({
  number: z.int(),
  title: z.string(),
  topics: z.array(z.string()),
  hours: z.nullable(z.number()),
});

const ExtractedEventSchema = z.object({
  kind: z.enum(EVENT_KINDS),
  title: z.string(),
  /** "1er parcial" -> 1. Null when the document does not number it. */
  sequence: z.nullable(z.int()),
  /** Null when the document does not give a date. Never guessed. */
  date: z.nullable(isoDate()),
  /** The last day of a range ("08 al 12/09"), after `date`. Null for a single day. */
  endDate: z.nullable(isoDate()),
  /** The date exactly as the document wrote it, so a person can check it. */
  originalText: z.string(),
  /** True when the year was not written and came from the term the student picked. */
  yearInferred: z.boolean(),
  /** Unit numbers this evaluation covers, only when the document says so. */
  units: z.nullable(z.array(z.int())),
  modality: z.nullable(z.string()),
  page: z.nullable(z.int()),
});

const ExtractedPendingSchema = z.object({
  kind: z.enum(EVENT_KINDS),
  description: z.string(),
  count: z.nullable(z.int()),
});

/** What the model returns. Also the structured-output schema sent to the API. */
export const ExtractionSchema = z.object({
  subjectName: z.nullable(z.string()),
  units: z.array(ExtractedUnitSchema),
  events: z.array(ExtractedEventSchema),
  pending: z.array(ExtractedPendingSchema),
  passingRules: z.array(z.string()),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

const OriginSchema = z.object({ documentId: z.string(), page: z.nullable(z.int()) });
export type Origin = z.infer<typeof OriginSchema>;

const TermSchema = z.object({
  year: z.int(),
  number: z.union([z.literal(1), z.literal(2), z.literal("anual")]),
});
export type Term = z.infer<typeof TermSchema>;

const StoredEventSchema = z.extend(ExtractedEventSchema, {
  // Events saved before ranges existed have no endDate: they were single days.
  endDate: z._default(z.nullable(isoDate()), null),
  id: z.string(),
  origins: z.array(OriginSchema),
  editedByHand: z.boolean(),
  outsideTerm: z.boolean(),
});
export type StoredEvent = z.infer<typeof StoredEventSchema>;

const StoredUnitSchema = z.extend(ExtractedUnitSchema, {
  origins: z.array(OriginSchema),
  editedByHand: z.boolean(),
});
export type StoredUnit = z.infer<typeof StoredUnitSchema>;

const PendingSchema = z.extend(ExtractedPendingSchema, { id: z.string(), origins: z.array(OriginSchema) });
export type Pending = z.infer<typeof PendingSchema>;

const ConflictSchema = z.object({
  id: z.string(),
  target: z.discriminatedUnion("type", [
    z.object({ type: z.literal("event"), eventId: z.string() }),
    z.object({ type: z.literal("unit"), number: z.int() }),
  ]),
  field: z.enum(["date", "title", "units"]),
  current: z.string(),
  incoming: z.string(),
  /** The last day of an incoming range. Conflicts saved before it existed have none. */
  incomingEnd: z._default(z.nullable(isoDate()), null),
  incomingOrigin: OriginSchema,
});
export type Conflict = z.infer<typeof ConflictSchema>;

const SourceDocSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  kind: z.enum(["pdf", "image", "text"]),
  addedAt: z.string(),
  summary: z.string(),
});
export type SourceDoc = z.infer<typeof SourceDocSchema>;

const SubjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  term: TermSchema,
  documents: z.array(SourceDocSchema),
  units: z.array(StoredUnitSchema),
  events: z.array(StoredEventSchema),
  pending: z.array(PendingSchema),
  conflicts: z.array(ConflictSchema),
  passingRules: z.array(z.string()),
  /** True for the bundled examples, which turn on the demo date control. */
  isExample: z.boolean(),
});
export type Subject = z.infer<typeof SubjectSchema>;

/** Validates stored state and imported backups. */
export const AppStateSchema = z.object({ version: z.literal(1), subjects: z.array(SubjectSchema) });
export type AppState = z.infer<typeof AppStateSchema>;
