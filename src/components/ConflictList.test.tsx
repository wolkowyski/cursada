import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { makeEvent, makeSubject } from "@/test/factories";
import { ConflictList } from "./ConflictList";

const subject = makeSubject("bd", "Bases de Datos", {
  documents: [
    { id: "d2", fileName: "cronograma-nuevo.pdf", kind: "pdf", addedAt: "2026-04-01T00:00:00Z", summary: "" },
  ],
  events: [makeEvent("p1", { date: "2026-05-11" })],
  conflicts: [
    {
      id: "c1",
      target: { type: "event", eventId: "p1" },
      field: "date",
      current: "2026-05-11",
      incoming: "2026-05-18",
      incomingEnd: null,
      incomingOrigin: { documentId: "d2", page: 2 },
    },
  ],
});

test("explains the disagreement and where the new value came from", () => {
  render(<ConflictList subject={subject} onResolve={() => {}} />);
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent("1er parcial: fecha");
  expect(item).toHaveTextContent("Ahora: lun 11/05");
  expect(item).toHaveTextContent("cronograma-nuevo.pdf (pág. 2) dice: lun 18/05");
});

test("each choice resolves the conflict", async () => {
  const user = userEvent.setup();
  const onResolve = vi.fn();
  render(<ConflictList subject={subject} onResolve={onResolve} />);
  await user.click(screen.getByRole("button", { name: "Usar lun 18/05" }));
  expect(onResolve).toHaveBeenCalledWith("c1", "incoming");
  await user.click(screen.getByRole("button", { name: "Quedarme con lun 11/05" }));
  expect(onResolve).toHaveBeenCalledWith("c1", "current");
});

test("renders nothing without conflicts", () => {
  const { container } = render(<ConflictList subject={{ ...subject, conflicts: [] }} onResolve={() => {}} />);
  expect(container).toBeEmptyDOMElement();
});
