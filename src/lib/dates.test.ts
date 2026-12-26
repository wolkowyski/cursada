import { describe, expect, test } from "vitest";
import { addDays, daysBetween, formatRange, formatShort, isOutsideTerm, termRange, weekStart } from "./dates";

describe("weekStart", () => {
  test("moves a Thursday back to its Monday", () => {
    expect(weekStart("2026-05-14")).toBe("2026-05-11");
  });
  test("keeps a Monday", () => {
    expect(weekStart("2026-05-11")).toBe("2026-05-11");
  });
  test("moves a Sunday back six days", () => {
    expect(weekStart("2026-05-17")).toBe("2026-05-11");
  });
});

test("addDays crosses the end of February", () => {
  expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
});

test("daysBetween counts whole days", () => {
  expect(daysBetween("2026-05-04", "2026-05-11")).toBe(7);
  expect(daysBetween("2026-05-11", "2026-05-04")).toBe(-7);
});

test("termRange of the first term", () => {
  expect(termRange({ year: 2026, number: 1 })).toEqual({ start: "2026-03-01", end: "2026-07-31" });
});

describe("isOutsideTerm", () => {
  test("a July recuperatorio of the first term is inside", () => {
    expect(isOutsideTerm("2026-07-13", { year: 2026, number: 1 })).toBe(false);
  });
  test("an October date in the first term is outside", () => {
    expect(isOutsideTerm("2026-10-23", { year: 2026, number: 1 })).toBe(true);
  });
  test("a date from another year is outside", () => {
    expect(isOutsideTerm("2025-05-11", { year: 2026, number: 1 })).toBe(true);
  });
});

test("formatShort writes the weekday and DD/MM", () => {
  expect(formatShort("2026-05-11")).toBe("lun 11/05");
  expect(formatShort("2026-05-17")).toBe("dom 17/05");
});

test("formatRange writes both days, or one when there is no end", () => {
  expect(formatRange("2026-09-08", "2026-09-12")).toBe("mar 08/09 al sáb 12/09");
  expect(formatRange("2026-09-08", null)).toBe("mar 08/09");
});
