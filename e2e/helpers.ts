import { expect, type Page } from "@playwright/test";
import type { Extraction } from "../src/lib/schema";

/** The "Tus materias" sidebar, where each subject has one link. */
export const subjects = (page: Page) => page.getByRole("complementary", { name: "Tus materias" });

export async function loadExamples(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Probar con materias de ejemplo" }).click();
  await expect(subjects(page).getByRole("link", { name: /Bases de Datos/ })).toBeVisible();
}

export function extraction(overrides: Partial<Extraction> = {}): Extraction {
  return { subjectName: null, units: [], events: [], pending: [], passingRules: [], ...overrides };
}

export function parcial(date: string, units: number[] = [1]): Extraction["events"][number] {
  return {
    kind: "parcial",
    title: "1er parcial",
    sequence: 1,
    date,
    originalText: date,
    yearInferred: false,
    units,
    modality: null,
    page: 1,
  };
}

/** Answers the next /api/extract calls with these bodies, in order. */
export async function mockExtract(page: Page, ...bodies: { status?: number; json: unknown }[]) {
  let call = 0;
  await page.route("**/api/extract", async (route) => {
    const body = bodies[Math.min(call++, bodies.length - 1)]!;
    await route.fulfill({ status: body.status ?? 200, json: body.json });
  });
}

export const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 prueba") });
