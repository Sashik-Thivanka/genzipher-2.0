import { expect, test } from "bun:test";
import { parseAccents } from "./accents";

test("marks the italic accent word and strips the markers", () => {
  expect(parseAccents("Read the riddle. Then *build* the answer.")).toEqual([
    { word: "Read", accent: false },
    { word: "the", accent: false },
    { word: "riddle.", accent: false },
    { word: "Then", accent: false },
    { word: "build", accent: true },
    { word: "the", accent: false },
    { word: "answer.", accent: false },
  ]);
});

test("an accent can span words and keep trailing punctuation", () => {
  expect(parseAccents("Raise the temple *with us*.")).toEqual([
    { word: "Raise", accent: false },
    { word: "the", accent: false },
    { word: "temple", accent: false },
    { word: "with", accent: true },
    { word: "us.", accent: true },
  ]);
});

test("plain titles have no accents", () => {
  expect(parseAccents("The CSSL GenZ Chapter").every((w) => !w.accent)).toBe(true);
});
