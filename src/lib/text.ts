/** Lowercase, no accents, single spaces: "  1er  Parcial " and "1er parcial" compare equal. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
