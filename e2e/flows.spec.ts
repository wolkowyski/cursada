import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import {
  extraction,
  fakeChromeAi,
  loadExamples,
  mockExtract,
  parcial,
  pdf,
  subjects,
  withoutChromeAi,
} from "./helpers";

// The flows below go through the server; one test at the end covers Chrome's built-in model.
test.beforeEach(async ({ page }, testInfo) => {
  if (!testInfo.title.includes("IA de Chrome")) await withoutChromeAi(page);
});

test("con la fecha demo, esta semana muestra el 1er parcial de Bases de Datos y sus unidades", async ({ page }) => {
  await loadExamples(page);
  await expect(page.getByLabel(/Ver como si fuera el/)).toHaveValue("2026-05-04");
  const focus = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Bases de Datos" }) });
  await expect(focus).toContainText("1er parcial en 7 días (lun 11/05)");
  const units = focus.getByRole("list", { name: "Unidades que entran" });
  for (const n of [1, 2, 3]) await expect(units).toContainText(`Unidad ${n}`);
});

async function addSubject(page: Page, name: string) {
  await page.getByLabel("Nombre de la materia").fill(name);
  await page.getByLabel("Año").fill("2026");
  await page.getByRole("button", { name: "Agregar materia" }).click();
}

async function createSubject(page: Page) {
  await page.goto("/");
  await addSubject(page, "Física I");
  await subjects(page)
    .getByRole("link", { name: /Física I/ })
    .click();
  await expect(page.getByRole("heading", { name: "Física I", level: 1 })).toBeVisible();
}

async function upload(page: Page, name: string) {
  await page.getByLabel("Archivo: un PDF o hasta 5 fotos").setInputFiles(pdf(name));
  await page.getByRole("button", { name: "Leer documento" }).click();
}

test("subir documentos suma eventos, y un choque se resuelve eligiendo", async ({ page }) => {
  await mockExtract(
    page,
    { json: { ok: true, mode: "live", extraction: extraction({ events: [parcial("2026-05-11")] }) } },
    { json: { ok: true, mode: "live", extraction: extraction({ events: [parcial("2026-05-18")] }) } },
  );
  await createSubject(page);

  await upload(page, "planificacion.pdf");
  await expect(page.getByRole("status")).toContainText("Listo");
  const events = page.getByRole("table", { name: "Fechas de la materia" });
  await expect(events).toContainText("1er parcial");
  await expect(events).toContainText("11/05");

  await upload(page, "aviso-foro.pdf");
  const conflict = page.getByRole("button", { name: /Usar .*18\/05/ });
  await expect(conflict).toBeVisible();
  await conflict.click();
  await expect(conflict).toBeHidden();
  await expect(events).toContainText("18/05");
});

test("editar un evento solo con teclado devuelve el foco al botón", async ({ page }) => {
  await mockExtract(page, {
    json: { ok: true, mode: "live", extraction: extraction({ events: [parcial("2026-05-11")] }) },
  });
  await createSubject(page);
  await upload(page, "planificacion.pdf");

  const edit = page.getByRole("button", { name: "Editar 1er parcial" });
  await edit.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Título")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Primer parcial");
  await page.keyboard.press("Enter");

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("table", { name: "Fechas de la materia" })).toContainText("Primer parcial");
  await expect(page.getByRole("button", { name: "Editar Primer parcial" })).toBeFocused();
});

test("un límite de pedidos muestra su mensaje", async ({ page }) => {
  await mockExtract(page, { status: 429, json: { ok: false, error: "rate_limited", retryAfterSeconds: 300 } });
  await createSubject(page);
  await upload(page, "planificacion.pdf");
  // Next.js adds its own route announcer with role="alert", so pick ours by its text.
  const alert = page.getByRole("alert").filter({ hasText: "Hubo demasiados pedidos seguidos." });
  await expect(alert).toContainText("5 min");
});

test("dos pestañas abiertas no se pisan los datos", async ({ page, context }) => {
  const other = await context.newPage();
  for (const tab of [page, other]) await tab.goto("/");
  await addSubject(page, "Física I");
  await addSubject(other, "Química");
  for (const tab of [page, other])
    for (const name of ["Física I", "Química"])
      await expect(subjects(tab).getByRole("link", { name: new RegExp(name) })).toBeVisible();
});

for (const [name, file, message] of [
  ["con clave", "planificacion-con-clave.pdf", "Este PDF está protegido con clave."],
  ["roto", null, "No se pudo leer este documento."],
] as const) {
  test(`con la IA de Chrome, un PDF ${name} dice qué pasó`, async ({ page }) => {
    await fakeChromeAi(page, extraction());
    await createSubject(page);
    await expect(page.getByText(/Se lee en tu navegador con la IA de Chrome/)).toBeVisible();
    await page
      .getByLabel("Archivo: un PDF o hasta 5 fotos")
      .setInputFiles(file ? path.join(__dirname, "fixtures", file) : pdf("roto.pdf"));
    await page.getByRole("button", { name: "Leer documento" }).click();
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
  });
}

test("con la IA de Chrome, el PDF se lee en el navegador y no pasa por el servidor", async ({ page }) => {
  await fakeChromeAi(page, extraction({ events: [{ ...parcial("2026-05-11"), originalText: "11/05/2026" }] }));
  let serverCalls = 0;
  await page.route("**/api/extract", async (route) => {
    serverCalls++;
    await route.abort();
  });
  await createSubject(page);
  await expect(page.getByText(/Se lee en tu navegador con la IA de Chrome/)).toBeVisible();

  await page
    .getByLabel("Archivo: un PDF o hasta 5 fotos")
    .setInputFiles(path.join(__dirname, "fixtures", "planificacion-fisica.pdf"));
  await page.getByRole("button", { name: "Leer documento" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Listo" })).toContainText("Lo leyó la IA de Chrome");
  await expect(page.getByRole("table", { name: "Fechas de la materia" })).toContainText("11/05");
  // pdf.js really pulled the text out of the PDF, in the browser, before prompting the model.
  const prompts = await page.evaluate(() => JSON.stringify((window as unknown as { __prompts: unknown[] }).__prompts));
  expect(prompts).toContain("1er parcial: 11/05/2026");
  expect(prompts).toContain("Unidad II: Dinamica");
  expect(serverCalls).toBe(0);
});
