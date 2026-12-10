import { describe, expect, test } from "bun:test";
import { activeAt, buildKnots, chapterStarts, computeAnchors, doorCounter, heightWatch, holdSpan, progressAlong, progressFor, READ_GAP, scrollForProgress } from "./journey";

const VIEWPORT = 800;

describe("computeAnchors", () => {
  test("anchors the first chapter at 0 and the rest at their centres", () => {
    const sections = [
      { top: 0, height: 800 },
      { top: 800, height: 700 },
      { top: 1800, height: 800 },
    ];
    // Centre of section 2 (1150) meets the viewport centre (400) at 750; a
    // footer below section 3 makes the page scroll further than its anchor.
    expect(computeAnchors(sections, VIEWPORT, 2200)).toEqual([0, 750, 1800]);
  });

  test("centres a block that fits in the view below the header, not under it", () => {
    // 600 tall fits below a 72 px header (728 left): its centre meets that area's centre (72 + 364 = 436).
    const sections = [
      { top: 0, height: 800 },
      { top: 2000, height: 600 },
    ];
    expect(computeAnchors(sections, VIEWPORT, 5000, 72)).toEqual([0, 2000 + 300 - 436]);
  });

  test("starts a block taller than the view below the header at its top, just under the header", () => {
    // 1200 tall: its top sits READ_GAP of the view below the header, so its heading reads at the stop.
    const sections = [
      { top: 0, height: 800 },
      { top: 2000, height: 1200 },
    ];
    expect(computeAnchors(sections, VIEWPORT, 5000, 72)).toEqual([0, 2000 - 72 - READ_GAP * VIEWPORT]);
  });

  test("a block that reserves room for the scene above its text stays centred, however tall", () => {
    // The prize chamber's anchor: half a view of room for the pillars, then the heading.
    const sections = [
      { top: 0, height: 800 },
      { top: 2000, height: 1000, center: true },
    ];
    expect(computeAnchors(sections, VIEWPORT, 5000, 72)).toEqual([0, 2000 + 500 - 436]);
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

const stops = (ys: number[], ps?: number[]) => ys.map((y, i) => ({ y, hold: 0, p: ps ? ps[i] : i }));

describe("buildKnots and progressAlong", () => {
  const anchors = [0, 1000, 2000, 3000, 4000];

  test("without waypoints or holds, matches the chapter mapping", () => {
    const knots = buildKnots(stops(anchors), []);
    for (const y of [0, 500, 1500, 2999, 4000]) expect(progressAlong(y, knots)).toBeCloseTo(progressFor(y, anchors), 9);
  });

  test("lands each chapter on its shot, so the camera passes unmapped shots between chapters", () => {
    const knots = buildKnots(stops([0, 1000, 2000], [0, 1, 3]), []);
    expect(knots.map((k) => k.p)).toEqual([0, 1, 3]);
    expect(progressAlong(1500, knots)).toBe(2);
  });

  test("a hold is a flat stretch at its shot", () => {
    const k = buildKnots([{ y: 0, hold: 0, p: 0 }, { y: 1000, hold: 400, p: 1 }, { y: 2000, hold: 0, p: 2 }], []);
    expect(progressAlong(800, k)).toBe(1);
    expect(progressAlong(1200, k)).toBe(1);
    expect(progressAlong(1600, k)).toBeCloseTo(1.5, 5);
  });

  test("chapter stops inside a waypoint group are dropped, others kept", () => {
    const chapters = [{ y: 0, hold: 0, p: 0 }, { y: 1000, hold: 0, p: 5 }, { y: 3000, hold: 0, p: 8 }, { y: 5000, hold: 0, p: 11 }];
    const doors = [5.2, 5.4, 5.6].map((p, i) => ({ y: 1500 + i * 300, hold: 0, p, group: "doors" }));
    const rounds = [{ y: 2800, hold: 100, p: 7, group: "format" }, { y: 3300, hold: 100, p: 9, group: "format" }];
    const k = buildKnots(chapters, [...doors, ...rounds]);
    expect(k.map((x) => x.p)).toEqual([0, 5, 5.2, 5.4, 5.6, 7, 7, 9, 9, 11]);
  });

  test("holds survive re-measure at another viewport", () => {
    const k = buildKnots([{ y: 0, hold: 0, p: 0 }, { y: 700, hold: 900, p: 1 }, { y: 1500, hold: 0, p: 2 }], []);
    for (let i = 1; i < k.length; i++) {
      expect(k[i].y).toBeGreaterThan(k[i - 1].y);
      expect(k[i].p).toBeGreaterThanOrEqual(k[i - 1].p);
    }
  });

  test("stays increasing when a waypoint is out of order", () => {
    const knots = buildKnots(stops(anchors), [
      { y: 1500, hold: 0, p: 1.5, group: "g" },
      { y: 1400, hold: 0, p: 1.6, group: "g" },
    ]);
    for (let i = 1; i < knots.length; i++) {
      expect(knots[i].y).toBeGreaterThan(knots[i - 1].y);
      expect(knots[i].p).toBeGreaterThanOrEqual(knots[i - 1].p);
    }
  });
});

test("overlapping waypoint holds shrink so every waypoint still holds, with travel between them", () => {
  // Holds of 540 px on stops 345 px apart: as laid out, each would swallow the next one's start.
  const doors = [0, 1, 2].map((i) => ({ y: 1000 + i * 345, hold: 540, p: 6 + i * 0.3, group: "doors" }));
  const knots = buildKnots([{ y: 0, hold: 0, p: 0 }], doors);
  for (const d of doors) {
    const at = knots.filter((k) => k.p === d.p);
    expect(at).toHaveLength(2);
    expect(at[1].y - at[0].y).toBeGreaterThan(0);
  }
  // Between one door's hold and the next there is still scroll to travel on.
  const p = doors.map((d) => knots.filter((k) => k.p === d.p));
  for (let i = 1; i < p.length; i++) expect(p[i][0].y - p[i - 1][1].y).toBeGreaterThanOrEqual(345 * 0.4 - 1e-6);
});

test("scrollForTarget inverts the scroll → progress curve, landing mid-hold on a held stop", async () => {
  const { scrollForTarget } = await import("./journey");
  const knots = buildKnots(
    [
      { y: 0, hold: 0, p: 0 },
      { y: 1000, hold: 200, p: 1 },
      { y: 2000, hold: 0, p: 2 },
    ],
    [],
  );
  for (const p of [0, 0.3, 0.75, 1.4, 2]) expect(progressAlong(scrollForTarget(p, knots), knots)).toBeCloseTo(p, 6);
  expect(scrollForTarget(1, knots)).toBeCloseTo(1000, 6);
  expect(scrollForTarget(-1, knots)).toBe(0);
  expect(scrollForTarget(9, knots)).toBe(2000);
});

test("a phone's toolbar showing or hiding is not a resize that should move the visitor", async () => {
  const { reflowsChapters } = await import("./journey");
  // Toolbar: same width, a little shorter or taller, on a touch screen.
  expect(reflowsChapters({ w: 390, h: 844 }, { w: 390, h: 780 }, true)).toBe(false);
  // Rotation, on a touch screen.
  expect(reflowsChapters({ w: 390, h: 844 }, { w: 844, h: 390 }, true)).toBe(true);
  // Desktop: any change, a height-only drag included.
  expect(reflowsChapters({ w: 1440, h: 900 }, { w: 1440, h: 860 }, false)).toBe(true);
  expect(reflowsChapters({ w: 1440, h: 900 }, { w: 1440, h: 900 }, false)).toBe(false);
});

describe("heightWatch", () => {
  /** A scheduler the test runs by hand. */
  function manual() {
    const queue: (() => void)[] = [];
    let cancelled = 0;
    return {
      schedule: (fn: () => void) => {
        queue.push(fn);
        const i = queue.length - 1;
        return () => {
          queue[i] = () => {};
          cancelled++;
        };
      },
      run: () => queue.splice(0).forEach((f) => f()),
      get cancelled() {
        return cancelled;
      },
    };
  }

  test("a change in the page's height re-measures once it settles; the same height does nothing", () => {
    const m = manual();
    let measured = 0;
    const seen = heightWatch(() => measured++, m.schedule);
    seen(1000); // the first height is the one already measured
    m.run();
    expect(measured).toBe(0);
    seen(1200);
    seen(1260); // still growing: one re-measure, after the last change
    m.run();
    expect(measured).toBe(1);
    seen(1260);
    m.run();
    expect(measured).toBe(1);
    seen(1259.6); // sub-pixel jitter
    m.run();
    expect(measured).toBe(1);
  });
});

test("a chapter stays active through its waypoints", () => {
  const starts = chapterStarts([0, 1000, 3000], [0, 2400, 3000]);
  expect(starts).toEqual([0, 500, 2700]);
  expect(activeAt(0, starts)).toBe(0);
  expect(activeAt(499, starts)).toBe(0);
  expect(activeAt(500, starts)).toBe(1);
  // Past its anchor, but still among its waypoints (the doors, the pillars): still that chapter.
  expect(activeAt(2500, starts)).toBe(1);
  expect(activeAt(2800, starts)).toBe(2);
  expect(activeAt(99999, starts)).toBe(2);
});

test("the door counter names the door whose hold is nearest, while the corridor is on screen", () => {
  const doors = [1000, 1800, 2600, 3400, 4200, 5000];
  expect(doorCounter(1000, doors, 800)).toBe(1);
  expect(doorCounter(1390, doors, 800)).toBe(1);
  expect(doorCounter(1410, doors, 800)).toBe(2);
  expect(doorCounter(2600, doors, 800)).toBe(3);
  expect(doorCounter(5300, doors, 800)).toBe(6);
  // Half a screen before the first door and after the last, the corridor is off screen.
  expect(doorCounter(599, doors, 800)).toBeNull();
  expect(doorCounter(5401, doors, 800)).toBeNull();
  expect(doorCounter(3000, [], 800)).toBeNull();
});

test("holdSpan finds where the curve holds at a stop, or null where it only passes through", () => {
  const knots = buildKnots(
    [
      { y: 0, hold: 0, p: 0 },
      { y: 2000, hold: 0, p: 9 },
    ],
    [
      { y: 600, hold: 300, p: 3, group: "doors" },
      { y: 1200, hold: 300, p: 4, group: "doors" },
    ],
  );
  expect(holdSpan(knots, 3)).toEqual([450, 750]);
  expect(holdSpan(knots, 4)).toEqual([1050, 1350]);
  expect(holdSpan(knots, 0)).toBeNull();
  expect(holdSpan(knots, 3.5)).toBeNull();
});
