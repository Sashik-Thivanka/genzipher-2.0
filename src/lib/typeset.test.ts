import { expect, test } from "bun:test";
import { tie, tieAll } from "./typeset";

const NB = " ";
/** The text with its ties shown as `~`. */
const shown = (s: string) => tie(s).replaceAll(NB, "~");

test("a number keeps its unit, its label and the rest of its date", () => {
  expect(shown("January 16, 2027 | 8 Hours (Starts at 10:00 AM)")).toBe("January~16,~2027~| 8~Hours (Starts at~10:00~AM)");
  expect(shown("Only the Top 10 teams qualify")).toBe("Only the Top~10~teams qualify");
  expect(shown("Round 1: Selection Round")).toBe("Round~1: Selection Round");
  expect(shown("Rs. 100,000 for GenZipher 2.0")).toBe("Rs.~100,000 for GenZipher~2.0");
});

test("a line never starts with a separator, an ampersand or a spaced dash", () => {
  expect(shown("JAN 30 & 31, 2027 | 8:00 AM")).toBe("JAN~30~&~31,~2027~| 8:00~AM");
  expect(shown("Cybersecurity & CTF")).toBe("Cybersecurity~& CTF");
  expect(shown("the theme - then race")).toBe("the theme~- then race");
});

test("a phone number stays on one line", () => {
  expect(shown("+94 76 974 2864")).toBe("+94~76~974~2864");
});

test("forced line breaks and text without spaces are left alone", () => {
  expect(shown("8:00 AM\n(24 HOURS) | ON-SITE")).toBe("8:00~AM\n(24~HOURS)~| ON-SITE");
  for (const s of ["https://www.ucscgenz.lk", "2026-12-23T19:00:00+05:30", "#contact", "dinal@gmail.com"]) expect(tie(s)).toBe(s);
});

test("tieAll sets every string in the content, at any depth, and keeps its shape", () => {
  const out = tieAll({ a: "Top 10", list: [{ b: "8 AM" }, null], n: 3, flag: true });
  expect(out).toEqual({ a: `Top${NB}10`, list: [{ b: `8${NB}AM` }, null], n: 3, flag: true });
});
