import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { makeEvent } from "@/test/factories";
import { EditEventDialog } from "./EditEventDialog";

const event = makeEvent("p1", { title: "1er parcial", date: "2026-05-11", units: [1, 2, 3] });

test("saves the edited fields", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<EditEventDialog event={event} onSave={onSave} onClose={() => {}} />);
  const dialog = screen.getByRole("dialog", { name: "Editar 1er parcial" });
  expect(dialog).toBeVisible();

  const units = screen.getByRole("textbox", { name: /Unidades que entran/ });
  await user.clear(units);
  await user.type(units, "1, 2");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledWith({
    title: "1er parcial",
    kind: "parcial",
    date: "2026-05-11",
    endDate: null,
    units: [1, 2],
  });
});

test("an emptied date and units are saved as unknown", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<EditEventDialog event={event} onSave={onSave} onClose={() => {}} />);
  await user.clear(screen.getByLabelText("Fecha"));
  await user.clear(screen.getByRole("textbox", { name: /Unidades que entran/ }));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ date: null, units: null }));
});

test("saves the last day of a range", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<EditEventDialog event={event} onSave={onSave} onClose={() => {}} />);
  await user.type(screen.getByLabelText("Hasta (si dura varios días)"), "2026-05-15");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-05-11", endDate: "2026-05-15" }));
});

test("cancel closes without saving", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(<EditEventDialog event={event} onSave={onSave} onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onSave).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});

test("refuses units that are not numbers", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn();
  render(<EditEventDialog event={event} onSave={onSave} onClose={() => {}} />);
  const units = screen.getByRole("textbox", { name: /Unidades que entran/ });
  await user.clear(units);
  await user.type(units, "uno y dos");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByText("Escribí los números de unidad separados por comas, por ejemplo 1, 2, 3.")).toBeVisible();
});
