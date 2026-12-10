import { expect, test } from "bun:test";
import type * as THREE from "three";
import { ARTIFACT_KIND, ARTIFACT_SCALE, type ArtifactKind, artifactGeometry, SLOT } from "./artifacts";
import { relicMaterials } from "./relics";

const run = (kind: ArtifactKind, res: number) => {
  const g = artifactGeometry(kind, res);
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

const KINDS = Object.values(ARTIFACT_KIND);
// The low tier's sculpts (a cell twice the size) once each: fast enough for every run.
const LOW = Object.fromEntries(KINDS.map((k) => [k, run(k, 2)])) as Record<ArtifactKind, (THREE.BufferGeometry | null)[]>;

test("one artifact per place: the gold mask first, Anubis second, Sobek third", () => {
  expect(ARTIFACT_KIND).toEqual({ 1: "pharaoh", 2: "jackal", 3: "crocodile" });
});

test("each stands on its plinth, within its height and the pillar's top, facing the hall", () => {
  for (const kind of KINDS) {
    const { lo, hi } = bounds(LOW[kind]);
    expect(lo[1]).toBeGreaterThan(-0.01);
    expect(lo[1]).toBeLessThan(0.01);
    // Modelled 1 m tall.
    expect(hi[1]).toBeLessThanOrEqual(1.01);
    expect(hi[1]).toBeGreaterThan(0.9);
    // On its pillar, within the narrowest pillar's top (0.9 from centre to face), even turning.
    for (const v of [...lo, ...hi].filter((_, i) => i % 3 !== 1)) expect(Math.abs(v) * ARTIFACT_SCALE).toBeLessThan(0.9);
    // Symmetric about x, the face (or muzzle) reaching furthest toward +z.
    expect(hi[0] + lo[0]).toBeCloseTo(0, 2);
    expect(hi[2]).toBeGreaterThan(-lo[2] - 0.1);
  }
});

test("each is inlaid: eyes of stone and glass, gold work, a broad collar, its headdress striped", () => {
  for (const kind of KINDS) {
    const parts = LOW[kind];
    for (const slot of [SLOT.gold, SLOT.stripes, SLOT.collar, SLOT.skin, SLOT.eye, SLOT.pupil, SLOT.inlay]) expect(parts[slot]).not.toBeNull();
  }
  expect(LOW.pharaoh[SLOT.braid]).not.toBeNull();
  expect(LOW.crocodile[SLOT.teeth]).not.toBeNull();
});

test("every vertex carries its occlusion: open surfaces light, crevices dark", () => {
  for (const kind of KINDS)
    for (const [slot, g] of LOW[kind].entries()) {
      // Teeth sit in the shadow of the jaws; everything else shows some face to the light.
      if (!g || slot === SLOT.teeth) continue;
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
      // Every sizeable part lies partly open to the light, and has its hollows.
      if (ao.length > 500) expect(open).toBeGreaterThan(0);
      if (ao.length > 2000) expect(dark).toBeGreaterThan(0);
    }
});

test("within the triangle budget: about 60k a piece on the low tier, shared vertices", () => {
  for (const kind of KINDS) {
    const n = triangles(LOW[kind]);
    expect(n).toBeGreaterThan(30_000);
    expect(n).toBeLessThan(90_000);
    for (const g of LOW[kind]) if (g) expect(g.attributes.position.count).toBeLessThan(g.index!.count / 2);
  }
});

test("the high tier carries its detail within 330k triangles each", () => {
  const n = triangles(run("pharaoh", 1));
  expect(n).toBeGreaterThan(150_000);
  expect(n).toBeLessThan(330_000);
}, 30_000);

test("each slot has a material, its own program for each pattern and grain", () => {
  for (const kind of KINDS) {
    const mats = relicMaterials(kind);
    expect(mats.length).toBe(9);
    mats.forEach((m) => m.dispose());
  }
});
