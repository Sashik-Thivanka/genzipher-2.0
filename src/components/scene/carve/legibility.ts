import type { Measure } from "./layout";

/**
 * The legibility rule for carved copy: at its reading shot, body text must
 * have an x-height of at least 7 CSS px (about 15 px text) on every test
 * viewport. Cabin's x-height is 980/2000 units (OS/2 sxHeight).
 */
export const X_HEIGHT = 0.49;
export const MIN_X_HEIGHT_PX = 7;
/** The x-height reading shots are fitted to, where the stone allows (see fit.ts). */
export const TARGET_X_HEIGHT_PX = 9;

/**
 * A stand-in for the real fonts' widths, half an em per character (Cabin and Cagliostro average
 * about that): fitting and the tests need a measure that doesn't depend on a browser.
 */
export const ESTIMATE: Measure = (t, _f, s) => t.length * s * 0.5;

/** On-screen CSS px of something `sizeM` metres tall, square to a camera `distanceM` away. */
export function projectedPx(sizeM: number, distanceM: number, fovDeg: number, viewportH: number) {
  return (sizeM / (2 * distanceM * Math.tan(((fovDeg / 2) * Math.PI) / 180))) * viewportH;
}

type Pose = { p: readonly number[]; fov: number };
type Placed = { center: readonly number[]; normal: readonly number[] };

/**
 * On-screen x-height of body text `bodySize` metres tall on a face at
 * `surface`, seen from `pose` in a viewport `viewportH` px tall. Seen at an
 * angle, letters foreshorten by the cosine between the face's normal and the
 * line of sight.
 */
export function xHeightPx(surface: Placed, bodySize: number, pose: Pose, viewportH: number) {
  const d = [0, 1, 2].map((k) => pose.p[k] - surface.center[k]);
  const distance = Math.hypot(d[0], d[1], d[2]);
  const facing = (d[0] * surface.normal[0] + d[1] * surface.normal[1] + d[2] * surface.normal[2]) / distance;
  return { px: projectedPx(bodySize * X_HEIGHT, distance, pose.fov, viewportH) * Math.max(0, facing), distance, facing };
}
