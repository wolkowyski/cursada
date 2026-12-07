import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { makeEvent, makeSubject, storeWith } from "@/test/factories";
import { HomeView } from "./HomeView";

const example = makeSubject("bd", "Bases de Datos", {
  isExample: true,
  events: [makeEvent("p1", { date: "2026-05-11", units: [1] })],
});

test("with example subjects the demo date control appears and drives this week", () => {
  const { wrapper } = storeWith([example]);
  render(<HomeView />, { wrapper });
  expect(screen.getByRole("article", { name: /Bases de Datos/ })).toHaveTextContent("en 7 días");

  fireEvent.change(screen.getByLabelText("Ver como si fuera el"), { target: { value: "2026-05-08" } });
  expect(screen.getByRole("article", { name: /Bases de Datos/ })).toHaveTextContent("en 3 días");
});

test("with only the student's own subjects there is no demo date", () => {
  const { wrapper } = storeWith([{ ...example, isExample: false }]);
  render(<HomeView />, { wrapper });
  expect(screen.queryByLabelText("Ver como si fuera el")).not.toBeInTheDocument();
});
