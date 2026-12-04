import { expect, test } from "bun:test";
import { DOOR, DOOR_FACE, DOOR_Z, type Vec3 } from "../layout";
import { crumbleAt, crumbleGeometry, grainDelay, grainPosition, heapScale, slabGeometry } from "./crumble";

test("crumble is a pure function of camera z", () => {
  const z = DOOR_Z[2];
  expect(crumbleAt(z, z + DOOR.standoff)).toBe(0);
  expect(crumbleAt(z, z - 2)).toBe(1);
  const a = crumbleAt(z, z + 3);
  expect(a).toBeGreaterThan(0);
  expect(a).toBeLessThan(1);
  expect(crumbleAt(z, z + 3)).toBe(a);
});

test("the door is whole at its reading spot, and starts to go as soon as the camera moves on", () => {
  for (const z of DOOR_Z) {
    expect(crumbleAt(z, z + DOOR.standoff + 0.5)).toBe(0);
    expect(crumbleAt(z, z + DOOR.standoff)).toBe(0);
    expect(crumbleAt(z, z + DOOR.standoff - 0.3)).toBeGreaterThan(0.01);
    // Gone before the camera reaches the doorway.
    expect(crumbleAt(z, z + 1)).toBe(1);
    // Spread over most of the walk, so it reads as a collapse, not a blink.
    expect(crumbleAt(z, z + 2)).toBeLessThan(0.98);
  }
});

test("top grains leave first, all within [0, 0.6]", () => {
  expect(grainDelay(0, 0.5)).toBeLessThan(grainDelay(1, 0.5));
  for (const v of [0, 0.5, 1]) for (const j of [0, 1]) {
    expect(grainDelay(v, j)).toBeGreaterThanOrEqual(0);
    expect(grainDelay(v, j)).toBeLessThanOrEqual(0.6);
  }
});

test("grains peel off toward the visitor before they fall", () => {
  const s: Vec3 = [0.3, 4, 0];
  const early = grainPosition(s, 0.7, 0.1, 0);
  expect(early[2]).toBeGreaterThan(0.02);
  expect(early[1]).toBeGreaterThan(3.9);
});

test("grains spread over the floor rather than stacking where they land", () => {
  const xs = [0.1, 0.3, 0.5, 0.7, 0.9].map((seed) => grainPosition([0, 4, 0], seed, 1, 0)[0]);
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.8);
});

test("grains start on the face and end on the floor, never below it", () => {
  const s: Vec3 = [0.3, 4, 0];
  expect(grainPosition(s, 0.7, 0, 0)).toEqual([0.3, 4, 0]);
  expect(grainPosition(s, 0.7, 1, 0)[1]).toBeCloseTo(0, 3);
  for (let t = 0; t <= 1; t += 0.05) expect(grainPosition(s, 0.7, t, 0)[1]).toBeGreaterThanOrEqual(0);
});

test("the heap grows from nothing to full", () => {
  expect(heapScale(0)).toBe(0);
  expect(heapScale(1)).toBe(1);
  expect(heapScale(0.5)).toBeGreaterThan(0);
  expect(heapScale(0.5)).toBeLessThan(1);
});

test("grain geometry: letter grains on the face, slab grains in the slab", () => {
  const face = DOOR_FACE.wide;
  const letters = new Float32Array([0, 0, face.w, face.h, face.w / 2, face.h / 2]);
  const g = crumbleGeometry(letters, face, 3, 5);
  const start = g.attributes.aStart;
  expect(start.count).toBe(3 + 5);
  // Face metres from the top-left become face-local coordinates, centred, y up.
  expect(start.getX(0)).toBeCloseTo(-face.w / 2, 5);
  expect(start.getY(0)).toBeCloseTo(face.h / 2, 5);
  expect(start.getX(2)).toBeCloseTo(0, 5);
  expect(start.getY(2)).toBeCloseTo(0, 5);
  for (let i = 3; i < 8; i++) expect(Math.abs(start.getX(i))).toBeLessThanOrEqual(DOOR.halfW);
  expect(g.attributes.aSeed.itemSize).toBe(2);
});

test("slab geometry: the carved panel is group 0, the slab fills the doorway", () => {
  const face = DOOR_FACE.tall;
  const g = slabGeometry(face);
  expect(g.groups.map((gr) => gr.materialIndex)).toEqual([0, 1]);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  expect(b.max.x - b.min.x).toBeCloseTo(2 * DOOR.halfW, 6);
  expect(b.max.y - b.min.y).toBeCloseTo(DOOR.height, 6);
  expect(b.min.z).toBeCloseTo(-DOOR.slabDepth, 6);
});
