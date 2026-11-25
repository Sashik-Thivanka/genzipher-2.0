import { rng } from "./random";

/**
 * Seamless fractal value noise on a w × h grid, values in [0, 1].
 *
 * Each octave is a lattice of random values that wraps at the edges, so a
 * texture built from it tiles without seams. Octaves double in frequency and
 * shrink by `gain`. Pure and seeded: the same arguments give the same field.
 */
export function fbmField(w: number, h: number, seed: number, cells: number, octaves = 4, gain = 0.5): Float32Array {
  const out = new Float32Array(w * h);
  const rand = rng(seed);
  let amp = 1;
  let total = 0;
  let cx = Math.max(1, Math.round(cells));
  let cy = Math.max(1, Math.round((cells * h) / w));

  for (let o = 0; o < octaves; o++) {
    const lattice = new Float32Array(cx * cy);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
    const sx = cx / w;
    const sy = cy / h;
    for (let y = 0; y < h; y++) {
      const fy = y * sy;
      const y0 = fy | 0;
      const ty = fy - y0;
      const ey = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % cy) * cx;
      const r1 = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < w; x++) {
        const fx = x * sx;
        const x0 = fx | 0;
        const tx = fx - x0;
        const ex = tx * tx * (3 - 2 * tx);
        const xa = x0 % cx;
        const xb = (x0 + 1) % cx;
        const top = lattice[r0 + xa] + (lattice[r0 + xb] - lattice[r0 + xa]) * ex;
        const bottom = lattice[r1 + xa] + (lattice[r1 + xb] - lattice[r1 + xa]) * ex;
        out[y * w + x] += amp * (top + (bottom - top) * ey);
      }
    }
    total += amp;
    amp *= gain;
    cx *= 2;
    cy *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}
