import * as THREE from "three";
import type { Measure } from "./carve/layout";
import { ESTIMATE } from "./carve/legibility";
import { SURFACES } from "./carve/surfaces";
import { fitReadingShot, type Viewport } from "./fit";
import { aspectFix, type Shot, SHOTS, type Vec3 } from "./layout";

/**
 * The camera's path through the shots, as curves, and the pose at any point
 * along it: shared by the rig (every frame) and the tests (legibility).
 * The path is built for one viewport at a time: reading shots are fitted to
 * their carving for it (fit.ts), and tall screens reframe the rest.
 */

export type Pose = { p: Vec3; t: Vec3; fov: number };

const TENSION = 0.42;
/** On a phone held upright the lens widens by this much. */
const TALL_WIDEN = 0.36;

const sub = (a: Vec3, b: Vec3) => new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp3 = (a: Vec3, b: Vec3, f: number): Vec3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/**
 * A shot as it stands on this viewport. A reading shot is fitted to its carving. Any other
 * is composed for a wide frame; on a tall one it centres its subject (and may stand elsewhere:
 * pTall), steps back along its view axis and widens the lens.
 */
function resolve(s: Shot, vp: Viewport): Pose {
  const nf = aspectFix(vp.w / vp.h);
  const fov = s.fov * (1 + nf * TALL_WIDEN);
  const surface = s.fit ? SURFACES.find((x) => x.id === s.fit) : undefined;
  if (surface) return fitReadingShot(surface, vp, fov, fitMeasure);
  const p = lerp3(s.p, s.pTall ?? s.p, nf);
  const t = lerp3(s.t, s.tTall ?? s.t, nf);
  const d = sub(t, p).normalize();
  return { p: [p[0] - d.x * nf * s.back, p[1] - d.y * nf * s.back, p[2] - d.z * nf * s.back], t, fov };
}

/**
 * A spline through each shot's heading as angles: yaw (unwrapped so each
 * step takes the short way round) and pitch. Splining the angles turns at an
 * even rate; splining unit vectors would snap through the middle of a wide
 * turn, where two near-opposite directions all but cancel.
 */
function headingCurve(shots: readonly Pose[]) {
  let prev = 0;
  return new THREE.CatmullRomCurve3(
    shots.map((s, i) => {
      const d = sub(s.t, s.p).normalize();
      let yaw = Math.atan2(d.x, -d.z);
      if (i > 0) yaw = prev + Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev));
      prev = yaw;
      return new THREE.Vector3(yaw, Math.asin(d.y), 0);
    }),
    false,
    "catmullrom",
    TENSION,
  );
}
/** The unit view direction for a (yaw, pitch) heading. */
const toDir = (h: THREE.Vector3, out: THREE.Vector3) =>
  out.set(Math.sin(h.x) * Math.cos(h.y), Math.sin(h.y), -Math.cos(h.x) * Math.cos(h.y));
/** Look-at distance at segment i, fraction f: geometric, so 6 m and 300 m blend evenly. */
const distAt = (d: readonly number[], i: number, f: number) => d[i] * Math.pow(d[i + 1] / d[i], f);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const _p = new THREE.Vector3();
const _h = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * The camera moves along a spline through the shots' positions. It looks
 * along a spline through their headings, not through their look-at points: a
 * look-at point the camera passes close by would whip the view round, and two
 * shots facing opposite walls would turn through the back instead of across
 * the front. The look-at distance (which sets how the pointer drift
 * parallaxes) eases between shots on its own.
 */
function build(vp: Viewport) {
  const shots = SHOTS.map((s) => resolve(s, vp));
  const position = new THREE.CatmullRomCurve3(
    shots.map((s) => new THREE.Vector3(...s.p)),
    false,
    "catmullrom",
    TENSION,
  );
  const heading = headingCurve(shots);
  const dist = shots.map((s) => sub(s.t, s.p).length());
  const N = shots.length - 1;
  return {
    /** The composed pose at `progress` (the rig adds the opening dolly and pointer drift on top). */
    pose(progress: number): Pose {
      const u = clamp(progress / N, 0, 1);
      const i = clamp(Math.floor(progress), 0, N - 1);
      const f = clamp(progress - i, 0, 1);
      position.getPoint(u, _p);
      toDir(heading.getPoint(u, _h), _d);
      const t = _d.multiplyScalar(distAt(dist, i, f)).add(_p);
      return { p: [_p.x, _p.y, _p.z], t: [t.x, t.y, t.z], fov: shots[i].fov + (shots[i + 1].fov - shots[i].fov) * f };
    },
  };
}

let cached: { w: number; h: number; path: ReturnType<typeof build> } | null = null;
/** How the carvings' text is measured when fitting their shots: ESTIMATE until the fonts load. */
let fitMeasure: Measure = ESTIMATE;

/**
 * Fit the reading shots to the carvings as `measure` sets them: the page's fonts, once loaded, so a
 * shot fitted for a legible x-height holds for the text actually carved (see World).
 */
export function setFitMeasure(measure: Measure) {
  fitMeasure = measure;
  cached = null;
}

/** The path for a viewport, rebuilt only when its size changes. */
export function pathFor(vp: Viewport) {
  if (!cached || cached.w !== vp.w || cached.h !== vp.h) cached = { w: vp.w, h: vp.h, path: build(vp) };
  return cached.path;
}

/** The composed pose at `progress` on a `vp` screen. */
export const pathPose = (progress: number, vp: Viewport): Pose => pathFor(vp).pose(progress);
