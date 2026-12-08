import { describe, expect, test } from "vitest";
import { HIGHLIGHTERS, subjectColor } from "./subjectColor";

const subjects = ["bd", "so", "an", "fis", "qui", "alg", "ing"].map((id) => ({ id }));

describe("subjectColor", () => {
  test("each subject gets its own highlighter, in list order", () => {
    expect(subjects.slice(0, 6).map((s) => subjectColor(subjects, s.id))).toEqual([...HIGHLIGHTERS]);
  });

  test("after the last highlighter it starts over", () => {
    expect(subjectColor(subjects, "ing")).toBe(HIGHLIGHTERS[0]);
  });

  test("an unknown subject still gets a color", () => {
    expect(subjectColor(subjects, "nope")).toBe(HIGHLIGHTERS[0]);
  });
});
