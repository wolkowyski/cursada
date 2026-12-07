import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { makeSubject, storeWith } from "@/test/factories";
import { SubjectList } from "./SubjectList";

test("lists subjects as links with their term", () => {
  const { wrapper } = storeWith([makeSubject("bd", "Bases de Datos")]);
  render(<SubjectList />, { wrapper });
  const link = screen.getByRole("link", { name: /Bases de Datos/ });
  expect(link).toHaveAttribute("href", "/materias/bd");
  expect(link).toHaveTextContent("1.er cuatrimestre 2026");
});

test("adds a subject with its term", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([]);
  render(<SubjectList />, { wrapper });
  await user.type(screen.getByRole("textbox", { name: "Nombre de la materia" }), "Sistemas Operativos");
  await user.clear(screen.getByRole("spinbutton", { name: "Año" }));
  await user.type(screen.getByRole("spinbutton", { name: "Año" }), "2026");
  await user.selectOptions(screen.getByRole("combobox", { name: "Período" }), "2.º cuatrimestre");
  await user.click(screen.getByRole("button", { name: "Agregar materia" }));

  expect(store.getSnapshot().state.subjects[0]).toMatchObject({
    name: "Sistemas Operativos",
    term: { year: 2026, number: 2 },
  });
  expect(screen.getByRole("link", { name: /Sistemas Operativos/ })).toBeInTheDocument();
});

test("does not add a subject without a name", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([]);
  render(<SubjectList />, { wrapper });
  await user.click(screen.getByRole("button", { name: "Agregar materia" }));
  expect(store.getSnapshot().state.subjects).toEqual([]);
});

test("with no subjects it explains how to start", () => {
  const { wrapper } = storeWith([]);
  render(<SubjectList />, { wrapper });
  expect(screen.getByText(/Todavía no cargaste materias/)).toBeInTheDocument();
});

test("does not add a subject with an empty year", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([]);
  render(<SubjectList />, { wrapper });
  await user.type(screen.getByRole("textbox", { name: "Nombre de la materia" }), "Física");
  await user.clear(screen.getByRole("spinbutton", { name: "Año" }));
  await user.click(screen.getByRole("button", { name: "Agregar materia" }));
  expect(store.getSnapshot().state.subjects).toEqual([]);
});
