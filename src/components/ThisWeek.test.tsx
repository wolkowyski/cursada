import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { makeEvent, makeSubject, makeUnit } from "@/test/factories";
import { ThisWeek } from "./ThisWeek";

const basesDeDatos = makeSubject("bd", "Bases de Datos", {
  units: [makeUnit(1, "Introducción", ["Conceptos"]), makeUnit(2, "Modelo relacional", ["Álgebra relacional"])],
  events: [makeEvent("p1", { date: "2026-05-11", units: [1, 2] })],
});

test("names the next evaluation, how far it is and what it covers", () => {
  render(<ThisWeek subjects={[basesDeDatos]} today="2026-05-04" />);
  const focus = screen.getByRole("article", { name: /Bases de Datos/ });
  expect(focus).toHaveTextContent("1er parcial en 7 días (lun 11/05)");
  const units = within(focus).getByRole("list", { name: "Unidades que entran" });
  expect(units).toHaveTextContent("Unidad 1: Introducción");
  expect(units).toHaveTextContent("Álgebra relacional");
});

test("says when nobody knows yet which units an evaluation covers", () => {
  const unknown = makeSubject("so", "Sistemas Operativos", { events: [makeEvent("p1", { date: "2026-05-11" })] });
  render(<ThisWeek subjects={[unknown]} today="2026-05-04" />);
  expect(screen.getByText("Todavía no se sabe qué unidades entran.")).toBeInTheDocument();
});

test("a range that already started reads as under way until its last day", () => {
  const so = makeSubject("so", "Sistemas Operativos", {
    events: [makeEvent("wk", { title: "Semana de parciales", date: "2026-09-08", endDate: "2026-09-12" })],
  });
  render(<ThisWeek subjects={[so]} today="2026-09-10" />);
  expect(screen.getByRole("article", { name: /Sistemas Operativos/ })).toHaveTextContent(
    "Semana de parciales en curso, hasta sáb 12/09",
  );
});

test("a range that has not started shows both days", () => {
  const so = makeSubject("so", "Sistemas Operativos", {
    events: [makeEvent("wk", { title: "Semana de parciales", date: "2026-09-08", endDate: "2026-09-12" })],
  });
  render(<ThisWeek subjects={[so]} today="2026-09-05" />);
  expect(screen.getByRole("article", { name: /Sistemas Operativos/ })).toHaveTextContent(
    "Semana de parciales en 3 días (mar 08/09 al sáb 12/09)",
  );
});

test("a call for finals coming up shows a note, not a countdown", () => {
  const so = makeSubject("so", "Sistemas Operativos", {
    events: [
      makeEvent("ll", {
        kind: "otro",
        title: "Exámenes finales, 4.º llamado",
        sequence: null,
        date: "2026-09-08",
        endDate: "2026-09-12",
      }),
    ],
  });
  render(<ThisWeek subjects={[so]} today="2026-09-01" />);
  const note = screen.getByRole("note", { name: "Mesa de exámenes" });
  expect(note).toHaveTextContent("mar 08/09 al sáb 12/09");
  expect(note).toHaveTextContent("suele no haber clases");
  expect(note).toHaveTextContent("anotate unos días antes");
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
});

test("a call for finals under way says until when", () => {
  const so = makeSubject("so", "Sistemas Operativos", {
    events: [
      makeEvent("ll", {
        kind: "otro",
        title: "Mesa de exámenes",
        sequence: null,
        date: "2026-09-08",
        endDate: "2026-09-12",
      }),
    ],
  });
  render(<ThisWeek subjects={[so]} today="2026-09-10" />);
  expect(screen.getByRole("note", { name: "Mesa de exámenes" })).toHaveTextContent("en curso, hasta sáb 12/09");
});

test("an evaluation tomorrow reads as tomorrow", () => {
  render(<ThisWeek subjects={[basesDeDatos]} today="2026-05-10" />);
  expect(screen.getByRole("article", { name: /Bases de Datos/ })).toHaveTextContent("1er parcial mañana");
});

test("with nothing in the next three weeks it invites loading documents", () => {
  render(<ThisWeek subjects={[basesDeDatos]} today="2026-06-01" />);
  expect(screen.getByText(/No hay evaluaciones en las próximas tres semanas/)).toBeInTheDocument();
});
