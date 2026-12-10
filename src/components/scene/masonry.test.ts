import { expect, test } from "bun:test";
import * as THREE from "three";
import { MONUMENT, MONUMENT_TIERS, PYRAMIDION } from "./layout";
import { ARRIS, capstoneAt, capstoneGeometry, CHIP, dressedBlock, monumentStone, sandCove, sandCoves, STONE_TILE } from "./masonry";

const box = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};

test("a dressed block keeps to its box: its arrises are worn and chipped inward, never proud of its faces", () => {
  const at = new THREE.Vector3(1, 2, -3);
  const g = dressedBlock(1.85, 1.5, 4.6, at, 5, 0);
  const b = box(g);
  expect(b.max.x).toBeLessThanOrEqual(at.x + 1.85 / 2 + 1e-6);
  expect(b.min.y).toBeGreaterThanOrEqual(at.y - 1.5 / 2 - 1e-6);
  expect(b.max.z).toBeLessThanOrEqual(at.z + 4.6 / 2 + 1e-6);
  // Its front still reaches the front plane (the carved face's), and some arris vertices were chipped.
  expect(b.max.z).toBeCloseTo(at.z + 4.6 / 2, 4);
  const p = g.attributes.position;
  let chipped = 0;
  for (let i = 0; i < p.count; i++) {
    const dz = at.z + 4.6 / 2 - p.getZ(i);
    if (dz > ARRIS * 0.2 && dz < ARRIS + CHIP && Math.abs(p.getX(i) - at.x) > 1.85 / 2 - ARRIS) chipped++;
  }
  expect(chipped).toBeGreaterThan(0);
  expect(CHIP).toBeLessThan(ARRIS);
});

test("a block's stone is mapped in metres and tinted per block: bleached on top, darker at the ground", () => {
  const a = dressedBlock(2, 2, 2, new THREE.Vector3(0, 1, 0), 1, 0);
  const b = dressedBlock(2, 2, 2, new THREE.Vector3(0, 1, 0), 2, 0);
  const uv = a.attributes.uv;
  let span = 0;
  for (let i = 0; i < uv.count; i++) span = Math.max(span, uv.getX(i));
  // A 2 m face covers 2 / STONE_TILE of a tile, from wherever the block's offset starts it.
  expect(span).toBeLessThanOrEqual(1 + 2 / STONE_TILE + 1e-6);
  // Different blocks, different stone.
  expect(uv.getX(0)).not.toBeCloseTo(b.attributes.uv.getX(0), 3);
  const col = a.attributes.color;
  const n = a.attributes.normal;
  const p = a.attributes.position;
  let top = 0;
  let foot = 1;
  for (let i = 0; i < col.count; i++) {
    if (n.getY(i) > 0.9) top = Math.max(top, col.getY(i));
    if (p.getY(i) < 0.1 && Math.abs(n.getY(i)) < 0.1) foot = Math.min(foot, col.getY(i));
  }
  expect(top).toBeGreaterThan(foot * 1.1);
});

test("the stone is one geometry, the blocks, foundation and plinth standing on the causeway", () => {
  const g = monumentStone();
  const b = box(g);
  expect(b.min.y).toBeCloseTo(MONUMENT.ground, 4);
  const top = MONUMENT_TIERS[1];
  expect(b.max.y).toBeCloseTo(top.bottom + top.height + PYRAMIDION.plinth, 3);
  expect(g.index).toBeNull();
  g.dispose();
});

test("the capstone has four crisp faces and sits on its plinth", () => {
  const g = capstoneGeometry();
  const normals = new Set<string>();
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) normals.add([n.getX(i), n.getY(i), n.getZ(i)].map((v) => v.toFixed(2)).join());
  expect(normals.size).toBe(4);
  const b = box(g);
  expect(b.max.x - b.min.x).toBeCloseTo(PYRAMIDION.base, 3);
  const top = MONUMENT_TIERS[1];
  expect(capstoneAt().y - PYRAMIDION.height / 2).toBeCloseTo(top.bottom + top.height + PYRAMIDION.plinth, 9);
  g.dispose();
});

test("sand lies in the steps' corners: highest at the riser, tapering to nothing at its ends", () => {
  const g = sandCove(4, 0.2, 0.5, 3);
  const b = box(g);
  expect(b.min.y).toBeGreaterThanOrEqual(0);
  expect(b.max.y).toBeLessThanOrEqual(0.2 * 1.2 + 1e-6);
  expect(b.min.z).toBeGreaterThanOrEqual(0);
  expect(b.max.z).toBeLessThanOrEqual(0.5 + 0.01);
  const p = g.attributes.position;
  let end = 0;
  let mid = 0;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i)) > 1.99) end = Math.max(end, p.getY(i));
    if (Math.abs(p.getX(i)) < 0.2) mid = Math.max(mid, p.getY(i));
  }
  expect(end).toBeLessThan(0.01);
  expect(mid).toBeGreaterThan(0.12);
  // Every cove stays under the carvings above it (their borders start at least 0.1 m above a course's foot).
  for (const c of sandCoves()) expect(c.height * 1.2).toBeLessThan(0.11);
  g.dispose();
});

test("the monument's stone builds without the renderer's 'already non-indexed' warning", () => {
  const warn = console.warn;
  const calls: unknown[][] = [];
  console.warn = (...a: unknown[]) => void calls.push(a);
  try {
    monumentStone().dispose();
    capstoneGeometry().dispose();
  } finally {
    console.warn = warn;
  }
  expect(calls.filter((c) => String(c[0]).includes("non-indexed"))).toEqual([]);
});
