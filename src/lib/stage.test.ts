import { describe, expect, test } from "bun:test";
import { SHOT } from "@/components/scene/layout";
import { coverage, depthIn, depthOut, ENTER_LINE, EXIT_LINE, EXIT_SPAN, HEADING_EXIT, lightAt, restingEnter, restingExit, veilCover, veils, veilWeight } from "./stage";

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

test("a chapter over the sunrise's glare deepens the veil by its share of the view", () => {
  const vh = 800;
  // The FAQ (deep) half on screen below a plain chapter.
  const zones = [
    { top: 0, height: 400, kind: "left" as const },
    { top: 400, height: 2000, kind: "left" as const, deep: true },
  ];
  const sums = veilCover(zones, 0, vh);
  expect(sums.left).toBe(1);
  expect(sums.deep).toBeCloseTo(0.5, 6);
  // No deep chapter on screen, no deepening.
  expect(veilCover(zones.slice(0, 1), 0, vh).deep).toBe(0);
});

test("each veil follows its kind's cover; a phone's even veil stands in for the side and centre veils", () => {
  const v = veils({ left: 0.45, right: 0, center: 0.2, bottom: 1, deep: 0.1 });
  expect(v.left).toBe(1);
  expect(v.center).toBeCloseTo(veilWeight(0.2), 9);
  expect(v.bottom).toBe(1);
  // The bottom veil keeps its own on phones too.
  expect(v.even).toBe(1);
  expect(veils({ left: 0, right: 0, center: 0.2, bottom: 1, deep: 0 }).even).toBeCloseTo(veilWeight(0.2), 9);
  expect(v.deep).toBeCloseTo(veilWeight(0.1), 9);
});
