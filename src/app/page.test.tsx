import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("the home page opens with this week and the agenda", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { level: 1, name: "Tu cuatrimestre, semana por semana" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Esta semana estudiá esto" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Agenda" })).toBeInTheDocument();
});
