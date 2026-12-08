import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { SURFACES } from "./carve/surfaces";
import { fitReadingShot, HEADER_PX, railPx, type Viewport } from "./fit";
import { layoutCarving } from "./carve/layout";
import { ESTIMATE, TARGET_X_HEIGHT_PX, xHeightPx } from "./carve/legibility";
import { DOOR_SHOTS, DOOR_Z, layoutClass } from "./layout";
import { pathPose } from "./path";
import { crumbleAt } from "./sand/crumble";

const surface = (id: string) => SURFACES.find((s) => s.id === id)!;

/** Project a point on the face (metres right and up of its centre) to CSS px. */
function project(id: string, vp: Viewport, right: number, up: number) {
  const s = surface(id);
  const pose = fitReadingShot(s, vp, 52);
  const cam = new THREE.PerspectiveCamera(pose.fov, vp.w / vp.h, 0.1, 1000);
  cam.position.set(...pose.p);
  cam.lookAt(...pose.t);
  cam.updateMatrixWorld();
  const e = new THREE.Euler(...s.rotation, "YXZ");
  const r = new THREE.Vector3(1, 0, 0).applyEuler(e);
  const u = new THREE.Vector3(0, 1, 0).applyEuler(e);
  const v = new THREE.Vector3(...s.center).addScaledVector(r, right).addScaledVector(u, up).project(cam);
  return { x: ((v.x + 1) / 2) * vp.w, y: ((1 - v.y) / 2) * vp.h };
}

test("a fitted shot looks along the face's normal", () => {
  for (const id of ["about", "door-2", "round-1", "pillar-3"]) {
    const s = surface(id);
    const pose = fitReadingShot(s, { w: 390, h: 844 }, 52);
    const d = new THREE.Vector3(...pose.t).sub(new THREE.Vector3(...pose.p)).normalize();
    expect(d.dot(new THREE.Vector3(...s.normal))).toBeCloseTo(-1, 6);
  }
});

test("the inscription's centre lands at the usable frame's centre", () => {
  for (const vp of [
    { w: 390, h: 844 },
    { w: 1440, h: 900 },
  ]) {
    const uw = vp.w - railPx(vp.w);
    const uh = vp.h - HEADER_PX;
    for (const id of ["about", "chapter", "door-0", "door-5", "round-0"]) {
      const c = project(id, vp, 0, 0);
      expect(Math.abs(c.x - uw / 2)).toBeLessThan(0.02 * uw);
      // Centred vertically: the inscription itself, or the whole stone where the shot keeps it.
      const s = surface(id);
      const f = s.frame![layoutClass(vp.w / vp.h)];
      const stone = project(id, vp, 0, f.cy);
      const off = Math.min(Math.abs(c.y - (HEADER_PX + uh / 2)), Math.abs(stone.y - (HEADER_PX + uh / 2)));
      expect(off).toBeLessThan(0.02 * uh);
    }
  }
});

test("keeps the whole stone when its text is 9 px there", () => {
  const vp = { w: 1440, h: 900 };
  const f = surface("pillar-1").frame!.wide;
  const top = project("pillar-1", vp, 0, f.cy + f.h / 2);
  const bottom = project("pillar-1", vp, 0, f.cy - f.h / 2);
  expect(top.y).toBeGreaterThan(HEADER_PX);
  expect(bottom.y).toBeLessThan(vp.h);
});

test("moves in for the dense stelae on a phone: until the text reaches 9 px or the inscription fills the frame", () => {
  const vp = { w: 360, h: 740 };
  const uw = vp.w - railPx(vp.w);
  const uh = vp.h - HEADER_PX;
  for (const id of ["about", "chapter", "round-0", "round-1"]) {
    const s = surface(id);
    const face = s.faces.tall;
    const iw = face.w / 2 - face.pad;
    const ih = face.h / 2 - face.pad;
    // On its limiting side (a tall stela is narrower than a phone's frame: its height).
    const fill = Math.max(
      (project(id, vp, iw, 0).x - project(id, vp, -iw, 0).x) / uw,
      (project(id, vp, 0, -ih).y - project(id, vp, 0, ih).y) / uh,
    );
    const body = layoutCarving(s.blocks(), face, ESTIMATE, s.opts).bodySize;
    const px = xHeightPx(s, body, fitReadingShot(s, vp, 52), vp.h).px;
    expect(px >= TARGET_X_HEIGHT_PX - 0.01 || fill >= 0.9).toBe(true);
    // Moving in costs the stela's arch: the whole stone no longer fits.
    const f = s.frame!.tall;
    if (px < TARGET_X_HEIGHT_PX - 0.01) expect(project(id, vp, 0, f.cy + f.h / 2).y).toBeLessThan(HEADER_PX);
  }
});

test("a door's slab is whole while it is read, on any screen", () => {
  const sizes = [
    [360, 740],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [2560, 1440],
  ];
  for (const [w, h] of sizes)
    DOOR_SHOTS.forEach((shot, i) => {
      expect(crumbleAt(DOOR_Z[i], pathPose(shot, { w, h }).p[2])).toBe(0);
    });
});

test("HEADER_PX is the header's height in globals.css", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const rem = Number(css.match(/--header-h:\s*([\d.]+)rem/)![1]);
  expect(HEADER_PX).toBe(rem * 16);
});
