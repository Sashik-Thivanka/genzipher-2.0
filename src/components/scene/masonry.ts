import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { FOUNDATION, MONUMENT, MONUMENT_TIERS, PARTNER_TIERS, partnerBlock, PYRAMIDION } from "./layout";

/**
 * The partners' monument's stone, built once: each block dressed with worn, rounded arrises, chipped a
 * little where its edges have weathered; the foundation it stands on; the plinth and the gilded capstone;
 * and sand that the wind has piled into the corners of its steps.
 */

/** How round a block's arrises are worn, and how deep the chips along them go, in metres. */
export const ARRIS = 0.05;
export const CHIP = 0.022;
/** Metres of stone per tile of its texture. */
export const STONE_TILE = 2.5;

const hash3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth value noise in [0, 1]. */
function noise3(x: number, y: number, z: number) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((f) => f * f * (3 - 2 * f));
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz,
  );
}

/**
 * A dressed block `w` × `h` × `d`, centred at `at`, as a non-indexed geometry with `color` (a per-block tint,
 * sun-bleached on its top, darker toward the ground) and UVs in metres over STONE_TILE, offset per block so
 * no two blocks show the same stone. Its arrises are rounded and chipped inward (never outward, so a carved
 * face on its front stays proud of it); its flat faces stay flat.
 */
