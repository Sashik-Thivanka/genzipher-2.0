import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { HEADER_PX, railPx } from "../fit";
import { layoutClass } from "../layout";
import { pathPose, setFitMeasure } from "../path";
import { layoutCarving, type Measure } from "./layout";
import { carvedContrast, ESTIMATE, MIN_X_HEIGHT_PX, projectedPx, xHeightPx } from "./legibility";
import { SURFACES } from "./surfaces";

const mono = ESTIMATE;
const css = readFileSync("src/app/globals.css", "utf8");
/** Global Constraints' test viewports. */
const VIEWPORTS: readonly [number, number][] = [
  [360, 740],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];

test("projectedPx", () => {
  expect(projectedPx(0.1, 10, 60, 1000)).toBeCloseTo((0.1 / (2 * 10 * Math.tan(Math.PI / 6))) * 1000, 6);
});

test("thirteen carved surfaces, each with its reading pose", () => {
  expect(SURFACES.map((s) => s.id)).toEqual([
    "about",
    "chapter",
    ...[0, 1, 2, 3, 4, 5].map((i) => `door-${i}`),
    "round-0",
    "round-1",
    "pillar-1",
    "pillar-2",
    "pillar-3",
    ...[0, 1, 2, 3].map((i) => `partner-${i}`),
  ]);
});

/**
 * A landscape phone is too short for long copy on any stela: 326 px under the
 * header hold about 13 lines of 15 px text. There the page shows those
 * blocks' HTML copy instead (see CarvedFace). The four partner tablets are
 * framed together beside the chapter's copy, too far off to read in 390 px,
 * so they fall back there too; the doors and pillars must still read on stone.
 */
const SHORT_FALLBACK = new Set(["about", "chapter", "round-0", "round-1", "partner-0", "partner-1", "partner-2", "partner-3"]);

test("every carved surface is legible at its reading shot on every test viewport", () => {
  const failures: string[] = [];
  for (const s of SURFACES) {
    for (const [w, h] of VIEWPORTS) {
      const aspect = w / h;
      const face = s.faces[layoutClass(aspect)];
      const layout = layoutCarving(s.blocks(), face, mono, s.opts);
      const pose = pathPose(s.read(), { w, h });
      const { px, distance, facing } = xHeightPx(s, layout.bodySize, pose, h);
      const tag = `${s.id} @${w}x${h}`;
      if (h === 390 && SHORT_FALLBACK.has(s.id)) {
        if (px >= MIN_X_HEIGHT_PX && layout.fits) failures.push(`${tag}: legible after all; drop it from the fallback`);
        continue;
      }
      if (!layout.fits) failures.push(`${tag}: does not fit`);
      if (px < MIN_X_HEIGHT_PX - 1e-6)
        failures.push(
          `${tag}: x-height ${px.toFixed(1)} px (body ${layout.bodySize.toFixed(3)} m, ${distance.toFixed(1)} m away, facing ${facing.toFixed(2)})`,
        );
      // Hand-composed shots (the partner tablets) keep the whole face below the header.
      if (!s.frame && projectedPx(face.h, distance, pose.fov, h) * facing > h - HEADER_PX)
        failures.push(`${tag}: face taller than the frame`);
    }
  }
  expect(failures).toEqual([]);
});

/** A point on a surface's face, `right` and `up` metres from its centre, in CSS px at its reading shot. */
function onScreen(s: (typeof SURFACES)[number], w: number, h: number, right: number, up: number) {
  const pose = pathPose(s.read(), { w, h });
  const cam = new THREE.PerspectiveCamera(pose.fov, w / h, 0.1, 1000);
  cam.position.set(...pose.p);
  cam.lookAt(...pose.t);
  cam.updateMatrixWorld();
  const e = new THREE.Euler(...s.rotation, "YXZ");
  const v = new THREE.Vector3(...s.center)
    .addScaledVector(new THREE.Vector3(1, 0, 0).applyEuler(e), right)
    .addScaledVector(new THREE.Vector3(0, 1, 0).applyEuler(e), up)
    .project(cam);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
}

test("every inscription is whole and centred at its reading shot", () => {
  const failures: string[] = [];
  for (const s of SURFACES.filter((x) => x.frame)) {
    for (const [w, h] of VIEWPORTS) {
      if (h === 390 && SHORT_FALLBACK.has(s.id)) continue;
      const tag = `${s.id} @${w}x${h}`;
      const face = s.faces[layoutClass(w / h)];
      const frame = s.frame![layoutClass(w / h)];
      const uw = w - railPx(w);
      const uh = h - HEADER_PX;
      const [x0, x1, y0, y1] = [0.03 * uw, uw - 0.03 * uw, HEADER_PX + 0.03 * uh, h - 0.03 * uh];
      const iw = face.w / 2 - face.pad;
      const ih = face.h / 2 - face.pad;
      for (const [r, u] of [
        [-iw, ih],
        [iw, ih],
        [-iw, -ih],
        [iw, -ih],
      ]) {
        const c = onScreen(s, w, h, r, u);
        if (c.x < x0 - 0.5 || c.x > x1 + 0.5 || c.y < y0 - 0.5 || c.y > y1 + 0.5)
          failures.push(`${tag}: corner (${r}, ${u}) at ${c.x.toFixed(0)}, ${c.y.toFixed(0)}`);
      }
      const mid = onScreen(s, w, h, 0, 0);
      const stone = onScreen(s, w, h, 0, frame.cy);
      if (Math.abs(mid.x - uw / 2) > 0.02 * uw) failures.push(`${tag}: ${(mid.x - uw / 2).toFixed(0)} px off centre`);
      const cy = HEADER_PX + uh / 2;
      if (Math.min(Math.abs(mid.y - cy), Math.abs(stone.y - cy)) > 0.02 * uh)
        failures.push(`${tag}: ${(mid.y - cy).toFixed(0)} px off centre vertically`);
      // A pillar's trophy stays in frame, unless the screen is too short for it and legible text both.
      if (frame.whole) {
        const top = onScreen(s, w, h, 0, frame.cy + frame.h / 2);
        const body = layoutCarving(s.blocks(), face, mono, s.opts).bodySize;
        const px = xHeightPx(s, body, pathPose(s.read(), { w, h }), h).px;
        if (top.y < HEADER_PX - 0.5 && px > MIN_X_HEIGHT_PX + 0.15) failures.push(`${tag}: trophy out of frame`);
      }
    }
  }
  expect(failures).toEqual([]);
});

