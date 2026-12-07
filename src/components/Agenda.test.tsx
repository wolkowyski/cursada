import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { makeEvent, makeSubject } from "@/test/factories";
import { Agenda } from "./Agenda";

const subjects = [
  makeSubject("bd", "Bases de Datos", {
    events: [
      makeEvent("p1", { date: "2026-05-11" }),
      makeEvent("c1", { kind: "clase", title: "Clase de SQL", sequence: null, date: "2026-05-12" }),
    ],
    pending: [{ id: "x", kind: "recuperatorio", description: "2do recuperatorio", count: 1, origins: [] }],
  }),
  makeSubject("so", "Sistemas Operativos", {
    events: [
      makeEvent("tp", { kind: "entrega_tp", title: "Entrega del TPI", sequence: null, date: "2026-05-14" }),
      makeEvent("lab", { kind: "laboratorio", title: "Laboratorio 2", sequence: 2 }),
    ],
  }),
];

test("groups events by week and hides classes until asked", async () => {
  const user = userEvent.setup();
  render(<Agenda subjects={subjects} />);
  expect(screen.getByRole("heading", { name: "Semana del lun 11/05" })).toBeInTheDocument();
  expect(screen.getByText("Entrega del TPI")).toBeInTheDocument();
  expect(screen.queryByText("Clase de SQL")).not.toBeInTheDocument();

  await user.click(screen.getByRole("checkbox", { name: "Mostrar clases" }));
  expect(screen.getByText("Clase de SQL")).toBeInTheDocument();
});

test("filters by subject", async () => {
  const user = userEvent.setup();
  render(<Agenda subjects={subjects} />);
  await user.selectOptions(screen.getByRole("combobox", { name: "Materia" }), "Sistemas Operativos");
  expect(screen.queryByText("1er parcial")).not.toBeInTheDocument();
  expect(screen.getByText("Entrega del TPI")).toBeInTheDocument();
});

test("lists undated events and pending items apart", () => {
  render(<Agenda subjects={subjects} />);
  expect(screen.getByRole("list", { name: "Sin fecha todavía" })).toHaveTextContent("Laboratorio 2");
  expect(screen.getByRole("list", { name: "Pendientes" })).toHaveTextContent("2do recuperatorio");
});

test("links each event to its subject", () => {
  render(<Agenda subjects={subjects} />);
  const links = screen.getAllByRole("link", { name: "Bases de Datos" });
  expect(links[0]).toHaveAttribute("href", "/materias/bd");
});