export function dressedBlock(w: number, h: number, d: number, at: THREE.Vector3, seed: number, ground: number, arris = ARRIS): THREE.BufferGeometry {
  // Already non-indexed (each face its own vertices), so the chips can facet it.
  const g: THREE.BufferGeometry = new RoundedBoxGeometry(w, h, d, 3, arris);
  const chip = (CHIP * arris) / ARRIS;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const rand = rng(seed);
  const tint = 0.95 + rand() * 0.1;
  const warm = (rand() - 0.5) * 0.06;
  const [ou, ov] = [rand() * STONE_TILE, rand() * STONE_TILE];
  const uv = new Float32Array(pos.count * 2);
  const color = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    // On an arris: within the rounding of two faces at once. Chip it inward, along its normal.
    const edges = [Math.abs(p.x) > w / 2 - arris * 1.01, Math.abs(p.y) > h / 2 - arris * 1.01, Math.abs(p.z) > d / 2 - arris * 1.01].filter(Boolean).length;
    if (edges >= 2) {
      const k = noise3((p.x + at.x) * 3.1, (p.y + at.y) * 3.1, (p.z + at.z) * 3.1);
      p.addScaledVector(n, -chip * Math.max(0, k - 0.35) * 1.6);
    }
    pos.setXYZ(i, p.x + at.x, p.y + at.y, p.z + at.z);
    // UVs in metres, across the face the vertex looks out of.
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    const [u, v] = ay >= ax && ay >= az ? [p.x + at.x, p.z + at.z] : ax >= az ? [p.z + at.z, p.y + at.y] : [p.x + at.x, p.y + at.y];
    uv[i * 2] = (u + ou) / STONE_TILE;
    uv[i * 2 + 1] = (v + ov) / STONE_TILE;
    // Bleached where the sun falls on its top; grimy near the ground, where sand is blown against it.
    const bleach = n.y > 0.7 ? 1.1 : 1;
    const grime = 0.78 + 0.22 * Math.min(1, Math.max(0, (p.y + at.y - ground) / 0.6));
    const k = tint * bleach * grime;
    color.set([Math.min(1, k * (1 + warm)), Math.min(1, k), Math.min(1, k * (1 - warm))], i * 3);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

/** The foundation's box: its centre and size. */
export function foundationBox() {
  const base = MONUMENT_TIERS[3];
  const span = 4 * base.blockW + 3 * MONUMENT.joint;
  const front = base.front + FOUNDATION.out;
  const back = MONUMENT.back - FOUNDATION.out;
  return {
    size: new THREE.Vector3(span + 2 * FOUNDATION.out, FOUNDATION.height, front - back),
    center: new THREE.Vector3(MONUMENT.x, MONUMENT.ground + FOUNDATION.height / 2, (front + back) / 2),
  };
}

/** The raised bead framing each carved face, so the face reads as cut into its block: its width and how proud it stands. */
export const BEAD = { w: 0.06, proud: 0.03 } as const;

/** The four bars of a face's bead, just outside the face (`w` × `h`, centred at `at` on its block's front). */
function bead(w: number, h: number, at: THREE.Vector3, seed: number) {
  const z = at.z + BEAD.proud / 2;
  const bars: [number, number, number, number][] = [
    [w + 2 * BEAD.w, BEAD.w, 0, h / 2 + BEAD.w / 2],
    [w + 2 * BEAD.w, BEAD.w, 0, -h / 2 - BEAD.w / 2],
    [BEAD.w, h, w / 2 + BEAD.w / 2, 0],
    [BEAD.w, h, -w / 2 - BEAD.w / 2, 0],
  ];
  return bars.map(([bw, bh, x, y], k) => dressedBlock(bw, bh, BEAD.proud, new THREE.Vector3(at.x + x, at.y + y, z), seed + k, MONUMENT.ground, 0.012));
}

/** Every block, the beads round their faces, the foundation and the capstone's plinth, as one geometry (one draw). */
export function monumentStone(): THREE.BufferGeometry {
  const parts = PARTNER_TIERS.flatMap((_, i) => {
    const b = partnerBlock(i);
    const depth = b.tier.front - MONUMENT.back;
    const face = b.tier.face.wide;
    return [
      dressedBlock(b.tier.blockW, b.tier.height, depth, new THREE.Vector3(b.x, b.faceY, b.tier.front - depth / 2), 300 + i * 17, MONUMENT.ground),
      ...bead(face.w, face.h, new THREE.Vector3(b.x, b.faceY, b.tier.front), 400 + i * 7),
    ];
  });
  const f = foundationBox();
  parts.push(dressedBlock(f.size.x, f.size.y, f.size.z, f.center, 299, MONUMENT.ground));
  const top = MONUMENT_TIERS[1];
  const pw = PYRAMIDION.base + 0.24;
  parts.push(dressedBlock(pw, PYRAMIDION.plinth, pw, capstoneAt().clone().setY(top.bottom + top.height + PYRAMIDION.plinth / 2), 298, MONUMENT.ground));
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

/** The capstone's centre: on its plinth, over the middle of the title block. */
export function capstoneAt() {
  const top = MONUMENT_TIERS[1];
  return new THREE.Vector3(MONUMENT.x, top.bottom + top.height + PYRAMIDION.plinth + PYRAMIDION.height / 2, (top.front + MONUMENT.back) / 2);
}

/** The pyramidion: four flat faces (crisp edges, not a smoothed cone), its base square with the blocks. */
export function capstoneGeometry(): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(PYRAMIDION.base / Math.SQRT2, PYRAMIDION.height, 4, 1, true).rotateY(Math.PI / 4);
  const flat = cone.toNonIndexed();
  cone.dispose();
  flat.computeVertexNormals();
  return flat;
}

/**
 * Sand piled by the wind into the corner where a step meets the riser above it: a cove `length` long,
 * `height` up the riser and `depth` out over the tread, tapering off at both ends, uneven along its crest.
 * Local frame: the riser at z 0 (the sand toward +z), the tread at y 0, centred on x. Vertex colours: paler
 * on the crest, darker at the foot (createSandMaterial).
 */
export function sandCove(length: number, height: number, depth: number, seed: number): THREE.BufferGeometry {
  const nx = 32;
  const nu = 8;
  const pos: number[] = [];
  const col: number[] = [];
  const crest = new THREE.Color("#d8bd92");
  const foot = new THREE.Color("#a5845c");
  const c = new THREE.Color();
  for (let i = 0; i <= nx; i++) {
    const x = -length / 2 + (i / nx) * length;
    const edge = Math.min(i, nx - i) / nx;
    const taper = Math.min(1, edge / 0.12) ** 0.7;
    const wobble = 0.8 + 0.4 * noise3(x * 1.7, seed, 0.5);
    for (let j = 0; j <= nu; j++) {
      const u = j / nu;
      const y = height * taper * wobble * (1 - u) ** 2;
      pos.push(x, Math.max(0.004, y), u * depth * (0.4 + 0.6 * taper) + 0.002);
      c.copy(foot).lerp(crest, 1 - u * 0.8);
      col.push(c.r, c.g, c.b);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nu; j++) {
      const a = i * (nu + 1) + j;
      const b = a + nu + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Where the sand lies: each step's corner under the course above it, and the foundation's under the base course. */
export function sandCoves(): { at: THREE.Vector3; length: number; height: number; depth: number }[] {
  const span = (t: 1 | 2 | 3) => {
    const n = PARTNER_TIERS.filter((x) => x === t).length;
    return n * MONUMENT_TIERS[t].blockW + (n - 1) * MONUMENT.joint;
  };
  const steps = ([2, 1] as const).map((t) => {
    const tier = MONUMENT_TIERS[t];
    // Kept under the carved face's border, which starts 0.13 m above the course's foot.
    return { at: new THREE.Vector3(MONUMENT.x, tier.bottom, tier.front), length: span(t) + 0.3, height: 0.09, depth: 0.42 };
  });
  const base = MONUMENT_TIERS[3];
  // Low at the base course: its carvings start a hand's breadth above its foot.
  return [...steps, { at: new THREE.Vector3(MONUMENT.x, base.bottom, base.front), length: span(3) + 0.6, height: 0.07, depth: 0.4 }];
}
