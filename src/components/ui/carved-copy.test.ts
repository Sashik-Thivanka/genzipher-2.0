import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");

test("carved copy is transparent only while the live world is ready", () => {
  expect(css).toMatch(/html\[data-scene="ready"\][^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*0/);
});

test("reduced motion and a lost world show the copy", () => {
  expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*\[data-carved\][\s\S]*opacity:\s*1/);
  expect(css).not.toMatch(/data-scene="lost"[^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*0/);
});

test("copy shows when carvings are off (fonts failed)", () => {
  expect(css).toMatch(/html\[data-carving="off"\][^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*1/);
});
