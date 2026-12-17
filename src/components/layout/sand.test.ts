import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { HERO_LOGO_CENTRE, LOGO_ASPECT } from "@/components/scene/layout";
import { bandEdges, bandOf, fillRank, frontX, lockupRank, orderByRank, releaseAt } from "./sand";

test("the logo fills from the word's ends and edges inward, clumped by the noise", () => {
  // Same noise and grain: the ends and the edges come before the middle.
  expect(fillRank(0, 0.5, 0.5, 0.5)).toBeLessThan(fillRank(0.5, 0.5, 0.5, 0.5));
  expect(fillRank(0.5, 0, 0.5, 0.5)).toBeLessThan(fillRank(0.5, 0.5, 0.5, 0.5));
  // The noise moves a pixel a good way along the order, so the fill comes in clumps.
  expect(fillRank(0.5, 0.5, 0, 0.5)).toBeLessThan(fillRank(0.3, 0.5, 1, 0.5));
  for (const [x, y, n, g] of [[0, 0, 0, 0], [0.5, 0.5, 1, 1], [1, 1, 0.3, 0.7]]) {
    const r = fillRank(x, y, n, g);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(1);
  }
});

test("a lockup fills its name first, from the name's own ends inward, and the line under it last", () => {
  const share = 392 / 597;
  // The sponsor line sits in the box's corner, far from its centre, yet comes after all of the name.
  const lastOfName = lockupRank(0.5, share / 2, 1, 1, share);
  const firstOfLine = lockupRank(0.95, 0.99, 0, 0, share);
  expect(firstOfLine).toBeGreaterThan(lastOfName);
  // Within the name the ends still come first, measured on the name's box, not the lockup's.
  expect(lockupRank(0, share / 2, 0.5, 0.5, share)).toBeLessThan(lockupRank(0.5, share / 2, 0.5, 0.5, share));
  expect(lockupRank(0.5, share / 2, 0.5, 0.5, share)).toBeCloseTo(lockupRank(0.5, 0.5, 0.5, 0.5, 1), 6);
  for (const [x, y, n, g] of [[0, 0, 0, 0], [0.5, 0.5, 1, 1], [1, 1, 1, 1]]) {
    const r = lockupRank(x, y, n, g, share);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(1);
  }
});

test("the fill order sorts by rank, each pixel once", () => {
  const rank = Float32Array.from({ length: 5000 }, () => Math.random());
  const order = orderByRank(rank);
  expect(order).toHaveLength(5000);
  expect(new Set(order).size).toBe(5000);
  // Sorted to within one bin.
  for (let k = 1; k < order.length; k++) expect(rank[order[k]]).toBeGreaterThanOrEqual(rank[order[k - 1]] - 1 / 4096);
});

test("the logo blows away left to right, the middle rows first", () => {
  expect(releaseAt(0, 0.5)).toBeLessThan(releaseAt(0.5, 0.5));
  expect(releaseAt(0.5, 0.5)).toBeLessThan(releaseAt(1, 0.5));
  // Top and bottom edges trail the middle.
  expect(releaseAt(0.5, 0)).toBeGreaterThan(releaseAt(0.5, 0.5));
  expect(releaseAt(0.5, 1)).toBeCloseTo(releaseAt(0.5, 0), 10);
  // Every grain is released within one sweep.
  for (const nx of [0, 0.3, 1]) for (const ny of [0, 0.5, 1]) for (const j of [0, 1]) {
    const r = releaseAt(nx, ny, j);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThan(1);
  }
});

test("the drawn front is where a grain of average scatter lifts off", () => {
  for (const ny of [0, 0.25, 0.5, 0.9]) {
    for (const nx of [0.1, 0.5, 0.9]) {
      expect(frontX(releaseAt(nx, ny, 0.5), ny)).toBeCloseTo(nx, 10);
    }
  }
  // Before the sweep the whole logo stands; after it, none.
  expect(frontX(0, 0.5)).toBeLessThan(0);
  expect(frontX(1.2, 0.5)).toBeGreaterThan(1);
});

test("grain colours fall into bands of equal count", () => {
  const sorted = Float32Array.from({ length: 600 }, (_, i) => i).sort();
  const edges = bandEdges(sorted, 6);
  expect(edges).toHaveLength(5);
  const counts = [0, 0, 0, 0, 0, 0];
  for (const v of sorted) counts[bandOf(v, edges)]++;
  expect(counts).toEqual([100, 100, 100, 100, 100, 100]);
});

test("no painted poster: the scene layer only ever shows the live world over a plain field", () => {
  const layer = readFileSync("src/components/scene/SceneLayer.tsx", "utf8");
  expect(layer).not.toMatch(/ScenePoster|poster-/);
  const quality = readFileSync("src/lib/quality.ts", "utf8");
  // Only a browser without WebGL goes without the world: never Data Saver or a URL switch.
  expect(quality).not.toMatch(/saveData/);
  expect(quality).not.toMatch(/forced === "off"/);
});

test("the canvas samples one plain splash image and shares its layout", () => {
  const pre = readFileSync("src/components/layout/Preloader.tsx", "utf8");
  const hero = readFileSync("src/components/sections/Hero.tsx", "utf8");
  for (const src of [pre, hero]) {
    expect(src).toMatch(/className="hero-logo-slot"/);
    expect(src).toMatch(/className="hero-logo-box"/);
  }
  expect(hero.match(/genzipherplain\.svg/g)).toHaveLength(1);
  expect(pre).toContain("#splash-lockup img");
  expect(pre).not.toMatch(/<LogoPicture |<img /);
});

test("the hero is the logo and a scroll cue: no countdown, no copy", () => {
  const hero = readFileSync("src/components/sections/Hero.tsx", "utf8");
  expect(hero).not.toMatch(/Countdown|ActionButton|<p\b/);
  // The cue shows no text; it is a link to About, named for screen readers.
  expect(hero).toMatch(/href="#about"[^>]*\n?\s*aria-label=\{site\.hero\.scrollCue\}/);
  expect(existsSync("src/components/sections/Countdown.tsx")).toBe(false);
  expect(existsSync("src/lib/countdown.ts")).toBe(false);
});

test("the logo is centred where the hero shot expects: lower on a wide screen, a third down a portrait one", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(HERO_LOGO_CENTRE.tall).toBeCloseTo(1 / 3, 10);
  expect(css).toMatch(new RegExp(`--hero-logo-top: calc\\(100svh \\* ${HERO_LOGO_CENTRE.wide} - var\\(--hero-logo-w\\) \\* 0\\.1279\\)`));
  expect(css).toMatch(/@media \(orientation: portrait\) \{\s*:root \{[^}]*--hero-logo-top: calc\(100svh \/ 3 - var\(--hero-logo-w\) \* 0\.1279\)/);
  expect(LOGO_ASPECT / 2).toBeCloseTo(0.1279, 4);
});
