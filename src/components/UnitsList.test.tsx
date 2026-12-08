import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { makeUnit } from "@/test/factories";
import { UnitsList } from "./UnitsList";

test("lists units with topics and hours", () => {
  render(
    <UnitsList units={[{ ...makeUnit(2, "Transformada de Laplace", ["Convolución"]), hours: 16 }]} color="violet" />,
  );
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent("Unidad 2: Transformada de Laplace (16 h)");
  expect(item).toHaveTextContent("Convolución");
});

test("says when there are no units yet", () => {
  render(<UnitsList units={[]} color="violet" />);
  expect(screen.getByText("Ningún documento describió las unidades todavía.")).toBeInTheDocument();
});
