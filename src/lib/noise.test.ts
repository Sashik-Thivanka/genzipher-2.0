import { expect, test } from "bun:test";
import { fbmField } from "./noise";

test("stays within 0–1", () => {
  const f = fbmField(64, 32, 1, 4, 4);
  for (const v of f) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
});

test("is deterministic for a seed and differs across seeds", () => {
  expect(fbmField(32, 32, 7, 4)).toEqual(fbmField(32, 32, 7, 4));
  expect(fbmField(32, 32, 7, 4)).not.toEqual(fbmField(32, 32, 8, 4));
});

test("tiles seamlessly: the left and right edges meet like any two neighbours", () => {
  const w = 128;
  const f = fbmField(w, w, 3, 4, 3);
  let seam = 0;
  let inner = 0;
  for (let y = 0; y < w; y++) {
    seam = Math.max(seam, Math.abs(f[y * w + (w - 1)] - f[y * w]));
    inner = Math.max(inner, Math.abs(f[y * w + 63] - f[y * w + 64]));
  }
  // The jump across the wrap is no bigger than a normal step between pixels.
  expect(seam).toBeLessThan(inner * 2 + 0.02);
});
