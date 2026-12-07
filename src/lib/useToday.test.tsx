import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { todayIso } from "./dates";
import { useToday } from "./useToday";

test("gives today's date in the browser", () => {
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe(todayIso());
});
