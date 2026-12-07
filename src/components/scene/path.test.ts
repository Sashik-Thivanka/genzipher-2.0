import { expect, test } from "bun:test";
import { SURFACES } from "./carve/surfaces";
import { fitReadingShot } from "./fit";
import * as THREE from "three";
import { DOOR_SHOTS, HERO_PHONE_CLEAR, OBELISKS, PARTNER_FACE, PYLON, SHOT, SHOTS } from "./layout";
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

test("on a phone the hero's temple stands in the clear band above its text, below the header", () => {
  const HEADER = 72; // --header-h: 4.5rem
  for (const vp of [
    { w: 360, h: 740 },
    { w: 390, h: 844 },
    { w: 430, h: 932 },
  ]) {
    const pose = pathPose(SHOT.hero, vp);
    const cam = new THREE.PerspectiveCamera(pose.fov, vp.w / vp.h, 0.1, 2000);
    cam.position.set(...pose.p);
    cam.lookAt(...pose.t);
    cam.updateMatrixWorld();
    // The pylon's towers and the obelisks before it.
    const pts: [number, number, number][] = [];
    const half = PYLON.door / 2 + PYLON.towerW;
    for (const x of [-half, half]) for (const y of [0, PYLON.towerH]) for (const z of [PYLON.z, PYLON.z - PYLON.depth]) pts.push([x, y, z]);
    for (const [x, z, h] of OBELISKS.slice(0, 2)) for (const y of [0, h]) pts.push([x, y, z]);
    const ys = pts.map((q) => ((1 - new THREE.Vector3(...q).project(cam).y) / 2) * vp.h);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(HEADER + 4);
    expect(Math.max(...ys)).toBeLessThanOrEqual(HEADER + HERO_PHONE_CLEAR * vp.h - 4);
  }
});

test("on a phone the partner tablets fill the band between the chapter's heading and its copy", () => {
  // The band is the carved list's room on a phone (Partners.tsx: 42svh, centred with its heading and copy).
  // The tablets fill it as far as the legibility floor needs (7 px x-height at 360x740), edge to edge on 390.
  for (const vp of [
    { w: 360, h: 740 },
    { w: 390, h: 844 },
    { w: 430, h: 932 },
  ]) {
    const pose = pathPose(SHOT.partners, vp);
    const cam = new THREE.PerspectiveCamera(pose.fov, vp.w / vp.h, 0.1, 1000);
    cam.position.set(...pose.p);
    cam.lookAt(...pose.t);
    cam.updateMatrixWorld();
    const xs: number[] = [];
    const ys: number[] = [];
    for (const s of SURFACES.filter((x) => x.id.startsWith("partner-"))) {
      const e = new THREE.Euler(...s.rotation, "YXZ");
      const f = PARTNER_FACE.tall;
      for (const [r, u] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const v = new THREE.Vector3(...s.center)
          .addScaledVector(new THREE.Vector3(1, 0, 0).applyEuler(e), (r * f.w) / 2)
          .addScaledVector(new THREE.Vector3(0, 1, 0).applyEuler(e), (u * f.h) / 2)
          .project(cam);
        xs.push((v.x + 1) / 2);
        ys.push((1 - v.y) / 2);
      }
    }
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0.31);
    expect(Math.max(...ys)).toBeLessThanOrEqual(0.7);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0.012);
    expect(Math.max(...xs)).toBeLessThanOrEqual(0.988);
  }
});