test("ink on the photographed stone has at least 4.5:1 contrast", () => {
  expect(carvedContrast()).toBeGreaterThanOrEqual(4.5);
  // A darker stone photo lowers it; a fully black one leaves nothing to read.
  expect(carvedContrast("#8a7658")).toBeLessThan(carvedContrast());
  expect(carvedContrast("#000000")).toBeLessThan(1.2);
});

/**
 * Real fonts measured in the browser run from 0.42 em a character (Cabin) to 0.84 (a Cagliostro
 * capital word): per font and per word, unlike ESTIMATE's flat half-em.
 */
const FONTS: Record<string, Measure> = {
  narrow: (t, _f, s) => t.length * s * 0.42,
  "wide display": (t, f, s) => t.length * s * (f === "display" ? 0.72 : 0.5),
  wide: (t, _f, s) => t.length * s * 0.6,
};

/**
 * The camera can come no nearer: the inscription fills the usable frame, or the stone keeps it back
 * (a door's crumble standoff). There a carving too small to read falls back to the page's copy.
 */
function nearestPossible(s: (typeof SURFACES)[number], w: number, h: number, depth: number) {
  const face = s.faces[layoutClass(w / h)];
  const a = onScreen(s, w, h, -(face.w / 2 - face.pad), face.h / 2 - face.pad);
  const b = onScreen(s, w, h, face.w / 2 - face.pad, -(face.h / 2 - face.pad));
  const fills = Math.abs(b.x - a.x) >= (w - railPx(w)) * 0.92 || Math.abs(b.y - a.y) >= (h - HEADER_PX) * 0.92;
  const nearest = s.frame?.[layoutClass(w / h)].nearest;
  return fills || (nearest !== undefined && depth <= nearest + 0.01);
}

test("a fitted shot stays legible whatever the real fonts measure, unless the camera can come no nearer", () => {
  const failures: string[] = [];
  try {
    for (const [name, measure] of Object.entries(FONTS)) {
      setFitMeasure(measure);
      for (const s of SURFACES.filter((x) => x.frame))
        for (const [w, h] of VIEWPORTS) {
          if (h === 390 && SHORT_FALLBACK.has(s.id)) continue;
          const layout = layoutCarving(s.blocks(), s.faces[layoutClass(w / h)], measure, s.opts);
          const { px, distance, facing } = xHeightPx(s, layout.bodySize, pathPose(s.read(), { w, h }), h);
          if (!layout.fits || px >= MIN_X_HEIGHT_PX - 1e-6 || nearestPossible(s, w, h, distance * facing)) continue;
          failures.push(`${name}: ${s.id} @${w}x${h} ${px.toFixed(2)} px`);
        }
    }
  } finally {
    setFitMeasure(ESTIMATE);
  }
  expect(failures).toEqual([]);
});

test("no carved line reads through the haze under the header", () => {
  // globals.css .haze-top: 0.86 opaque at 52% of its height, fading to nothing at its foot, 3rem under
  // the header (1rem on a short screen). A first line under 40% haze measured 5.3:1 or more (2026-12-08).
  expect(css).toMatch(/\.haze-top\s*\{[^}]*height:\s*calc\(var\(--header-h\) \+ 3rem\)[^}]*0\.86\) 52%/);
  expect(css).toMatch(/max-height:\s*30rem\)\s*\{\s*\.haze-top\s*\{\s*height:\s*calc\(var\(--header-h\) \+ 1rem\)/);
  const haze = (y: number, h: number) => {
    const foot = HEADER_PX + (h <= 480 ? 16 : 48);
    const dense = 0.52 * foot;
    return y >= foot ? 0 : y <= dense ? 0.86 : (0.86 * (foot - y)) / (foot - dense);
  };
  const failures: string[] = [];
  for (const s of SURFACES.filter((x) => x.frame)) {
    for (const [w, h] of VIEWPORTS) {
      if (h === 390 && SHORT_FALLBACK.has(s.id)) continue;
      const face = s.faces[layoutClass(w / h)];
      const iw = face.w / 2 - face.pad;
      const ih = face.h / 2 - face.pad;
      const top = Math.min(onScreen(s, w, h, -iw, ih).y, onScreen(s, w, h, iw, ih).y);
      if (haze(top, h) > 0.4) failures.push(`${s.id} @${w}x${h}: top line at ${top.toFixed(0)} px, under ${haze(top, h).toFixed(2)} haze`);
    }
  }
  expect(failures).toEqual([]);
});
