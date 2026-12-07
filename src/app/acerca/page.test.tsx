import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { buildSystemPrompt } from "@/server/prompt";
import AboutPage from "./page";

test("explains what the app does, what leaves the browser, the prompt and its limits", () => {
  render(<AboutPage />);
  for (const name of ["Qué hace", "Qué datos salen de tu navegador", "Qué le pedimos al modelo", "Limitaciones"])
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  expect(screen.getByText(/no se guarda/)).toBeInTheDocument();
});

test("shows the exact instructions the model receives", () => {
  render(<AboutPage />);
  expect(
    screen.getByText((_, el) => el?.tagName === "PRE" && el.textContent === buildSystemPrompt()),
  ).toBeInTheDocument();
});
