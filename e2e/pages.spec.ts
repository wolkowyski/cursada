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

test("confirmar el borrado de una materia pasa axe", async ({ page }) => {
  await loadExamples(page);
  await subjects(page)
    .getByRole("link", { name: /Bases de Datos/ })
    .click();
  await page.getByRole("button", { name: "Borrar materia" }).click();
  await expect(page.getByRole("button", { name: /Sí, borrar/ })).toBeVisible();
  await expectAccessible(page);
});

test("las fechas de una materia entran en la pantalla, con el botón de editar", async ({ page }) => {
  await loadExamples(page);
  await page.goto("/materias/ex-so");
  await expect(page.getByRole("button", { name: "Editar 1er parcial globalizador" })).toBeVisible();
  const {
    page: pageWidth,
    screen,
    edit,
  } = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    screen: document.documentElement.clientWidth,
    edit: Math.max(...[...document.querySelectorAll("td button")].map((b) => b.getBoundingClientRect().right)),
  }));
  expect(pageWidth).toBe(screen);
  expect(edit).toBeLessThan(screen);
});

// Lighthouse CI opens pages with no saved data; this checks the pages people actually come back to.
for (const [name, path, heading] of [
  ["la principal", "/", "Tu cuatrimestre, semana por semana"],
  ["una materia", "/materias/ex-bd", "Bases de Datos"],
] as const) {
  test(`${name} con datos guardados no se mueve al cargar`, async ({ page }) => {
    await loadExamples(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeAttached();
    const shift = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as (PerformanceEntry & {
              value: number;
              hadRecentInput: boolean;
            })[]) {
              if (!entry.hadRecentInput) total += entry.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
          setTimeout(() => resolve(total), 500);
        }),
    );
    expect(shift).toBeLessThan(0.01);
  });
}
