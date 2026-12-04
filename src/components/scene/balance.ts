import { SHOT, smooth } from "./layout";

/**
 * The weighing in the Hall of Ma'at, as functions of the camera's progress
 * along its path (rig.progress), so scrolling back replays it exactly and
 * reduced motion, which holds progress on a shot, gets that shot's pose.
 */

/** The balance's greatest tilt, in radians. Positive sinks the heart's pan (round 1, on the left). */
export const MAX_TILT = 0.22;
/** How long, in progress, the balance takes to come to rest after round 2. */
const SETTLE = 0.6;

/**
 * Level until the hall; tips toward the heart as the camera turns to round 1,
 * swings through level (facing Anubis) to the feather at round 2, then
 * settles with one damped overshoot.
 */
export function balanceTilt(progress: number): number {
  const r1 = SHOT.round1;
  const r2 = SHOT.round2;
  if (progress <= r1) return MAX_TILT * smooth(SHOT.hallEntry, r1, progress);
  if (progress <= r2) return MAX_TILT * Math.cos((Math.PI * (progress - r1)) / (r2 - r1));
  const s = (progress - r2) / SETTLE;
  if (s >= 1) return 0;
  // Crosses level once (at s = 1/3), swings past, and decays to rest at s = 1.
  return -MAX_TILT * (1 - s) * (1 - s) * Math.cos(1.5 * Math.PI * s);
}

/** The glint in Anubis's inlaid eyes: 0 → 1, brightest as the camera faces him. */
export const eyeGlint = (progress: number) => 1 - smooth(0, 0.9, Math.abs(progress - SHOT.anubis));

/** The light through the oculus, as a multiple of its rest: up to 1.6 while the balance moves. */
export const oculusBoost = (progress: number) => 1 + 0.6 * smooth(0.02, 0.08, Math.abs(balanceTilt(progress)));
