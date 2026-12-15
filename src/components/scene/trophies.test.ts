import { expect, test } from "bun:test";
import type * as THREE from "three";
import { site } from "@/content/site";
import { metalMaterials } from "./metals";
import { SLOT, SLOT_COUNT, TROPHY_METAL, TROPHY_SCALE, trophyGeometry } from "./trophies";

const PLACES = [1, 2, 3] as const;
const run = (place: 1 | 2 | 3, res: number) => {
  const g = trophyGeometry(place, res);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
};
const triangles = (parts: (THREE.BufferGeometry | null)[]) => parts.reduce((n, g) => n + (g ? g.index!.count / 3 : 0), 0);
function bounds(parts: (THREE.BufferGeometry | null)[]) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const g of parts) {
    if (!g) continue;
    g.computeBoundingBox();
    const b = g.boundingBox!;
    [b.min.x, b.min.y, b.min.z].forEach((v, i) => (lo[i] = Math.min(lo[i], v)));
    [b.max.x, b.max.y, b.max.z].forEach((v, i) => (hi[i] = Math.max(hi[i], v)));
  }
  return { lo, hi };
}

// The low tier's sculpts (a cell twice the size) once each: fast enough for every run.
const LOW = Object.fromEntries(PLACES.map((p) => [p, run(p, 2)])) as Record<1 | 2 | 3, (THREE.BufferGeometry | null)[]>;

test("each trophy is in its prize's metal: gold, electrum, copper", () => {
  expect(TROPHY_METAL).toEqual({ 1: "gold", 2: "electrum", 3: "copper" });
  for (const p of site.prizes.items) expect(TROPHY_METAL[p.place]).toBe(p.metal);
});

test("each stands on its plinth, within its height and the pillar's top, facing the hall", () => {
  for (const place of PLACES) {
    const { lo, hi } = bounds(LOW[place]);
    expect(lo[1]).toBeGreaterThan(-0.01);
    expect(lo[1]).toBeLessThan(0.01);
    // Modelled 1 m tall, the finial's tip at the top.
    expect(hi[1]).toBeLessThanOrEqual(1.01);
    expect(hi[1]).toBeGreaterThan(0.97);
    // On its pillar, within the narrowest pillar's top (0.9 from centre to face), even turning.
    for (const v of [...lo, ...hi].filter((_, i) => i % 3 !== 1)) expect(Math.abs(v) * TROPHY_SCALE).toBeLessThan(0.9);
    // Symmetric about x, the handles reaching furthest to either side.
    expect(hi[0] + lo[0]).toBeCloseTo(0, 2);
    expect(hi[0]).toBeGreaterThan(hi[2]);
  }
});

test("each has its cup, gold work, frieze, onyx plinth and black glass; the wedjat its calcite eye", () => {
  for (const place of PLACES) for (const slot of [SLOT.body, SLOT.gilt, SLOT.frieze, SLOT.stone, SLOT.inlay]) expect(LOW[place][slot]).not.toBeNull();
  expect(LOW[2][SLOT.eye]).not.toBeNull();
  expect(LOW[1][SLOT.eye]).toBeNull();
  expect(LOW[3][SLOT.eye]).toBeNull();
});

test("every vertex carries its occlusion: open surfaces light, crevices dark", () => {
  for (const place of PLACES)
    for (const g of LOW[place]) {
      if (!g) continue;
      const ao = g.attributes.ao.array as Float32Array;
      expect(ao.length).toBe(g.attributes.position.count);
      let open = 0;
      let dark = 0;
      for (const a of ao) {
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThanOrEqual(1);
        if (a > 0.9) open++;
        if (a < 0.4) dark++;
      }
      if (ao.length > 500) expect(open).toBeGreaterThan(0);
      if (ao.length > 2000) expect(dark).toBeGreaterThan(0);
    }
});

test("within the triangle budget: about 70k a piece on the low tier, shared vertices", () => {
  for (const place of PLACES) {
    const n = triangles(LOW[place]);
    expect(n).toBeGreaterThan(30_000);
    expect(n).toBeLessThan(90_000);
    for (const g of LOW[place]) if (g) expect(g.attributes.position.count).toBeLessThan(g.index!.count / 2);
  }
});

test("the high tier carries its detail within 330k triangles each", () => {
  const n = triangles(run(1, 1));
  expect(n).toBeGreaterThan(150_000);
  expect(n).toBeLessThan(330_000);
}, 30_000);

test("each slot has a material, its own program for its cloisons and grain", () => {
  for (const place of PLACES) {
    const mats = metalMaterials(TROPHY_METAL[place]);
    expect(mats.length).toBe(SLOT_COUNT);
    mats.forEach((m) => m.dispose());
  }
});
