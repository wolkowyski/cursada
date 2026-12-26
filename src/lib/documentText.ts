import { fold } from "./text";
import { findDates } from "./writtenDates";

/* Cuts a document's text into what the on-device model can read well. Plain code, no model. */

/**
 * pdf.js pads table cells with runs of spaces, which the model writes back one token at a time, and
 * PDFs made on a Mac write "á" as two characters, which no search for "sábado" finds.
 */
export function cleanPage(text: string): string {
  return text.normalize("NFC").replace(/[ \t ]+/g, " ");
}

/** Groups pages into parts of at most `maxChars`, cutting a page only when it alone is too long. */
export function chunkPages(pages: string[], maxChars: number): string[] {
  const parts: string[] = [];
  let current = "";
  for (const page of pages.map((p) => p.trim()).filter(Boolean)) {
    for (let start = 0; start < page.length; start += maxChars) {
      const piece = page.slice(start, start + maxChars);
      if (current && current.length + 2 + piece.length > maxChars) {
        parts.push(current);
        current = "";
      }
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) parts.push(current);
  return parts;
}

export function splitInHalf(text: string): [string, string] {
  const middle = Math.floor(text.length / 2);
  const newline = text.lastIndexOf("\n", middle);
  const cut = newline > middle / 2 ? newline : middle;
  return [text.slice(0, cut), text.slice(cut)];
}

// Any year does here: only whether the line has a date matters. A leap year, so 29/02 counts.
const hasDate = (line: string) => /\d/.test(line) && findDates(line, 2024).length > 0;
// A line ending like "Viernes 23/10 -" goes on with the next date: it is one range.
const RANGE_CONTINUES = /(?:[-–—]|\b(?:al|a|y|hasta))\s*$/i;
const LINES_AFTER_DATE = 6;
const MAX_BLOCK_CHARS = 300;

/**
 * Every line of the document that has a date, with the lines under it (schedule tables put the
 * date first and what happens that day in the next cells).
 */
export function dateBlocks(pages: string[]): string[] {
  const lines = pages
    .join("\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({ text, dated: hasDate(text) }));
  const blocks: { lines: string[]; undated: number }[] = [];
  let previous = "";
  for (const { text, dated } of lines) {
    const block = blocks.at(-1);
    const continuesRange = block?.undated === 0 && RANGE_CONTINUES.test(previous);
    if (dated && !continuesRange) blocks.push({ lines: [text], undated: 0 });
    else if (block && dated) block.lines.push(text);
    else if (block && block.undated < LINES_AFTER_DATE) {
      block.lines.push(text);
      block.undated++;
    }
    previous = text;
  }
  return blocks.map((block) => block.lines.join(" ").slice(0, MAX_BLOCK_CHARS));
}

// Dated lines worth sending to the model. Everything else in a schedule is an ordinary class or a
// staff meeting, and leaving it out keeps the list short enough for the model to get it right.
const EVENT_WORDS =
  /parcial|recuperatorio|examen|final|entrega|\b(?:tps?|tpi|t\.\s?p\.?|t\.\s?f\.?)(?![a-z])|trabajo practico|laboratorio|coloquio|defensa|evaluacion|feriado|asueto|receso|sin clases?|no hay clases?|mesa/;

export const mentionsEvent = (block: string) => EVENT_WORDS.test(fold(block));
