import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createAppStore, STORAGE_KEY } from "@/lib/storage";
import { AppStoreProvider } from "@/lib/useAppState";
import { MemoryStorage } from "@/test/memoryStorage";
import { StorageWarning } from "./StorageWarning";

function renderWith(storage: Storage | null) {
  const store = createAppStore(storage, () => "id");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppStoreProvider store={store}>{children}</AppStoreProvider>
  );
  render(<StorageWarning />, { wrapper });
  return store;
}

test("says nothing when storage works", () => {
  renderWith(new MemoryStorage());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("warns that nothing will be kept when the browser blocks storage", () => {
  renderWith(null);
  expect(screen.getByRole("alert")).toHaveTextContent("Este navegador no deja guardar datos");
});

test("tells the student unreadable data was set aside, not deleted", () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, "{not json");
  renderWith(storage);
  expect(screen.getByRole("alert")).toHaveTextContent("guardamos una copia aparte");
});

test("warns when a save fails, for example with storage full", () => {
  const storage = new MemoryStorage();
  const store = createAppStore(storage, () => "id");
  storage.failWrites = true;
  store.createSubject("Física", { year: 2026, number: 1 });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppStoreProvider store={store}>{children}</AppStoreProvider>
  );
  render(<StorageWarning />, { wrapper });
  expect(screen.getByRole("alert")).toHaveTextContent("No pudimos guardar el último cambio");
});
