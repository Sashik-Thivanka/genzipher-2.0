import { SHOT, smooth } from "./layout";

/**
 * The light in the Hall of Ma'at, as functions of the camera's progress along
 * its path (rig.progress), so scrolling back replays it exactly and reduced
 * motion, which holds progress on a shot, gets that shot's light.
 */

/** The glint in Anubis's inlaid eyes: 0 → 1, brightest as the camera faces him. */
export const eyeGlint = (progress: number) => 1 - smooth(0, 0.9, Math.abs(progress - SHOT.anubis));

/**
 * The light through the oculus, as a multiple of its rest: it swells to 1.6
 * as the camera walks in to round 1, holds across the rounds and Anubis, and
 * is back at rest well before the chamber, so the hand-over to the chamber's
 * light happens in the dark.
 */
export const oculusBoost = (progress: number) =>
  1 + 0.6 * smooth(SHOT.hallEntry, SHOT.round1, progress) * (1 - smooth(SHOT.round2, SHOT.round2 + 0.6, progress));
