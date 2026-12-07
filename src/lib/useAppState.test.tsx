import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { MemoryStorage } from "@/test/memoryStorage";
import { createAppStore } from "./storage";
import { AppStoreProvider, useAppState } from "./useAppState";

test("components see changes made through the hook", () => {
  const store = createAppStore(new MemoryStorage(), () => "s1");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppStoreProvider store={store}>{children}</AppStoreProvider>
  );
  const { result } = renderHook(() => useAppState(), { wrapper });

  expect(result.current.state.subjects).toEqual([]);
  act(() => {
    result.current.createSubject("Sistemas Operativos", { year: 2026, number: 2 });
  });
  expect(result.current.state.subjects.map((s) => s.name)).toEqual(["Sistemas Operativos"]);
  expect(result.current.warning).toBeNull();
});
