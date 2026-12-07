import { expect, test } from "bun:test";
import { layoutClass } from "../layout";
import { pathPose } from "../path";
import { facePxPerM } from "./legibility";
import { CARVE_BYTES, carveBytes, carveTexels, faceShare } from "./texels";
import { SURFACES } from "./surfaces";

test("each face's share of the budget is its share of the carved area", () => {
  for (const cls of ["wide", "tall"] as const) {
    const total = SURFACES.reduce((a, s) => a + faceShare(s, cls), 0);
    expect(total).toBeCloseTo(1, 9);
    const door = SURFACES.find((s) => s.id === "door-0")!;
    const about = SURFACES.find((s) => s.id === "about")!;
    const area = (s: typeof door) => s.faces[cls].w * s.faces[cls].h;
    expect(faceShare(door, cls) / faceShare(about, cls)).toBeCloseTo(area(door) / area(about), 9);
  }
});

test("wants a texel per rendered pixel (10% spare, at least 64 per metre), within its share", () => {
  const about = SURFACES.find((s) => s.id === "about")!;
  const face = about.faces.tall;
  expect(carveTexels(100, 1.25, face, 1e12, 4)).toBeCloseTo(137.5, 6);
  expect(carveTexels(10, 1, face, 1e12, 4)).toBe(64);
  // A tight budget: the texels it can afford, mipmaps included.
  const t = carveTexels(400, 1.75, face, 4 << 20, 5);
  expect(carveBytes(face, t, 5)).toBeCloseTo(4 << 20, -3);
});

test("all carvings fit the tier's budget together", () => {
  for (const [tier, w, h, ratio, perTexel] of [
    ["low", 390, 844, 1.25, 4],
    ["high", 1440, 900, 1.75, 5],
    ["high", 2560, 1440, 1.75, 5],
  ] as const) {
    const cls = layoutClass(w / h);
    let bytes = 0;
    for (const s of SURFACES) {
      const pose = pathPose(s.read(), { w, h });
      const t = carveTexels(facePxPerM(s, pose, h), ratio, s.faces[cls], CARVE_BYTES[tier] * faceShare(s, cls), perTexel);
      bytes += carveBytes(s.faces[cls], t, perTexel);
    }
    expect(bytes).toBeLessThanOrEqual(CARVE_BYTES[tier] + 1);
  }
});
