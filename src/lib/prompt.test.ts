import { expect, test } from "vitest";
import { buildSystemPrompt, buildUserText } from "@/lib/prompt";

test("the system prompt forbids invented dates and fixes the date format", () => {
  const prompt = buildSystemPrompt();
  expect(prompt).toContain("Nunca inventes fechas");
  expect(prompt).toContain("DD/MM");
});

test("the system prompt says how to return a date range", () => {
  const prompt = buildSystemPrompt();
  expect(prompt).toContain("08 al 12/09");
  expect(prompt).toContain("endDate");
});

test("the system prompt says a call for finals is not an evaluation of the course", () => {
  const prompt = buildSystemPrompt();
  expect(prompt).toContain("llamado");
  expect(prompt).toMatch(/mesas?.*"otro"/);
});

test("the system prompt is identical on every call, so it can be cached", () => {
  expect(buildSystemPrompt()).toBe(buildSystemPrompt());
});

test("the user text carries today, the subject and the term", () => {
  const text = buildUserText({
    subjectName: "Sistemas Operativos",
    term: { year: 2026, number: 2 },
    today: "2026-08-03",
  });
  expect(text).toContain("2026-08-03");
  expect(text).toContain("Sistemas Operativos");
  expect(text).toContain("2.º cuatrimestre de 2026");
});

test("an annual subject is described as such", () => {
  const text = buildUserText({ subjectName: "Física", term: { year: 2026, number: "anual" }, today: "2026-03-10" });
  expect(text).toContain("materia anual de 2026");
});
