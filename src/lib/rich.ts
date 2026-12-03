/** A run of copy, bold where the content marks it with `**…**`. */
export type RichRun = { text: string; bold: boolean };

/** Split copy into plain and `**bold**` runs (the page sets them bold; the carvings gild them). */
export function parseRich(text: string): RichRun[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}
