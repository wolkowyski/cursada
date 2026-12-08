import { describe, expect, test } from "vitest";
import { isExamPeriod } from "./examPeriod";

describe("isExamPeriod", () => {
  test.each([
    "Exámenes finales, 4.º llamado",
    "08 al 12/09 – Exámenes Finales – 4to Llamado",
    "Mesa de exámenes de julio",
    "Mesas de examen",
    "Turno de exámenes de febrero",
    "2do llamado a examen",
  ])("reads %s as an exam period", (title) => {
    expect(isExamPeriod(title)).toBe(true);
  });

  test.each(["Examen final", "1er Parcial Globalizador", "Llamado a inscripción al cursado", "Entrega del TP final"])(
    "does not read %s as an exam period",
    (title) => {
      expect(isExamPeriod(title)).toBe(false);
    },
  );
});
