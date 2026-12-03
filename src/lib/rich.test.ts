import { expect, test } from "bun:test";
import { parseRich } from "./rich";

test("splits **bold** runs from plain text", () => {
  expect(parseRich("with **GenZipher 2.0**, the hackathon")).toEqual([
    { text: "with ", bold: false },
    { text: "GenZipher 2.0", bold: true },
    { text: ", the hackathon", bold: false },
  ]);
});

test("plain text is one run", () => {
  expect(parseRich("no marks")).toEqual([{ text: "no marks", bold: false }]);
});
