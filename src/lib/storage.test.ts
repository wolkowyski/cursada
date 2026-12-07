import { describe, expect, test } from "vitest";
import { MemoryStorage } from "@/test/memoryStorage";
import type { AppState, Extraction } from "./schema";
import { createAppStore, exportState, importState, loadState, saveState, STORAGE_KEY } from "./storage";

const state: AppState = {
  version: 1,
  subjects: [
    {
      id: "bd",
      name: "Bases de Datos",
      term: { year: 2026, number: 1 },
      documents: [],
      units: [],
      events: [],
      pending: [],
      conflicts: [],
      passingRules: [],
      isExample: false,
    },
  ],
};

describe("loadState and saveState", () => {
  test("a saved state loads back the same", () => {
    const storage = new MemoryStorage();
    expect(saveState(storage, state)).toBe(true);
    expect(loadState(storage)).toEqual({ state, warning: null });
  });

  test("nothing saved yet gives an empty state without a warning", () => {
    expect(loadState(new MemoryStorage())).toEqual({ state: { version: 1, subjects: [] }, warning: null });
  });

  test("a storage that refuses writes makes saveState return false instead of throwing", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    expect(saveState(storage, state)).toBe(false);
  });

  test("corrupt data gives an empty state and is kept aside, not deleted", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, "{not json");
    const result = loadState(storage, () => 1234);
    expect(result).toEqual({ state: { version: 1, subjects: [] }, warning: "corrupt" });
    expect(storage.getItem("cursada:corrupt:1234")).toBe("{not json");
  });

  test("data that fails the schema counts as corrupt too", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, subjects: [{ id: 1 }] }));
    expect(loadState(storage).warning).toBe("corrupt");
  });

  test("no storage at all (private mode, blocked) is reported as unavailable", () => {
    expect(loadState(null)).toEqual({ state: { version: 1, subjects: [] }, warning: "unavailable" });
  });
});

describe("exportState and importState", () => {
  test("an export imports back the same", () => {
    expect(importState(exportState(state))).toEqual(state);
  });

  test("a backup from another version is rejected", () => {
    expect(() => importState(JSON.stringify({ version: 2, subjects: [] }))).toThrow();
  });

  test("something that is not JSON is rejected", () => {
    expect(() => importState("hola")).toThrow();
  });
});

describe("createAppStore", () => {
  const extraction: Extraction = {
    subjectName: "Bases de Datos",
    units: [{ number: 1, title: "Introducción", topics: [], hours: null }],
    events: [],
    pending: [],
    passingRules: [],
  };

  function makeStore(storage: MemoryStorage | null) {
    let n = 0;
    return createAppStore(storage, () => `id${++n}`);
  }

  test("creating a subject and adding an extraction is saved", () => {
    const storage = new MemoryStorage();
    const store = makeStore(storage);
    const id = store.createSubject("Bases de Datos", { year: 2026, number: 1 });
    store.addExtraction(id, extraction, { fileName: "planificacion.pdf", kind: "pdf" });

    const saved = loadState(storage).state;
    expect(saved.subjects[0]?.units).toHaveLength(1);
    expect(saved.subjects[0]?.documents[0]).toMatchObject({ fileName: "planificacion.pdf", summary: "1 unidad" });
  });

  test("keeps working in memory when saving fails, and says so", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    const store = makeStore(storage);
    store.createSubject("Bases de Datos", { year: 2026, number: 1 });
    expect(store.getSnapshot().state.subjects).toHaveLength(1);
    expect(store.getSnapshot().warning).toBe("save_failed");
  });

  test("notifies subscribers on every change", () => {
    const store = makeStore(new MemoryStorage());
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    const id = store.createSubject("Bases de Datos", { year: 2026, number: 1 });
    store.deleteSubject(id);
    unsubscribe();
    expect(calls).toBe(2);
    expect(store.getSnapshot().state.subjects).toEqual([]);
  });

  test("loading examples replaces only previous examples", () => {
    const store = makeStore(new MemoryStorage());
    store.createSubject("Mía", { year: 2026, number: 2 });
    const example = { ...state.subjects[0]!, id: "ex", isExample: true };
    store.loadExamples([example]);
    store.loadExamples([example]);
    expect(store.getSnapshot().state.subjects.map((s) => s.name)).toEqual(["Mía", "Bases de Datos"]);
  });
});
