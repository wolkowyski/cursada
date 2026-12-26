import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { makeEvent, makeSubject, storeWith } from "@/test/factories";
import { SubjectView } from "./SubjectView";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const subject = makeSubject("bd", "Bases de Datos", {
  events: [makeEvent("p1", { date: "2026-05-11", units: [1, 2, 3] })],
  conflicts: [
    {
      id: "c1",
      target: { type: "event", eventId: "p1" },
      field: "date",
      current: "2026-05-11",
      incoming: "2026-05-18",
      incomingEnd: null,
      incomingOrigin: { documentId: "d2", page: null },
    },
  ],
});

test("editing an event saves it and returns focus to its button", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([subject]);
  render(<SubjectView subjectId="bd" />, { wrapper });

  const edit = screen.getByRole("button", { name: "Editar 1er parcial" });
  await user.click(edit);
  const date = screen.getByLabelText("Fecha");
  await user.clear(date);
  await user.type(date, "2026-05-12");
  await user.click(screen.getByRole("button", { name: "Guardar" }));

  expect(store.getSnapshot().state.subjects[0]?.events[0]).toMatchObject({ date: "2026-05-12", editedByHand: true });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Editar 1er parcial" })).toHaveFocus();
});

test("resolving a conflict updates the subject", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([subject]);
  render(<SubjectView subjectId="bd" />, { wrapper });
  await user.click(screen.getByRole("button", { name: "Usar lun 18/05" }));
  expect(store.getSnapshot().state.subjects[0]?.events[0]?.date).toBe("2026-05-18");
  expect(screen.queryByRole("button", { name: "Usar lun 18/05" })).not.toBeInTheDocument();
});

test("deleting asks once more, then goes home", async () => {
  const user = userEvent.setup();
  const { store, wrapper } = storeWith([subject]);
  render(<SubjectView subjectId="bd" />, { wrapper });
  await user.click(screen.getByRole("button", { name: "Borrar materia" }));
  expect(store.getSnapshot().state.subjects).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Sí, borrar Bases de Datos" }));
  expect(store.getSnapshot().state.subjects).toEqual([]);
  expect(push).toHaveBeenCalledWith("/");
});

test("an unknown subject explains what happened", () => {
  const { wrapper } = storeWith([]);
  render(<SubjectView subjectId="nope" />, { wrapper });
  expect(screen.getByRole("heading", { name: "No encontramos esa materia" })).toBeInTheDocument();
});
