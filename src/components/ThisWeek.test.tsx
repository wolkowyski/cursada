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

test("an evaluation tomorrow reads as tomorrow", () => {
  render(<ThisWeek subjects={[basesDeDatos]} today="2026-05-10" />);
  expect(screen.getByRole("article", { name: /Bases de Datos/ })).toHaveTextContent("1er parcial mañana");
});

test("with nothing in the next three weeks it invites loading documents", () => {
  render(<ThisWeek subjects={[basesDeDatos]} today="2026-06-01" />);
  expect(screen.getByText(/No hay evaluaciones en las próximas tres semanas/)).toBeInTheDocument();
});
