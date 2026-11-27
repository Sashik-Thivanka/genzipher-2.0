import { describe, expect, test } from "bun:test";
import { activeChapter, buildKnots, computeAnchors, progressAlong, progressFor, scrollForProgress } from "./journey";

const VIEWPORT = 800;

describe("computeAnchors", () => {
  test("anchors the first chapter at 0 and the rest at their centres", () => {
    const sections = [
      { top: 0, height: 800 },
      { top: 800, height: 1000 },
      { top: 1800, height: 800 },
    ];
    // Centre of section 2 (1300) meets the viewport centre (400) at 900; a
    // footer below section 3 makes the page scroll further than its anchor.
    expect(computeAnchors(sections, VIEWPORT, 2200)).toEqual([0, 900, 1800]);
  });

  test("clamps the last anchor to the end of the page", () => {
    const sections = [
      { top: 0, height: 800 },
      { top: 800, height: 800 },
    ];
    expect(computeAnchors(sections, VIEWPORT, 600)).toEqual([0, 600]);
  });

  test("clamps to the scrollable range and stays strictly increasing", () => {
    const sections = [
      { top: 0, height: 300 },
      { top: 300, height: 100 }, // centre above the viewport centre → clamps to 0
      { top: 400, height: 100 },
    ];
    const anchors = computeAnchors(sections, VIEWPORT, 0);
    expect(anchors[0]).toBe(0);
    for (let i = 1; i < anchors.length; i++) expect(anchors[i]).toBeGreaterThan(anchors[i - 1]);
  });
});

describe("progressFor", () => {
  const anchors = [0, 1000, 1500, 3000];

  test("is linear between anchors", () => {
    expect(progressFor(500, anchors)).toBe(0.5);
    expect(progressFor(1250, anchors)).toBe(1.5);
    expect(progressFor(2250, anchors)).toBe(2.5);
  });

  test("lands exactly on chapter indexes at anchors", () => {
    expect(progressFor(1000, anchors)).toBe(1);
    expect(progressFor(3000, anchors)).toBe(3);
  });

  test("clamps outside the page", () => {
    expect(progressFor(-50, anchors)).toBe(0);
    expect(progressFor(9999, anchors)).toBe(3);
  });

  test("handles a page too short to have chapters", () => {
    expect(progressFor(100, [0])).toBe(0);
  });
});

describe("activeChapter", () => {
  test("rounds to the nearest shot within range", () => {
    expect(activeChapter(1.49, 4)).toBe(1);
    expect(activeChapter(1.5, 4)).toBe(2);
    expect(activeChapter(7, 4)).toBe(3);
    expect(activeChapter(-1, 4)).toBe(0);
  });
});

describe("scrollForProgress", () => {
  const anchors = [0, 1000, 1500, 3000];

  test("inverts progressFor, fractions included", () => {
    for (const y of [0, 250, 1000, 1250, 2999, 3000]) {
      expect(scrollForProgress(progressFor(y, anchors), anchors)).toBeCloseTo(y, 6);
    }
  });

  test("clamps outside the journey", () => {
    expect(scrollForProgress(-2, anchors)).toBe(0);
    expect(scrollForProgress(9, anchors)).toBe(3000);
  });
});

describe("buildKnots and progressAlong", () => {
  const anchors = [0, 1000, 2000, 3000, 4000];

  test("without waypoints, matches the chapter mapping", () => {
    const knots = buildKnots(anchors, []);
    for (const y of [0, 500, 1500, 2999, 4000]) expect(progressAlong(y, knots)).toBeCloseTo(progressFor(y, anchors), 9);
  });

  test("waypoints reshape their stretch and replace chapter knots inside it", () => {
    // Gates between chapters 1 and 3: the chapter-2 knot (y 2000) is dropped.
    const knots = buildKnots(anchors, [
      { y: 1200, p: 1.4 },
      { y: 2600, p: 2.2 },
    ]);
    expect(knots.map((k) => k.p)).toEqual([0, 1, 1.4, 2.2, 3, 4]);
    expect(progressAlong(1200, knots)).toBeCloseTo(1.4, 9);
    expect(progressAlong(1900, knots)).toBeCloseTo(1.8, 9);
    expect(progressAlong(2600, knots)).toBeCloseTo(2.2, 9);
  });

  test("stays increasing when a waypoint is out of order", () => {
    const knots = buildKnots(anchors, [
      { y: 1500, p: 1.5 },
      { y: 1400, p: 1.6 },
    ]);
    for (let i = 1; i < knots.length; i++) {
      expect(knots[i].y).toBeGreaterThan(knots[i - 1].y);
      expect(knots[i].p).toBeGreaterThan(knots[i - 1].p);
    }
  });
});

describe("buildKnots with a chapter → shot map", () => {
  test("lands each chapter on its shot, so the camera passes unmapped shots between chapters", () => {
    const knots = buildKnots([0, 1000, 2000], [], [0, 1, 3]);
    expect(knots.map((k) => k.p)).toEqual([0, 1, 3]);
    // Halfway between chapters 1 and 2 the camera is at shot 2, the one no chapter composes.
    expect(progressAlong(1500, knots)).toBe(2);
  });

  test("falls back to the chapter index without a map", () => {
    expect(buildKnots([0, 1000], []).map((k) => k.p)).toEqual([0, 1]);
  });
});
