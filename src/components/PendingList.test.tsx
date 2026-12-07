import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { PendingList } from "./PendingList";

test("lists what the documents mention without a date", () => {
  render(
    <PendingList
      pending={[{ id: "p", kind: "parcial", description: "Instancias de evaluación", count: 3, origins: [] }]}
    />,
  );
  expect(screen.getByRole("listitem")).toHaveTextContent("Instancias de evaluación (3, sin fecha)");
});

test("renders nothing when there is nothing pending", () => {
  const { container } = render(<PendingList pending={[]} />);
  expect(container).toBeEmptyDOMElement();
});
