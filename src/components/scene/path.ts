import * as THREE from "three";
import { aspectFix, DOOR, DOOR_Z, SHOT, SHOTS, type Vec3 } from "./layout";

/**
 * The camera's path through the shots, as curves, and the pose at any point
 * along it: shared by the rig (every frame) and the tests (legibility).
 */

const TENSION = 0.42;
const curve = (pick: (s: (typeof SHOTS)[number]) => Vec3) =>
  new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...pick(s))), false, "catmullrom", TENSION);

const sub = (a: Vec3, b: Vec3) => new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * A spline through each shot's heading as angles: yaw (unwrapped so each
 * step takes the short way round) and pitch. Splining the angles turns at an
 * even rate; splining unit vectors would snap through the middle of a wide
 * turn, where two near-opposite directions all but cancel.
 */
function headingCurve(pick: (s: (typeof SHOTS)[number]) => [Vec3, Vec3]) {
  let prev = 0;
  return new THREE.CatmullRomCurve3(
    SHOTS.map((s, i) => {
      const d = sub(...(pick(s).reverse() as [Vec3, Vec3])).normalize();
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
const toDir = (h: THREE.Vector3, out: THREE.Vector3) => out.set(Math.sin(h.x) * Math.cos(h.y), Math.sin(h.y), -Math.cos(h.x) * Math.cos(h.y));

/**
 * The camera moves along a spline through the shots' positions. It looks
 * along a spline through their headings, not through their look-at points: a
 * look-at point the camera passes close by would whip the view round, and two
 * shots facing opposite walls would turn through the back instead of across
 * the front. The look-at distance (which sets how the pointer drift
 * parallaxes) eases between shots on its own.
 */
export const PATH = {
  p: curve((s) => s.p),
  heading: headingCurve((s) => [s.p, s.t]),
  pTall: curve((s) => s.pTall ?? s.p),
  headingTall: headingCurve((s) => [s.pTall ?? s.p, s.tTall ?? s.t]),
};
const DIST = SHOTS.map((s) => sub(s.t, s.p).length());
const DIST_TALL = SHOTS.map((s) => sub(s.tTall ?? s.t, s.pTall ?? s.p).length());
/** Look-at distance at segment i, fraction f: geometric, so 6 m and 300 m blend evenly. */
const distAt = (d: readonly number[], i: number, f: number) => d[i] * Math.pow(d[i + 1] / d[i], f);

export type Pose = { p: Vec3; t: Vec3; fov: number };
/** On a phone held upright the lens widens by this much. */
const TALL_WIDEN = 0.36;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _dt = new THREE.Vector3();
const _h = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * The composed pose at `progress` for a screen of `aspect`: tall screens
 * centre the subject (and may stand elsewhere: pTall), step back along the view axis and widen the lens.
 * (The rig adds the opening dolly and pointer drift on top.)
 */
export function pathPose(progress: number, aspect: number): Pose {
  const N = SHOTS.length - 1;
  const u = clamp(progress / N, 0, 1);
  const i = clamp(Math.floor(progress), 0, N - 1);
  const f = clamp(progress - i, 0, 1);
  PATH.p.getPoint(u, _p);
  toDir(PATH.heading.getPoint(u, _h), _d);
  let dist = distAt(DIST, i, f);
  let fov = SHOTS[i].fov + (SHOTS[i + 1].fov - SHOTS[i].fov) * f;
  const back = SHOTS[i].back + (SHOTS[i + 1].back - SHOTS[i].back) * f;
  const nf = aspectFix(aspect);
  if (nf > 0) {
    _p.lerp(PATH.pTall.getPoint(u, _pt), nf);
    _d.lerp(toDir(PATH.headingTall.getPoint(u, _h), _dt), nf).normalize();
    dist += (distAt(DIST_TALL, i, f) - dist) * nf;
    // Step back along the view axis.
    _p.addScaledVector(_d, -nf * back);
    fov *= 1 + nf * TALL_WIDEN;
  }
  _t.copy(_p).addScaledVector(_d, dist + (nf > 0 ? nf * back : 0));
  return { p: [_p.x, _p.y, _p.z], t: [_t.x, _t.y, _t.z], fov };
}

export const shotPose = (shot: number, aspect: number) => pathPose(shot, aspect);

/** Progress at which the camera stands `DOOR.standoff` before each door. */
export const DOOR_PROGRESS: readonly number[] = DOOR_Z.map((gz) => {
  const N = SHOTS.length - 1;
  for (let p = SHOT.journey; p <= SHOT.hallEntry; p += 0.002) {
    if (PATH.p.getPoint(p / N, _p).z <= gz + DOOR.standoff) return p;
  }
  return SHOT.journey;
});
