import { expect, test } from "bun:test";
import { SURFACES } from "./carve/surfaces";
import { fitReadingShot } from "./fit";
import { DOOR_SHOTS, SHOT, SHOTS } from "./layout";
import { ESTIMATE } from "./carve/legibility";
import { pathFor, pathPose, setFitMeasure } from "./path";

test("a shot's wide pose is its own position and target", () => {
  const s = SHOTS[SHOT.partners];
  const pose = pathPose(SHOT.partners, { w: 1600, h: 900 });
  for (let k = 0; k < 3; k++) {
    expect(pose.p[k]).toBeCloseTo(s.p[k], 4);
    expect(pose.t[k]).toBeCloseTo(s.t[k], 4);
  }
});

test("on a phone a shot with pTall stands there (before stepping back along the view)", () => {
  const s = SHOTS[SHOT.partners];
  expect(s.pTall).toBeDefined();
  const pose = pathPose(SHOT.partners, { w: 390, h: 844 });
  // Stepping back moves along the view axis from pTall toward the camera side; x stays on pTall's line.
  const tt = s.tTall ?? s.t;
  const dir = [s.pTall![0] - tt[0], s.pTall![1] - tt[1], s.pTall![2] - tt[2]];
  const len = Math.hypot(...dir);
  const k = (pose.p[2] - s.pTall![2]) / (dir[2] / len);
  for (let i = 0; i < 3; i++) expect(pose.p[i]).toBeCloseTo(s.pTall![i] + (dir[i] / len) * k, 3);
  expect(k).toBeGreaterThan(0);
});

test("pathFor caches by viewport", () => {
  const a = pathFor({ w: 390, h: 844 });
  expect(pathFor({ w: 390, h: 844 })).toBe(a);
  const b = pathFor({ w: 1440, h: 900 });
  expect(b).not.toBe(a);
  expect(pathFor({ w: 1440, h: 900 })).toBe(b);
});

test("doors are on the corridor's axis", () => {
  for (const shot of DOOR_SHOTS) expect(Math.abs(pathPose(shot, { w: 390, h: 844 }).p[0])).toBeLessThan(1e-6);
});

test("a reading shot stands where its carving is fitted", () => {
  for (const vp of [
    { w: 390, h: 844 },
    { w: 1440, h: 900 },
  ]) {
    for (const s of SURFACES.filter((x) => x.frame)) {
      const pose = pathPose(s.read(), vp);
      const fit = fitReadingShot(s, vp, pose.fov);
      for (let k = 0; k < 3; k++) {
        expect(pose.p[k]).toBeCloseTo(fit.p[k], 4);
        expect(pose.t[k]).toBeCloseTo(fit.t[k], 4);
      }
    }
  }
});

test("setFitMeasure re-fits the reading shots to the fonts' measure, and leaves the rest", () => {
  const vp = { w: 844, h: 390 };
  const read = SHOT.pillar3;
  const before = pathPose(read, vp);
  const hero = pathPose(SHOT.hero, vp);
  try {
    setFitMeasure((t, _f, s) => t.length * s * 0.7);
    const wide = pathPose(read, vp);
    // Wider letters set smaller: the camera stands nearer to keep them legible.
    expect(wide.p[2]).toBeLessThan(before.p[2] - 0.05);
    expect(pathPose(SHOT.hero, vp)).toEqual(hero);
  } finally {
    setFitMeasure(ESTIMATE);
  }
  expect(pathPose(read, vp)).toEqual(before);
});
