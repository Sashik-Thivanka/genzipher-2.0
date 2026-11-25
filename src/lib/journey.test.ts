import { describe, expect, test } from "bun:test";
import { activeChapter, computeAnchors, progressFor, scrollForProgress } from "./journey";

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
