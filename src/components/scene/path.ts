import * as THREE from "three";
import { aspectFix, DOOR, DOOR_Z, SHOT, SHOTS, type Vec3 } from "./layout";

/**
 * The camera's path through the shots, as curves, and the pose at any point
 * along it: shared by the rig (every frame) and the tests (legibility).
 */

const TENSION = 0.42;
const curve = (pick: (s: (typeof SHOTS)[number]) => Vec3) =>
  new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...pick(s))), false, "catmullrom", TENSION);

export const PATH = {
  p: curve((s) => s.p),
  t: curve((s) => s.t),
  tTall: curve((s) => s.tTall ?? s.t),
  pTall: curve((s) => s.pTall ?? s.p),
};

export type Pose = { p: Vec3; t: Vec3; fov: number };
/** On a phone held upright the lens widens by this much. */
const TALL_WIDEN = 0.36;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _tt = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * The composed pose at `progress` for a screen of `aspect`: tall screens
 * centre the subject (and may stand elsewhere: pTall), step back along the view axis and widen the lens.
 * (The rig adds the opening dolly and pointer drift on top.)
 */
export function pathPose(progress: number, aspect: number): Pose {
  const N = SHOTS.length - 1;
  const u = clamp(progress / N, 0, 1);
  PATH.p.getPoint(u, _p);
  PATH.t.getPoint(u, _t);
  const i = clamp(Math.floor(progress), 0, N - 1);
  const f = clamp(progress - i, 0, 1);
  let fov = SHOTS[i].fov + (SHOTS[i + 1].fov - SHOTS[i].fov) * f;
  const back = SHOTS[i].back + (SHOTS[i + 1].back - SHOTS[i].back) * f;
  const nf = aspectFix(aspect);
  if (nf > 0) {
    PATH.tTall.getPoint(u, _tt);
    _t.lerp(_tt, nf);
    PATH.pTall.getPoint(u, _pt);
    _p.lerp(_pt, nf);
    _d.subVectors(_p, _t).normalize();
    _p.addScaledVector(_d, nf * back);
    fov *= 1 + nf * TALL_WIDEN;
  }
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
