import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { exportState } from "@/lib/storage";
import { makeSubject, storeWith } from "@/test/factories";
import { BackupControls } from "./BackupControls";

afterEach(() => vi.unstubAllGlobals());

function jsonFile(text: string, name = "cursada.json") {
  return new File([text], name, { type: "application/json" });
}

test("exporting downloads the saved data as a .json file", async () => {
  const { store, wrapper } = storeWith([makeSubject("a", "Física")]);
  const created: Blob[] = [];
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: (b: Blob) => (created.push(b), "blob:x"),
    revokeObjectURL: () => {},
  });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<BackupControls />, { wrapper });

  await userEvent.setup().click(screen.getByRole("button", { name: "Exportar datos" }));

  expect(click).toHaveBeenCalledOnce();
  expect(created).toHaveLength(1);
  expect(await created[0]!.text()).toBe(exportState(store.getSnapshot().state));
  click.mockRestore();
});

test("importing a valid backup replaces the data and says what came in", async () => {
  const { store, wrapper } = storeWith([makeSubject("a", "Física")]);
  const backup = exportState({ version: 1, subjects: [makeSubject("b", "Química"), makeSubject("c", "Álgebra")] });
  render(<BackupControls />, { wrapper });

  await userEvent.setup().upload(screen.getByLabelText("Importar datos"), jsonFile(backup));

  expect(store.getSnapshot().state.subjects.map((s) => s.name)).toEqual(["Química", "Álgebra"]);
  expect(await screen.findByRole("status")).toHaveTextContent("Importamos 2 materias");
});

test("importing a file that is not a backup shows an error and keeps the data", async () => {
  const { store, wrapper } = storeWith([makeSubject("a", "Física")]);
  render(<BackupControls />, { wrapper });

  await userEvent.setup().upload(screen.getByLabelText("Importar datos"), jsonFile('{"hola": 1}'));

  expect(await screen.findByRole("alert")).toHaveTextContent("Ese archivo no es un respaldo de Cursada");
  expect(store.getSnapshot().state.subjects.map((s) => s.name)).toEqual(["Física"]);
});
