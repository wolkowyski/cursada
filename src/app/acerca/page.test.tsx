import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { DEVICE_INSTRUCTIONS } from "@/lib/onDevice";
import { buildSystemPrompt } from "@/lib/prompt";
import AboutPage from "./page";

test("explains what the app does, what leaves the browser, the prompt and its limits", () => {
  render(<AboutPage />);
  for (const name of [
    "Qué hace",
    "Qué IA usa",
    "Qué necesitás",
    "Qué datos salen de tu navegador",
    "Qué le pedimos al modelo",
    "Limitaciones",
  ])
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  expect(screen.getByText(/no se guarda/)).toBeInTheDocument();
});

test("shows the exact instructions each model receives", () => {
  render(<AboutPage />);
  for (const text of [DEVICE_INSTRUCTIONS.events, DEVICE_INSTRUCTIONS.details, buildSystemPrompt()])
    expect(screen.getByText((_, el) => el?.tagName === "PRE" && el.textContent === text)).toBeInTheDocument();
});

test("explains that plain code finds the dates before the small model reads them", () => {
  render(<AboutPage />);
  expect(screen.getByText(/busca con reglas fijas todas las líneas que tienen una fecha/)).toBeInTheDocument();
});

test("names the AI and its requirements", () => {
  render(<AboutPage />);
  expect(screen.getByText("Gemini Nano")).toBeInTheDocument();
  expect(screen.getByText(/versión 148 o más nueva/)).toBeInTheDocument();
  expect(screen.getByText(/22 GB libres/)).toBeInTheDocument();
});
