import { describe, expect, test } from "vitest";
import { findDateRanges, findDates } from "./writtenDates";

describe("findDates", () => {
  test.each([
    ["1er parcial 11/05", "2026-05-11"],
    ["13 /03 / 2026", "2026-03-13"],
    ["Viernes 26/02/27", "2027-02-26"],
    ["11-05-2026", "2026-05-11"],
    ["11.05.2026", "2026-05-11"],
    ["1° de mayo", "2026-05-01"],
    ["1ro de Mayo", "2026-05-01"],
    ["3 de setiembre", "2026-09-03"],
    ["11 de may.", "2026-05-11"],
    ["11-may-2027", "2027-05-11"],
    ["11 DE MAYO DE 2027", "2027-05-11"],
  ])("reads %s", (text, iso) => {
    expect(findDates(text, 2026).map((d) => d.iso)).toEqual([iso]);
  });

  test.each(["Aula 2.1", "RA 1-2 y 3", "Semana 3 Mayo", "Clase 11 mar", "31/02", "Horario 08-12", "Versión 2.1.10"])(
    "does not take %s for a date",
    (text) => {
      expect(findDates(text, 2026)).toEqual([]);
    },
  );

  test("says whether the text gives the year", () => {
    expect(findDates("11/05 y 25/06/2026", 2026).map((d) => d.yearWritten)).toEqual([false, true]);
  });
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
  test("a number that belongs to the word before it does not start a range", () => {
    for (const text of ["Parcial 1 - 11/05", "TP 2 – 15/05", "T.P. N° 3 - 20/05", "Unidad 3 - 5 de junio"])
      expect(range(text), text).toEqual([]);
    expect(range("Semana de parciales 08 — 12/09")).toEqual([["2026-09-08", "2026-09-12"]]);
    expect(range("Receso 13 - 24/07")).toEqual([["2026-07-13", "2026-07-24"]]);
  });
  test("an ordinal, a short month and a short weekday", () => {
    expect(range("del 29 de abril al 1° de mayo")).toEqual([["2026-04-29", "2026-05-01"]]);
    expect(range("3 al 7 de jun.")).toEqual([["2026-06-03", "2026-06-07"]]);
    expect(range("vie. 23/10 - sáb. 24/10")).toEqual([["2026-10-23", "2026-10-24"]]);
  });
});
