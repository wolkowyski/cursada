import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType, ReactElement, ReactNode } from "react";
import { renderToString as reactRenderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { addDays, todayIso } from "@/lib/dates";
import { makeEvent, makeSubject, storeWith } from "@/test/factories";
import { HomeView } from "./HomeView";

/** What the server sends: hooks take their server snapshots, as during prerender. */
function renderToString(ui: ReactElement, { wrapper: Wrapper }: { wrapper: ComponentType<{ children: ReactNode }> }) {
  return reactRenderToString(<Wrapper>{ui}</Wrapper>);
}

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

test("the server page leaves out what depends on saved data, so nothing jumps when it loads", () => {
  const { wrapper } = storeWith([example]);
  const html = renderToString(<HomeView />, { wrapper });
  expect(html).toContain("semana por semana</span></h1>");
  // The server cannot see localStorage: an empty agenda here would be replaced, and pushed down, on load.
  expect(html).not.toContain("No hay evaluaciones en las próximas tres semanas");
  expect(html).not.toContain("Todavía no hay fechas");
  expect(html).not.toContain("Todavía no cargaste materias");
});

test("the demo date does not move the student's own subjects", () => {
  const own = makeSubject("f", "Física", { events: [makeEvent("p", { date: addDays(todayIso(), 3) })] });
  const { wrapper } = storeWith([example, own]);
  render(<HomeView />, { wrapper });
  expect(screen.getByRole("article", { name: /Bases de Datos/ })).toHaveTextContent("en 7 días");
  expect(screen.getByRole("article", { name: /Física/ })).toHaveTextContent("en 3 días");
});

test("with only the student's own subjects there is no demo date", () => {
  const { wrapper } = storeWith([{ ...example, isExample: false }]);
  render(<HomeView />, { wrapper });
  expect(screen.queryByLabelText("Ver como si fuera el")).not.toBeInTheDocument();
});
