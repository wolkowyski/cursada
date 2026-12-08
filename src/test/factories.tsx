import type { ReactNode } from "react";
import type { StoredEvent, StoredUnit, Subject } from "@/lib/schema";
import { createAppStore } from "@/lib/storage";
import { AppStoreProvider } from "@/lib/useAppState";
import { MemoryStorage } from "./memoryStorage";

export function makeEvent(id: string, overrides: Partial<StoredEvent> = {}): StoredEvent {
  return {
    id,
    kind: "parcial",
    title: "1er parcial",
    sequence: 1,
    date: null,
    endDate: null,
    originalText: "",
    yearInferred: false,
    units: null,
    modality: null,
    page: null,
    origins: [],
    editedByHand: false,
    outsideTerm: false,
    ...overrides,
  };
}

export function makeUnit(number: number, title: string, topics: string[] = []): StoredUnit {
  return { number, title, topics, hours: null, origins: [], editedByHand: false };
}

export function makeSubject(id: string, name: string, overrides: Partial<Subject> = {}): Subject {
  return {
    id,
    name,
    term: { year: 2026, number: 1 },
    documents: [],
    units: [],
    events: [],
    pending: [],
    conflicts: [],
    passingRules: [],
    isExample: false,
    ...overrides,
  };
}

/** A store backed by memory, plus a wrapper that provides it to rendered components. */
export function storeWith(subjects: Subject[]) {
  let n = 0;
  const store = createAppStore(new MemoryStorage(), () => `new${++n}`);
  store.replaceState({ version: 1, subjects });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppStoreProvider store={store}>{children}</AppStoreProvider>
  );
  return { store, wrapper };
}
