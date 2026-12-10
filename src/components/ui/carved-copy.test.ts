import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");

test("carved copy turns transparent only once its carving is on the stone and legible", () => {
  expect(css).toMatch(/html\[data-scene="ready"\]:not\(\[data-carving="off"\]\) \[data-carved\]\[data-legible="true"\]\s*\{[^}]*opacity:\s*0/);
  // No rule hides copy whose carving hasn't landed (no data-legible yet), but for a face freed on purpose.
  for (const [, selector] of css.matchAll(/([^{}]*)\{[^}]*opacity:\s*0[;\s]/g)) {
    if (selector.includes("[data-carved]") && !selector.includes("[data-freed]")) expect(selector).toContain('[data-legible="true"]');
  }
});

test("a sunk door's copy is hidden, not left behind, until its carving lands again", () => {
  expect(css).toMatch(
    /prefers-reduced-motion:\s*no-preference\)\s*\{[^@]*html\[data-scene="ready"\]:not\(\[data-carving="off"\]\) \[data-carved\]\[data-freed\]:not\(\[data-legible\]\)\s*\{[^}]*opacity:\s*0/,
  );
  const face = readFileSync("src/components/scene/carve/CarvedFace.tsx", "utf8");
  // Set only where a painted carving is freed on purpose; a carving landing again clears it.
  expect(face).toMatch(/setCarved\(null\);\s*markFreed\(surface\.id, true\)/);
  expect(face).toMatch(/el\.dataset\.legible = String\(legible\);[\s\S]{0,120}delete el\.dataset\.freed/);
});

test("carved copy that shows is plain text with a dark halo, never a card", () => {
  expect(css).toMatch(/\n\[data-carved\] \{\s*text-shadow:/);
  for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!selector.includes("[data-carved]")) continue;
    expect({ selector: selector.trim(), card: /background|box-shadow|border-radius|backdrop-filter/.test(body) }).toEqual({ selector: selector.trim(), card: false });
  }
  expect(css).not.toContain("--carved-backdrop");
});

test("reduced motion and a lost world show the copy", () => {
  expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*\[data-carved\][\s\S]*opacity:\s*1/);
  expect(css).not.toMatch(/data-scene="lost"[^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*0/);
});

test("copy shows when carvings are off (fonts failed)", () => {
  expect(css).toMatch(/html\[data-carving="off"\][^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*1/);
});

test("screen size never lifts carved text off its stone: only ink without contrast does", () => {
  const face = readFileSync("src/components/scene/carve/CarvedFace.tsx", "utf8");
  expect(face).toMatch(/const legible = useMemo\(\(\) => carvedContrast\(photoMean\) >= 4\.5, \[photoMean\]\);/);
  expect(face).not.toMatch(/MIN_X_HEIGHT_PX|xHeightPx/);
});

test("copy shows where the stone cannot carry it (ink without contrast)", () => {
  expect(css).toMatch(/html\[data-scene="ready"\][^{]*\[data-carved\]\[data-legible="false"\][^{]*\{[^}]*opacity:\s*1/);
  // It must come after the rule that hides carved copy, so it wins.
  expect(css.indexOf('[data-legible="false"]')).toBeGreaterThan(css.indexOf('html[data-scene="ready"]:not([data-carving="off"]) [data-carved]'));
});

test("a door's copy standing in for its carving is centred, as the carving is", () => {
  expect(css).toMatch(/html\[data-scene="ready"\] \[data-gate\] \[data-carved\]\[data-legible="false"\]\s*\{[^}]*text-align:\s*center/);
  expect(css).toMatch(/html\[data-scene="ready"\] \[data-gate\] \[data-carved\]\[data-legible="false"\] \[data-measure\]\s*\{[^}]*margin-inline:\s*auto/);
  // Only there: the copy keeps its left edge on the timeline otherwise.
  for (const [, selector] of css.matchAll(/([^{}]*)\{[^}]*text-align:\s*center/g)) {
    if (selector.includes("[data-gate]")) expect(selector).toContain('[data-legible="false"]');
  }
  expect(readFileSync("src/components/sections/Journey.tsx", "utf8")).toMatch(/<p data-measure className="[^"]*max-w-\[32rem\]/);
});

test("carved copy keeps its place in the layout whatever its state: the camera's stops are measured from it", () => {
  // Rules that apply to carved copy only in some states (scene ready, legible or not) may not change
  // its box: no padding, margin, border width, or size. The journey measures once; a box that grows
  // when the copy falls back to the page would leave every later stop where the page no longer is.
  const LAYOUT = /(^|[;{\s])(padding|margin(?!-inline)|border(-width)?|width|height|max-width|display|font-size|line-height)\s*:/;
  for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!selector.includes("[data-carved]") || !/data-(scene|legible|carving)/.test(selector)) continue;
    expect({ selector: selector.trim(), layout: LAYOUT.test(body) }).toEqual({ selector: selector.trim(), layout: false });
  }
});
