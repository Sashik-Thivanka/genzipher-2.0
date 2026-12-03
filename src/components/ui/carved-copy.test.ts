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

test("copy shows where the stone is too small to read at this viewport", () => {
  expect(css).toMatch(/html\[data-scene="ready"\][^{]*\[data-carved\]\[data-legible="false"\][^{]*\{[^}]*opacity:\s*1/);
  // It must come after the rule that hides carved copy, so it wins.
  expect(css.indexOf('[data-legible="false"]')).toBeGreaterThan(css.indexOf('html[data-scene="ready"]:not([data-carving="off"]) [data-carved]'));
});
