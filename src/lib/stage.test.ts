import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { SHOT } from "@/components/scene/layout";
import { coverage, depthIn, depthOut, ENTER_LINE, EXIT_LINE, EXIT_SPAN, HEADING_EXIT, lightAt, pageTextOn, readingNow, reportReading, restingEnter, restingExit, TEXT_YIELD, veilAt, veilCover, veilHoles, veils, veilWeight } from "./stage";

const VH = 1000;

describe("depthIn", () => {
  test("is 0 below the fold and 1 from the enter line up", () => {
    expect(depthIn(VH + 50, VH)).toBe(0);
    expect(depthIn(VH, VH)).toBe(0);
    expect(depthIn(VH * ENTER_LINE, VH)).toBe(1);
    expect(depthIn(0, VH)).toBe(1);
  });

  test("rises smoothly in between", () => {
    const mid = depthIn(VH * (1 + ENTER_LINE) / 2, VH);
    expect(mid).toBeCloseTo(0.5, 5);
    for (let top = VH; top > VH * ENTER_LINE; top -= 10) {
      expect(depthIn(top - 10, VH)).toBeGreaterThanOrEqual(depthIn(top, VH));
    }
  });

  test("a lagged block arrives later", () => {
    const top = VH * 0.85;
    expect(depthIn(top, VH, ENTER_LINE, 2)).toBeLessThan(depthIn(top, VH, ENTER_LINE, 0));
  });
});

describe("depthOut", () => {
  test("is 0 until the bottom passes the exit line, then 1 near the top", () => {
    expect(depthOut(VH * EXIT_LINE + 1, VH)).toBe(0);
    expect(depthOut(VH * (EXIT_LINE - EXIT_SPAN), VH)).toBe(1);
    expect(depthOut(-200, VH)).toBe(1);
  });

  test("a gate's details leave earlier with a higher exit line", () => {
    const bottom = VH * 0.4;
    expect(depthOut(bottom, VH, 0.56)).toBeGreaterThan(0);
    expect(depthOut(bottom, VH)).toBe(0);
  });
});

describe("coverage", () => {
  test("is the share of the viewport a section fills", () => {
    expect(coverage(0, 3000, 500, VH)).toBe(1);
    expect(coverage(1200, 800, 500, VH)).toBeCloseTo(0.3, 5);
    expect(coverage(2000, 500, 0, VH)).toBe(0);
  });
});

test("the veil reaches full strength before its section fills half the view", () => {
  expect(veilWeight(0)).toBe(0);
  expect(veilWeight(0.45)).toBe(1);
  expect(veilWeight(1)).toBe(1);
});

describe("lightAt", () => {
  test("moonlight in the desert, torchlight inside, sunrise at the end", () => {
    const desert = lightAt(0);
    const hall = lightAt(SHOT.anubis);
    const dawn = lightAt(SHOT.contact);
    // Moonlight is a near-neutral grey (the palette has no blue night); torchlight is far warmer.
    expect(Math.max(...desert.glow) - Math.min(...desert.glow)).toBeLessThan(30);
    expect(hall.glow[0] - hall.glow[2]).toBeGreaterThan(desert.glow[0] - desert.glow[2] + 60);
    expect(dawn.dawn).toBe(1);
    expect(desert.veil).toEqual([28, 20, 17]); // umber canvas
    expect(hall.veil[0]).toBeGreaterThan(hall.veil[2]); // warm stone dark, not navy
  });
});

test("a chapter heading stays whole until its bottom nears the header, then recedes", () => {
  // 0.15 of the view is just under a phone's 72 px header (0.085-0.1 of the view).
  expect(depthOut(VH * 0.15, VH, HEADING_EXIT)).toBe(0);
  expect(depthOut(VH * 0.3, VH, HEADING_EXIT)).toBe(0);
  expect(depthOut(VH * 0.06, VH, HEADING_EXIT)).toBeGreaterThan(0);
  expect(depthOut(VH * 0.02, VH, HEADING_EXIT)).toBe(1);
});

describe("restingExit", () => {
  test("a block resting above its exit line leaves from where it rests, not before", () => {
    // Bottom at 28% of a phone's first view, exit line at 62%.
    const exit = restingExit(0.62, 280, VH);
    expect(depthOut(280, VH, exit)).toBe(0);
    expect(depthOut(200, VH, exit)).toBeGreaterThan(0);
  });

  test("blocks below the first view keep their exit line", () => {
    expect(restingExit(0.34, 2400, VH)).toBe(0.34);
  });
});

test("a block resting at the bottom edge of the first view is fully in on load", () => {
  const top = VH * 0.97;
  expect(depthIn(top, VH, restingEnter(ENTER_LINE, top, VH))).toBe(1);
  expect(restingEnter(ENTER_LINE, 3000, VH)).toBe(ENTER_LINE);
});

test("copy carved into the stone needs no veil: only the page's own text on screen counts", () => {
  const vh = 800;
  // A chapter filling the view whose copy is almost all carved (a tablet), with a little page text above it.
  const zones = [{ top: 0, height: 1600, kind: "right" as const }];
  const carved = [{ top: 100, height: 700 }];
  const sums = veilCover(zones, carved, 0, vh);
  expect(sums.right).toBeCloseTo(100 / vh, 6);
  // With no carving live, the whole chapter counts.
  expect(veilCover(zones, [], 0, vh).right).toBe(1);
  // Carved copy off screen takes nothing away.
  expect(veilCover(zones, [{ top: 1200, height: 300 }], 0, vh).right).toBe(1);
  // Never below nothing.
  expect(veilCover(zones, [{ top: 0, height: 800 }, { top: 0, height: 800 }], 0, vh).right).toBe(0);
});

