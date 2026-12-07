/**
 * The frame-time governor: while the camera moves, slow frames lower the canvas's resolution (to no
 * less than MIN_SCALE) and fast ones raise it again. Once the camera has rested for REST_S, full
 * resolution returns: the visitor is reading, and a settled frame is cheap.
 */

const MIN_SCALE = 0.55;
/** Frames averaged before each decision. */
const SAMPLES = 40;
/** Seconds between changes while moving. */
const SPACING_S = 2;
/** Seconds at rest before full resolution returns. */
const REST_S = 0.6;

export type Governor = { scale: number; acc: number; samples: number; lastChange: number; restSince: number };

export const createGovernor = (): Governor => ({ scale: 1, acc: 0, samples: 0, lastChange: 0, restSince: -1 });

/** Feed one rendered frame (`time` in seconds, `deltaMs` since the last). Returns the new scale when it changes. */
export function govern(g: Governor, time: number, deltaMs: number, moving: boolean): number | null {
  if (!moving) {
    if (g.restSince < 0) g.restSince = time;
    if (g.scale >= 1 || time - g.restSince < REST_S) return null;
    g.scale = 1;
    g.acc = 0;
    g.samples = 0;
    g.lastChange = time;
    return g.scale;
  }
  g.restSince = -1;
  if (deltaMs > 250) return null;
  g.acc += deltaMs;
  g.samples++;
  if (g.samples < SAMPLES) return null;
  const avg = g.acc / g.samples;
  g.acc = 0;
  g.samples = 0;
  if (time - g.lastChange < SPACING_S) return null;
  if (avg > 24 && g.scale > MIN_SCALE) g.scale = Math.max(MIN_SCALE, g.scale * (avg > 40 ? 0.7 : 0.86));
  else if (avg < 17.5 && g.scale < 1) g.scale = Math.min(1, g.scale + 0.08);
  else return null;
  g.lastChange = time;
  return g.scale;
}
