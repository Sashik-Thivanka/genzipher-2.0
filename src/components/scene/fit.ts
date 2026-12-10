import * as THREE from "three";
import { layoutCarving, type Measure } from "./carve/layout";
import { ESTIMATE, MIN_X_HEIGHT_PX, TARGET_X_HEIGHT_PX, X_HEIGHT } from "./carve/legibility";
import type { CarvedSurface, StoneFrame } from "./carve/surfaces";
import { layoutClass, type Vec3 } from "./layout";

/**
 * Reading shots, fitted to their carving for each viewport. The camera stands square to the face,
 * as far back as keeps the whole stone in frame while its text is at least TARGET_X_HEIGHT_PX tall;
 * otherwise nearer, until the text reaches that size or the inscription fills the usable frame,
 * whichever comes first. A stone that must stay whole (a pillar with its artifact) stays whole while
 * its text is at least MIN_X_HEIGHT_PX; a stone with a `nearest` distance is never read from closer.
 * The camera is shifted along the face's own axes so what it frames sits at the centre of the usable
 * frame: below the header, left of the chapter rail.
 */

export type Viewport = { w: number; h: number };
export type FittedPose = { p: Vec3; t: Vec3; fov: number };

/** The fixed header's height (globals.css --header-h): a reading shot's frame starts under it. */
export const HEADER_PX = 72;
/** The chapter rail's width at the right edge, shown from 1280 px up (see ChapterRail). */
export const railPx = (vw: number) => (vw >= 1280 ? 140 : 0);
/** Of the usable frame, the share a fitted region may fill: a 3% margin each side, and a little spare. */
const FILL = 0.93;

const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _e = new THREE.Euler();

/**
 * Fit the reading shot for `surface` on a `vp` screen, with a vertical field of view of `fov` degrees,
 * for its carving as `measure` sets it: the fonts' real widths once loaded (see path.setFitMeasure).
 */
export function fitReadingShot(surface: CarvedSurface, vp: Viewport, fov: number, measure: Measure = ESTIMATE): FittedPose {
  const face = surface.faces[layoutClass(vp.w / vp.h)];
  const frame: StoneFrame = surface.frame?.[layoutClass(vp.w / vp.h)] ?? { w: face.w, h: face.h, cy: 0 };
  const uw = vp.w - railPx(vp.w);
  const uh = vp.h - HEADER_PX;
  // World height seen at one metre; a face d metres away shows vp.h / (k d) px per metre.
  const k = 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const fits = (w: number, h: number) => Math.max((w * vp.h) / (k * uw * FILL), (h * vp.h) / (k * uh * FILL));

  const dInscription = fits(face.w - 2 * face.pad, face.h - 2 * face.pad);
  const dStone = fits(frame.w, frame.h);
  const body = layoutCarving(surface.blocks(), face, measure, surface.opts).bodySize;
  const dTarget = (body * X_HEIGHT * vp.h) / (k * TARGET_X_HEIGHT_PX);
  // Where the text is just legible: a stone that must stay whole (a pillar and its artifact) gives way
  // only past this, on screens too short for both (a landscape phone).
  // (A tenth of a pixel spare: the camera's shift off the face's axis reads a little smaller.)
  const dLegible = (body * X_HEIGHT * vp.h) / (k * (MIN_X_HEIGHT_PX + 0.1));
  const fitted = frame.whole ? Math.max(dInscription, Math.min(dStone, dLegible)) : Math.max(dInscription, Math.min(dStone, dTarget));
  const d = Math.max(fitted, frame.nearest ?? 0);
  // Centre the whole stone when it is all in frame, else the inscription.
  const centre = d >= dStone - 1e-9 ? frame.cy : 0;

  // Shift along the face's axes so that point lands at the usable frame's centre.
  const ppm = vp.h / (k * d);
  const right = -(uw / 2 - vp.w / 2) / ppm;
  const up = centre + HEADER_PX / 2 / ppm;
  _e.set(surface.rotation[0], surface.rotation[1], surface.rotation[2], "YXZ");
  _r.set(1, 0, 0).applyEuler(_e);
  _u.set(0, 1, 0).applyEuler(_e);
  const [cx, cy, cz] = surface.center;
  const [nx, ny, nz] = surface.normal;
  const t: Vec3 = [cx + _r.x * right + _u.x * up, cy + _r.y * right + _u.y * up, cz + _r.z * right + _u.z * up];
  return { p: [t[0] + nx * d, t[1] + ny * d, t[2] + nz * d], t, fov };
}