test("a chapter over the sunrise's glare deepens the veil by its share of the view", () => {
  const vh = 800;
  // The FAQ (deep) half on screen below a plain chapter.
  const zones = [
    { top: 0, height: 400, kind: "left" as const },
    { top: 400, height: 2000, kind: "left" as const, deep: true },
  ];
  const sums = veilCover(zones, [], 0, vh);
  expect(sums.left).toBe(1);
  expect(sums.deep).toBeCloseTo(0.5, 6);
  // No deep chapter on screen, no deepening.
  expect(veilCover(zones.slice(0, 1), [], 0, vh).deep).toBe(0);
});

test("a reading stop whose only text the stone carries needs no veil", () => {
  const vh = 800;
  // A door: its stop fills the view; its copy (a third of it) is carved and legible.
  const zones = [{ top: 0, height: 4000, kind: "left" as const }];
  const door = { top: 0, height: 800, legible: ["true"], pageText: false };
  expect(veilCover(zones, veilHoles([door]), 0, vh).left).toBe(0);
  // Not yet painted (its copy reads on its own backdrop): no veil either.
  expect(veilHoles([{ ...door, legible: [undefined] }])).toHaveLength(1);
  // Too small to read here: the copy shows on the veil.
  expect(veilHoles([{ ...door, legible: ["false"] }])).toHaveLength(0);
  // The empty room the camera stops in before a pillar has no text to veil.
  expect(veilHoles([{ top: 0, height: 360, legible: [], pageText: false }])).toHaveLength(1);
  // A block with page text of its own keeps its veil.
  expect(veilHoles([{ ...door, pageText: true }])).toHaveLength(0);
});

test("the veil yields to a carving being read: the stone is lit and carries the copy", () => {
  expect(veilAt(1, 0)).toBe(veilWeight(1));
  expect(veilAt(1, 1)).toBe(0);
  expect(veilAt(0.45, 0.5)).toBeCloseTo(0.5, 9);
  expect(veilAt(0.2, 0.25)).toBeCloseTo(veilWeight(0.2) * 0.75, 9);
});

test("the view's reading level is the strongest any carved face reports", () => {
  expect(readingNow()).toBe(0);
  reportReading("door-0", 0.4);
  reportReading("door-1", 0.9);
  expect(readingNow()).toBe(0.9);
  reportReading("door-1", null);
  expect(readingNow()).toBe(0.4);
  reportReading("door-0", null);
  expect(readingNow()).toBe(0);
});

test("while a chapter's own page text is on screen, its veil yields to a carving being read only part way", () => {
  // The Partners stop: its heading over the dawn sky and the tablets being read share the view.
  expect(veilAt(1, 1)).toBe(0);
  expect(veilAt(1, 1, true)).toBeCloseTo(1 - TEXT_YIELD);
  expect(TEXT_YIELD).toBeGreaterThan(0);
  expect(TEXT_YIELD).toBeLessThan(1);
  // A faint reading level yields no more than it would without the text.
  expect(veilAt(1, 0.2, true)).toBeCloseTo(0.8);
});

test("page text counts for its veil while it shows: on screen and not faded out", () => {
  const vh = 800;
  const at = (top: number, kind: "left" | "center" | "bottom", opacity = 1, deep = false) => ({ top, height: 80, kind, deep, opacity });
  expect([...pageTextOn([at(100, "left")], 0, vh)]).toEqual(["left"]);
  // Below the view, or faded out: it doesn't count.
  expect([...pageTextOn([at(900, "center"), at(300, "bottom", 0.05)], 0, vh)]).toEqual([]);
  // Text in a deep chapter counts for the deep veil too.
  expect([...pageTextOn([at(100, "left", 1, true)], 0, vh)].sort()).toEqual(["deep", "left"]);
  // Text outside any veiled chapter (the hero) counts for none.
  expect([...pageTextOn([{ top: 100, height: 80, kind: undefined, deep: false, opacity: 1 }], 0, vh)]).toEqual([]);
});

test("page text sharing the view with a carving being read: a side veil returns, a phone's text carries its own halo", () => {
  const sums = { left: 1, right: 0, center: 0, bottom: 0, deep: 0 };
  // The Partners stop, tablets read. A wide screen's left veil darkens only the copy's side: it
  // returns in full. A phone's even veil would cover the tablets too: it yields, and the text loses
  // that much veil, which its halo makes up (globals.css, --veil-lost).
  const at = veils(sums, 1, new Set(["left"] as const));
  expect(at.left).toBe(1);
  expect(at.even).toBe(0);
  expect(at.lost).toBe(1);
  // No page text on screen: every veil yields to the carving, and no text has lost anything.
  const bare = veils(sums, 1, new Set());
  expect([bare.left, bare.even, bare.lost]).toEqual([0, 0, 0]);
  // Nothing being read: no veil yields.
  expect(veils(sums, 0, new Set(["left"] as const))).toMatchObject({ left: 1, even: 1, lost: 0 });
  // The centre and bottom veils lie over the carving on wide screens too: half way.
  expect(veils({ ...sums, left: 0, center: 1 }, 1, new Set(["center"] as const)).center).toBeCloseTo(1 - TEXT_YIELD);
});

test("text that lost its veil to a carving being read carries a deeper halo on phones", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const phones = css.slice(css.indexOf("@media (max-width: 63.99rem)"));
  expect(phones).toMatch(/\.display\s*\{[^}]*text-shadow:[^}]*var\(--veil-lost/);
  expect(phones).toMatch(/\[data-depth\]\s*\{[^}]*text-shadow:[^}]*var\(--veil-lost/);
});
