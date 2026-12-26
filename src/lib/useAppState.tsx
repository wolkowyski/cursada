"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { createAppStore, type AppSnapshot, type AppStore } from "./storage";

const StoreContext = createContext<AppStore | null>(null);

/** Lets tests (or a future sync layer) supply their own store. */
export function AppStoreProvider({ store, children }: { store: AppStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Some browsers throw on access when storage is blocked.
    return null;
  }
}

let defaultStore: AppStore | null = null;
function getDefaultStore(): AppStore {
  if (!defaultStore) {
    const store = createAppStore(browserStorage(), () => crypto.randomUUID());
    if (typeof window !== "undefined") {
      // Another tab saved something, or the browser brought this page back from its history.
      window.addEventListener("storage", store.syncFromStorage);
      window.addEventListener("pageshow", store.syncFromStorage);
    }
    defaultStore = store;
  }
  return defaultStore;
}

// The server render has no saved data; the client swaps in the real snapshot after hydration.
const SERVER_SNAPSHOT: AppSnapshot = { state: { version: 1, subjects: [] }, warning: null };

export function useAppState() {
  const store = useContext(StoreContext) ?? getDefaultStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);
  return {
    ...snapshot,
    createSubject: store.createSubject,
    deleteSubject: store.deleteSubject,
    addExtraction: store.addExtraction,
    updateEvent: store.updateEvent,
    resolveConflict: store.resolveConflict,
    loadExamples: store.loadExamples,
    replaceState: store.replaceState,
  };
}
