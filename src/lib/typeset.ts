/**
 * Line breaks that make sense with the content: a no-break space wherever a line break would split
 * what reads as one thing. The page and the carvings both read the content through this (site.ts),
 * so they break alike: CSS keeps a no-break space whole, and so does the carving's layout.
 *
 * - A date stays whole: "January 16, 2027", "JAN 30 & 31, 2027".
 * - A number keeps its unit and its label: "8 Hours", "10:00 AM", "Top 10", "Round 1", "Rs. 100,000".
 * - A phone number stays on one line.
 * - A line never starts with a separator ("|"), an ampersand or a spaced dash.
 *
 * Only ordinary spaces are tied: forced line breaks ("\n") stay where the content puts them.
 */
const NBSP = " ";

const RULES: RegExp[] = [
  // Before a separator, an ampersand or a spaced dash.
  / (?=[|&–—]|- )/g,
  // After an ampersand between numbers ("30 & 31").
  /(?<=\d[ \u00a0]&) (?=\d)/g,
  // A word (or abbreviation) and the number after it: "Top 10", "Round 1", "Rs. 100", "at 10:00", "Jan 30".
  /(?<=[A-Za-z.]) (?=\d)/g,
  // A day and its year: "16, 2027".
  /(?<=\d,) (?=\d{4}\b)/g,
  // A number and its unit.
  /(?<=\d) (?=(?:AM|PM|hours?|hrs?|teams?|members?|minutes?|mins?|days?|weeks?)\b)/gi,
  // Digits and digits: a phone number's groups.
  /(?<=\d) (?=\d)/g,
];

/** The text with its ties: no-break spaces where a line must not break. */
export function tie(text: string): string {
  return RULES.reduce((s, rule) => s.replace(rule, NBSP), text);
}

/** Every string in plain content (objects and arrays, at any depth) tied; the rest left as is. */
export function tieAll<T>(value: T): T {
  if (typeof value === "string") return tie(value) as T;
  if (Array.isArray(value)) return value.map(tieAll) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, tieAll(v)])) as T;
  }
  return value;
}
