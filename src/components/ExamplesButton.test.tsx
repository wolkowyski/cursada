import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { makeSubject, storeWith } from "@/test/factories";
import { ExamplesButton } from "./ExamplesButton";

test("loads the example subjects next to the student's own", async () => {
  const { store, wrapper } = storeWith([makeSubject("mine", "Mía")]);
  const example = makeSubject("ex", "Bases de Datos", { isExample: true });
  render(<ExamplesButton examples={[example]} />, { wrapper });
  await userEvent.setup().click(screen.getByRole("button", { name: "Probar con materias de ejemplo" }));
  expect(store.getSnapshot().state.subjects.map((s) => s.name)).toEqual(["Mía", "Bases de Datos"]);
});
