import { SHOT, smooth } from "./layout";

/** How much progress each pillar takes to rise. */
const RISE = 0.35;

/**
 * How far a prize pillar has risen from the chamber floor: 0 buried → 1 up.
 * They rise as the camera crosses from the hall into the chamber, third
 * place first and first place last, the last arriving at the prizes shot.
 * A pure function of progress, so scrolling back lowers them again.
 */
export function pillarRise(place: 1 | 2 | 3, progress: number): number {
  const span = SHOT.prizes - SHOT.chamber;
  // Starts spread evenly so the third begins at the chamber and the first ends at the prizes shot.
  const start = SHOT.chamber + ((3 - place) / 2) * (span - RISE);
  return smooth(start, start + RISE, progress);
}
