import { expect, test } from "bun:test";
import { SURFACES } from "./carve/surfaces";
import { fitReadingShot } from "./fit";
import * as THREE from "three";
import { DOOR_SHOTS, HERO_LOGO_CENTRE, LOGO_ASPECT, MAST_X, MONUMENT, MONUMENT_TIERS, PARTNER_TIERS, partnerBlock, PYLON, PYRAMIDION, SHOT, SHOTS } from "./layout";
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

test("on every screen the hero's temple stands centred below the logo, masts and all", () => {
  const HEADER = 72; // --header-h: 4.5rem
  // globals.css: on a portrait screen the logo is min(90vw, 64rem) wide, else min(72vw, 64rem, 130svh).
  const portrait = (vp: { w: number; h: number }) => vp.h > vp.w;
  const logoW = (vp: { w: number; h: number }) => (portrait(vp) ? Math.min(0.9 * vp.w, 1024) : Math.min(0.72 * vp.w, 1024, 1.3 * vp.h));
  for (const vp of [
    { w: 1440, h: 900 },
    { w: 1280, h: 800 },
    { w: 1536, h: 864 },
    { w: 1920, h: 1080 },
    { w: 2560, h: 1440 },
    { w: 1366, h: 768 },
    { w: 1024, h: 768 },
    { w: 1024, h: 1366 },
    { w: 768, h: 1024 },
    { w: 844, h: 390 },
    { w: 932, h: 430 },
    { w: 360, h: 740 },
    { w: 390, h: 844 },
    { w: 430, h: 932 },
  ]) {
    const pose = pathPose(SHOT.hero, vp);
    const cam = new THREE.PerspectiveCamera(pose.fov, vp.w / vp.h, 0.1, 2000);
    cam.position.set(...pose.p);
    cam.lookAt(...pose.t);
    cam.updateMatrixWorld();
    const at = (q: [number, number, number]) => {
      const v = new THREE.Vector3(...q).project(cam);
      return { x: ((v.x + 1) / 2) * vp.w, y: ((1 - v.y) / 2) * vp.h };
    };
    const centre = (portrait(vp) ? HERO_LOGO_CENTRE.tall : HERO_LOGO_CENTRE.wide) * vp.h;
    const logoTop = centre - (logoW(vp) * LOGO_ASPECT) / 2;
    const logoBottom = centre + (logoW(vp) * LOGO_ASPECT) / 2;
    expect(logoTop).toBeGreaterThanOrEqual(HEADER);
    // The masts (31 m, in the pylon's niches) clear the logo; the temple's foot stays on screen.
    const masts = Math.min(...MAST_X.map((x) => at([x, 31, PYLON.z + 4]).y));
    expect(masts).toBeGreaterThanOrEqual(logoBottom + 0.02 * vp.h);
    expect(masts).toBeLessThanOrEqual(logoBottom + 0.12 * vp.h);
    // Its foot stays clear of the scroll cue at the bottom of the screen.
    expect(at([0, 0, PYLON.z]).y).toBeLessThanOrEqual(0.82 * vp.h);
    // Centred under the logo.
    expect(Math.abs(at([0, 10, PYLON.z]).x - vp.w / 2)).toBeLessThanOrEqual(0.02 * vp.w);
  }
});

/** The monument's outline in the world: each block's front corners and the capstone's tip. */
function monumentPoints() {
  const pts: THREE.Vector3[] = [];
  PARTNER_TIERS.forEach((_, i) => {
    const b = partnerBlock(i);
    for (const sx of [-1, 1]) for (const y of [b.tier.bottom, b.tier.bottom + b.tier.height]) pts.push(new THREE.Vector3(b.x + (sx * b.tier.blockW) / 2, y, b.tier.front));
  });
  const top = MONUMENT_TIERS[1];
  pts.push(new THREE.Vector3(MONUMENT.x, top.bottom + top.height + PYRAMIDION.plinth + PYRAMIDION.height, (top.front + MONUMENT.back) / 2));
  return pts;
}

/** Where the whole monument falls in the view at the partners' shot, in 0..1 of the width and height. */
function monumentOnScreen(vp: { w: number; h: number }) {
  const pose = pathPose(SHOT.partners, vp);
  const cam = new THREE.PerspectiveCamera(pose.fov, vp.w / vp.h, 0.1, 1000);
  cam.position.set(...pose.p);
  cam.lookAt(...pose.t);
  cam.updateMatrixWorld();
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of monumentPoints()) {
    const v = p.project(cam);
    xs.push((v.x + 1) / 2);
    ys.push((1 - v.y) / 2);
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

test("on a phone the whole monument stands in the band between the chapter's heading and its copy", () => {
  // The band is the carved list's room on a phone (Partners.tsx), capstone to foot, edge to edge.
  for (const vp of [
    { w: 360, h: 740 },
    { w: 390, h: 844 },
    { w: 430, h: 932 },
  ]) {
    const m = monumentOnScreen(vp);
    expect(m.x0).toBeGreaterThan(0.01);
    expect(m.x1).toBeLessThan(0.99);
    // Wide enough to see each tier; the blocks are read at their own stops.
    expect(m.x1 - m.x0).toBeGreaterThan(0.8);
    expect(m.y0).toBeGreaterThan(0.28);
    expect(m.y1).toBeLessThan(0.75);
  }
});

test("on a wide screen the whole monument stands right of the copy, under the header", () => {
  for (const vp of [
    { w: 1280, h: 720 },
    { w: 1440, h: 900 },
    { w: 1920, h: 1080 },
    { w: 844, h: 390 },
  ]) {
    const m = monumentOnScreen(vp);
    expect(m.x0).toBeGreaterThan(0.45);
    expect(m.x1).toBeLessThan(0.97);
    expect(m.y0).toBeGreaterThan(0.15);
    expect(m.y1).toBeLessThan(0.92);
  }
});
