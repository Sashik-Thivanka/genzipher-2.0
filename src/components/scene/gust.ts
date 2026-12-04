import type { Vec3 } from "./layout";

/** The wind outdoors, m/s: the drifting dust and the pointer's gusts both blow this way. */
export const WIND: Vec3 = [1.6, 0.05, 0.4];

/** March step along the ray, metres: fine near the camera, where the pointer usually is. */
const STEP = 0.25;
const TOLERANCE = 0.01;

/**
 * Where a ray first meets the ground `height(x, z)`: marched in short steps,
 * then refined by bisection to a centimetre. Null if it never comes down
 * within `maxT` metres (the sky, or the far dunes).
 */
export function groundPoint(origin: Vec3, dir: Vec3, height: (x: number, z: number) => number, maxT = 60): Vec3 | null {
  const at = (t: number): Vec3 => [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
  const above = (t: number) => {
    const p = at(t);
    return p[1] - height(p[0], p[2]);
  };
  if (above(0) <= 0) return origin;
  let lo = 0;
  for (let t = STEP; t <= maxT + STEP; t += STEP) {
    const hi = Math.min(t, maxT);
    if (above(hi) <= 0) {
      let a = lo;
      let b = hi;
      // Halve until the bracket is under a centimetre along the ray.
      while (b - a > TOLERANCE) {
        const m = (a + b) / 2;
        if (above(m) > 0) a = m;
        else b = m;
      }
      return at((a + b) / 2);
    }
    if (hi === maxT) break;
    lo = hi;
  }
  return null;
}
