import { expect, test } from "bun:test";
import * as THREE from "three";
import { brokenTabletGeometry, breakLine } from "./broken";
import { PARTNER_FACE } from "./layout";

const face = PARTNER_FACE.wide;

test("the break runs across the top, always above the carved face", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const line = breakLine(face, seed);
    expect(line.length).toBeGreaterThan(5);
    expect(line[0].x).toBeLessThan(-face.w / 2);
    expect(line[line.length - 1].x).toBeGreaterThan(face.w / 2);
    for (const p of line) expect(p.y).toBeGreaterThan(face.h / 2);
  }
});

test("the slab keeps the whole carved face and its panel is group 0", () => {
  const { slab } = brokenTabletGeometry(face, 7);
  expect(slab.groups[0].materialIndex).toBe(0);
  slab.computeBoundingBox();
  const b = slab.boundingBox!;
  expect(b.min.x).toBeLessThanOrEqual(-face.w / 2);
  expect(b.max.x).toBeGreaterThanOrEqual(face.w / 2);
  expect(b.min.y).toBeLessThan(-face.h / 2);
  expect(b.max.y).toBeGreaterThan(face.h / 2);
});

test("3–6 fragments lie clear of the slab", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { slab, fragments, count } = brokenTabletGeometry(face, seed);
    expect(count).toBeGreaterThanOrEqual(3);
    expect(count).toBeLessThanOrEqual(6);
    slab.computeBoundingBox();
    const ranges = fragments.groups.length ? fragments.groups : [{ start: 0, count: fragments.attributes.position.count }];
    expect(ranges.length).toBe(count);
    const pos = fragments.attributes.position;
    for (const r of ranges) {
      const box = new THREE.Box3();
      for (let i = r.start; i < r.start + r.count; i++) box.expandByPoint(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
      expect(box.intersectsBox(slab.boundingBox!)).toBe(false);
    }
  }
});

test("the same seed gives the same stone", () => {
  const a = brokenTabletGeometry(face, 5);
  const b = brokenTabletGeometry(face, 5);
  expect(Array.from(a.slab.attributes.position.array)).toEqual(Array.from(b.slab.attributes.position.array));
  expect(Array.from(a.fragments.attributes.position.array)).toEqual(Array.from(b.fragments.attributes.position.array));
  const c = brokenTabletGeometry(face, 6);
  expect(Array.from(c.slab.attributes.position.array)).not.toEqual(Array.from(a.slab.attributes.position.array));
});
