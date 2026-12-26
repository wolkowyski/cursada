import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { isOutsideTerm } from "@/lib/dates";
import { AppStateSchema } from "@/lib/schema";
import { EXAMPLES } from ".";

/*
  First names and surnames of the teaching staff listed in the three source documents, as the first
  16 hex characters of their SHA-256. Hashed so this public repo never publishes the names it guards
  against: the test can still tell when one slips into an example.
*/
const STAFF_NAME_HASHES = new Set([
  "24d4b96f58da6d4a",
  "de0de82ac6a33803",
  "4e0dff163c70b8a9",
  "7da604dc02a7d907",
  "c3584620a1582492",
  "7b85175b455060e3",
  "0a92efb1b91ac02c",
  "ed08c290d7e22f7b",
  "c5ff177a86e82441",
  "f6a761f669dfeafd",
  "df3df6fae2d40547",
  "0b533c3eee5e2cda",
  "f85ddd4d3c47112a",
  "6b27eba5652b46d3",
  "9cadf21d1f0e18be",
  "67c888af8ad80f02",
  "ee5cd7d5d96c8874",
  "8abd5f0250d7a876",
]);

const hash = (word: string) => createHash("sha256").update(word).digest("hex").slice(0, 16);

function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

test("ships the three real subjects as examples", () => {
  expect(EXAMPLES.map((s) => s.name)).toEqual(["Bases de Datos", "Sistemas Operativos", "Análisis Numérico"]);
  expect(EXAMPLES.every((s) => s.isExample)).toBe(true);
});

test("every example is valid stored state", () => {
  expect(AppStateSchema.safeParse({ version: 1, subjects: EXAMPLES }).success).toBe(true);
});

const leaked = (text: string, hashes: Set<string>) => words(text).filter((w) => hashes.has(hash(w)));

test("no example contains a teacher's name", () => {
  expect(leaked(JSON.stringify(EXAMPLES), STAFF_NAME_HASHES)).toEqual([]);
});

test("the name check would catch a name, whatever its case and accents", () => {
  expect(leaked("Ing. ÑANDÚ, titular", new Set([hash("nandu")]))).toEqual(["nandu"]);
});

test("outsideTerm flags match the dates", () => {
  for (const subject of EXAMPLES)
    for (const event of subject.events)
      expect(event.outsideTerm, `${subject.name}: ${event.title}`).toBe(
        event.date !== null && isOutsideTerm(event.date, subject.term),
      );
});

test("every id is unique across the examples", () => {
  const ids = EXAMPLES.flatMap((s) => [s.id, ...s.events.map((e) => e.id), ...s.pending.map((p) => p.id)]);
  expect(new Set(ids).size).toBe(ids.length);
});
