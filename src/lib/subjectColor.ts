/** Highlighter colors, one per subject; `.hl-<name>` in globals.css sets each one. */
export const HIGHLIGHTERS = ["violet", "green", "pink", "yellow", "blue", "orange"] as const;
export type Highlighter = (typeof HIGHLIGHTERS)[number];

/**
 * A subject keeps its highlighter by its place in the list, like the colors a student assigns in a
 * notebook: the first subject is violet, the second green, and so on. The color only helps to tell
 * subjects apart at a glance; the name is always written next to it.
 */
export function subjectColor(subjects: readonly { id: string }[], id: string): Highlighter {
  const index = Math.max(
    0,
    subjects.findIndex((s) => s.id === id),
  );
  return HIGHLIGHTERS[index % HIGHLIGHTERS.length] ?? "violet";
}
