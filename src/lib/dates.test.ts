import { describe, expect, test } from "vitest";
import {
  addDays,
  daysBetween,
  findDateRanges,
  formatRange,
  formatShort,
  isOutsideTerm,
  termRange,
  weekStart,
} from "./dates";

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

describe("findDateRanges", () => {
  const range = (text: string) => findDateRanges(text, 2026).map(({ start, end }) => [start, end]);

  test("an exam week with the month written once", () => {
    expect(range("08 al 12/09 – Exámenes Finales – 4to Llamado")).toEqual([["2026-09-08", "2026-09-12"]]);
  });
  test("two dates with weekdays joined by a dash", () => {
    expect(range("Viernes 23/10 - Sábado 24/10 Clase 19 1er Parcial Globalizador")).toEqual([
      ["2026-10-23", "2026-10-24"],
    ]);
  });
  test("full dates with their own year", () => {
    expect(findDateRanges("del 1/08/2025 al 31/12/2025 el Curso AWS", 2026)).toMatchObject([
      { start: "2025-08-01", end: "2025-12-31", text: "1/08/2025 al 31/12/2025" },
    ]);
  });
  test("days with the month's name written once", () => {
    expect(range("Mesas del 3 al 7 de junio")).toEqual([["2026-06-03", "2026-06-07"]]);
  });
  test("days with the month's name on both ends", () => {
    expect(range("Entrega del 3 de junio al 7 de julio")).toEqual([["2026-06-03", "2026-07-07"]]);
  });
  test("a range that crosses into the month it names", () => {
    expect(range("29 al 03/10 semana de parciales")).toEqual([["2026-09-29", "2026-10-03"]]);
  });
  test("two single dates joined by y are not a range", () => {
    expect(range("Martes 06/10 y Jueves 08/10")).toEqual([]);
  });
  test("a lone date, or one cut off by a dash, is not a range", () => {
    expect(range("Viernes 23/10 -")).toEqual([]);
    expect(range("Martes 06/10")).toEqual([]);
  });
  test("an end that is not after the start is not a range", () => {
    expect(range("12/09 al 08/09")).toEqual([]);
    expect(range("31/02 al 03/03")).toEqual([]);
  });
});

test("formatRange writes both days, or one when there is no end", () => {
  expect(formatRange("2026-09-08", "2026-09-12")).toBe("mar 08/09 al sáb 12/09");
  expect(formatRange("2026-09-08", null)).toBe("mar 08/09");
});
