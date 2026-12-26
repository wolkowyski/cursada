import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { makeEvent } from "@/test/factories";
import { EventsTable } from "./EventsTable";

const events = [
  makeEvent("p2", { title: "2do parcial", sequence: 2, date: "2026-06-25", units: [4, 5] }),
  makeEvent("lab", { kind: "laboratorio", title: "Laboratorio 1", sequence: 1 }),
  makeEvent("p1", { date: "2026-05-11", units: [1, 2, 3] }),
  makeEvent("c1", { kind: "clase", title: "Clase de SQL", sequence: null, date: "2026-05-12" }),
];

test("lists events by date, undated last, classes hidden", () => {
  render(<EventsTable events={events} onEdit={() => {}} />);
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows.map((r) => within(r).getByRole("button").getAttribute("aria-label"))).toEqual([
    "Editar 1er parcial",
    "Editar 2do parcial",
    "Editar Laboratorio 1",
  ]);
  expect(rows[0]).toHaveTextContent("1, 2, 3");
});

test("shows classes when asked", async () => {
  render(<EventsTable events={events} onEdit={() => {}} />);
  await userEvent.setup().click(screen.getByRole("checkbox", { name: "Mostrar clases" }));
  expect(screen.getByText("Clase de SQL")).toBeInTheDocument();
});

test("each row has its own edit button", async () => {
  const onEdit = vi.fn();
  render(<EventsTable events={events} onEdit={onEdit} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Editar 2do parcial" }));
  expect(onEdit).toHaveBeenCalledWith("p2");
});

test("marks events corrected by hand", () => {
  render(<EventsTable events={[makeEvent("p1", { date: "2026-05-11", editedByHand: true })]} onEdit={() => {}} />);
  expect(screen.getByText("corregido a mano")).toBeInTheDocument();
});
