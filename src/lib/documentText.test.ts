import { describe, expect, test } from "vitest";
import { chunkPages, dateBlocks } from "./documentText";

describe("chunkPages", () => {
  test("keeps pages together while they fit", () => {
    expect(chunkPages(["aaa", "bbb", "ccc"], 8)).toEqual(["aaa\n\nbbb", "ccc"]);
  });

  test("cuts a single page longer than the budget", () => {
    expect(chunkPages(["abcdefghij"], 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  test("drops empty pages", () => {
    expect(chunkPages(["", "  ", "x"], 10)).toEqual(["x"]);
  });
});

describe("dateBlocks", () => {
  test("keeps each line with a date and the lines under it, until the next date", () => {
    const pages = [
      "Cronograma\nTodos 11/05/2026 / 1°P-\n8\n1° Examen Parcial-Unid I, II y\nIII RA1\nTodos 14/05/2026 / 13-8 Unidad IV",
    ];
    expect(dateBlocks(pages)).toEqual([
      "Todos 11/05/2026 / 1°P- 8 1° Examen Parcial-Unid I, II y III RA1",
      "Todos 14/05/2026 / 13-8 Unidad IV",
    ]);
  });

  test("joins a date range split over two lines", () => {
    expect(dateBlocks(["Viernes 23/10 -\nSábado 24/10\nClase 19\n1er Parcial Globalizador"])).toEqual([
      "Viernes 23/10 - Sábado 24/10 Clase 19 1er Parcial Globalizador",
    ]);
  });

  test("finds dates written with the month's name and skips numbers that are not dates", () => {
    expect(dateBlocks(["Aula 2.1\nRA 1-2 y 3\nEntrega del TP el 3 de junio"])).toEqual([
      "Entrega del TP el 3 de junio",
    ]);
  });

  test("stops a block after a few lines", () => {
    const block = dateBlocks([["Martes 06/10", ...Array.from({ length: 20 }, (_, i) => `línea ${i}`)].join("\n")]);
    expect(block).toHaveLength(1);
    expect(block[0]).not.toContain("línea 10");
  });
});
