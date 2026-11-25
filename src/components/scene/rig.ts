/**
 * Per-frame scene state shared between components. Plain mutable fields,
 * written by CameraRig (first in the frame) and read by everything else, so
 * nothing allocates or re-renders React while the camera moves.
 */
export const rig = {
  /** Smoothed journey progress the camera is actually at (fractional chapter). */
  progress: 0,
  /** 0 → 1: how far inside the temple the light should be. */
  inside: 0,
  /** 0 → 1: how far dawn has broken. */
  dawn: 0,
  /** Seconds since the scene started. */
  time: 0,
  /** True while the camera is still travelling toward its target. */
  moving: true,
  /** Reduced motion: hold still, cut between shots. */
  still: false,
  /** Reduced motion: the shot currently shown (changes behind a fade). */
  shot: 0,
};
