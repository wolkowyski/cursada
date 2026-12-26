import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useToday } from "./useToday";

afterEach(() => vi.useRealTimers());

test("a page left open moves on to the next day by itself", () => {
  vi.useFakeTimers({ now: new Date(2026, 4, 4, 23, 58) });
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe("2026-05-04");
  act(() => vi.advanceTimersByTime(3 * 60_000));
  expect(result.current).toBe("2026-05-05");
});
