import { mergeExtraction, resolveConflict, updateEvent } from "./merge";
import { AppStateSchema, type AppState, type Extraction, type SourceDoc, type Subject, type Term } from "./schema";

/*
  Everything the student loads lives in localStorage under one versioned key. A storage that is
  missing, full or holding something unreadable must never cost the student their data: the app
  keeps working in memory, says so, and copies unreadable data aside instead of deleting it.
*/

export const STORAGE_KEY = "cursada:v1";
export type StorageWarning = "unavailable" | "corrupt" | "save_failed" | null;

const emptyState = (): AppState => ({ version: 1, subjects: [] });

export function loadState(
  storage: Storage | null,
  now: () => number = Date.now,
): { state: AppState; warning: StorageWarning } {
  if (!storage) return { state: emptyState(), warning: "unavailable" };
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: emptyState(), warning: "unavailable" };
  }
  if (raw === null) return { state: emptyState(), warning: null };

  try {
    const parsed = AppStateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { state: parsed.data, warning: null };
  } catch {
    // Not JSON: handled below like data that fails the schema.
  }
  try {
    storage.setItem(`cursada:corrupt:${now()}`, raw);
  } catch {
    // Nowhere to keep it; the original key is left untouched until the next successful save.
  }
  return { state: emptyState(), warning: "corrupt" };
}

export function saveState(storage: Storage | null, state: AppState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

/** Throws when the text is not a valid Cursada backup. */
export function importState(json: string): AppState {
  return AppStateSchema.parse(JSON.parse(json));
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "6 unidades, 9 eventos": what a document added, shown next to it. */
export function summarize(extraction: Extraction): string {
  const parts = [
    extraction.units.length > 0 && plural(extraction.units.length, "unidad", "unidades"),
    extraction.events.length > 0 && plural(extraction.events.length, "evento", "eventos"),
    extraction.pending.length > 0 && plural(extraction.pending.length, "pendiente", "pendientes"),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Sin datos nuevos";
}

export type AppSnapshot = { state: AppState; warning: StorageWarning };
type EventPatch = Parameters<typeof updateEvent>[2];

export function createAppStore(storage: Storage | null, newId: () => string, now: () => Date = () => new Date()) {
  let snapshot: AppSnapshot = loadState(storage);
  const listeners = new Set<() => void>();

  const commit = (state: AppState) => {
    const saved = saveState(storage, state);
    const warning = saved
      ? snapshot.warning === "save_failed"
        ? null
        : snapshot.warning
      : storage
        ? "save_failed"
        : "unavailable";
    snapshot = { state, warning };
    listeners.forEach((listener) => listener());
  };

  const updateSubject = (subjectId: string, change: (subject: Subject) => Subject) =>
    commit({
      ...snapshot.state,
      subjects: snapshot.state.subjects.map((s) => (s.id === subjectId ? change(s) : s)),
    });

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,

    createSubject(name: string, term: Term): string {
      const id = newId();
      const subject: Subject = {
        id,
        name,
        term,
        documents: [],
        units: [],
        events: [],
        pending: [],
        conflicts: [],
        passingRules: [],
        isExample: false,
      };
      commit({ ...snapshot.state, subjects: [...snapshot.state.subjects, subject] });
      return id;
    },
    deleteSubject(subjectId: string) {
      commit({ ...snapshot.state, subjects: snapshot.state.subjects.filter((s) => s.id !== subjectId) });
    },
    addExtraction(subjectId: string, extraction: Extraction, file: Pick<SourceDoc, "fileName" | "kind">) {
      const doc: SourceDoc = { id: newId(), ...file, addedAt: now().toISOString(), summary: summarize(extraction) };
      updateSubject(subjectId, (s) => mergeExtraction(s, extraction, doc, newId));
    },
    updateEvent(subjectId: string, eventId: string, patch: EventPatch) {
      updateSubject(subjectId, (s) => updateEvent(s, eventId, patch));
    },
    resolveConflict(subjectId: string, conflictId: string, choice: "current" | "incoming") {
      updateSubject(subjectId, (s) => resolveConflict(s, conflictId, choice));
    },
    /** Replaces any previously loaded examples; the student's own subjects stay. */
    loadExamples(examples: Subject[]) {
      const own = snapshot.state.subjects.filter((s) => !s.isExample);
      commit({ ...snapshot.state, subjects: [...own, ...examples] });
    },
    replaceState(state: AppState) {
      commit(state);
    },
  };
}

export type AppStore = ReturnType<typeof createAppStore>;
