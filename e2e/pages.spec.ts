import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loadExamples, subjects } from "./helpers";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("la página principal carga sin errores y pasa axe", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test("la principal con ejemplos cargados pasa axe", async ({ page }) => {
  const errors = collectErrors(page);
  await loadExamples(page);
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test("cómo funciona carga sin errores y pasa axe", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/acerca");
  await expect(page.getByRole("heading", { name: "Cómo funciona", level: 1 })).toBeVisible();
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test("una materia de ejemplo carga sin errores y pasa axe", async ({ page }) => {
  const errors = collectErrors(page);
  await loadExamples(page);
  await subjects(page)
    .getByRole("link", { name: /Sistemas Operativos/ })
    .click();
  await expect(page.getByRole("heading", { name: "Sistemas Operativos", level: 1 })).toBeVisible();
  await expectAccessible(page);
  expect(errors).toEqual([]);
});
