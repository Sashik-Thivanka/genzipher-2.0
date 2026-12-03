import { expect, test } from "bun:test";
import * as THREE from "three";
import { STELA, STELA_FACE } from "./layout";
import { STELA_RIM, stelaGeometry } from "./stela";

for (const cls of ["wide", "tall"] as const) {
  const face = STELA_FACE[cls];
  const g = stelaGeometry(face, STELA.depth, 7);
  const front = g.groups.find((gr) => gr.materialIndex === 0)!;

  test(`${cls}: the front face's UVs cover [0,1]² exactly`, () => {
    const uv = g.attributes.uv;
    let [u0, v0, u1, v1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = front.start; i < front.start + front.count; i++) {
      [u0, v0, u1, v1] = [Math.min(u0, uv.getX(i)), Math.min(v0, uv.getY(i)), Math.max(u1, uv.getX(i)), Math.max(v1, uv.getY(i))];
    }
    expect([u0, v0, u1, v1]).toEqual([0, 0, 1, 1]);
  });

  test(`${cls}: the front face looks down +Z and spans the face`, () => {
    const n = g.attributes.normal;
    const p = g.attributes.position;
    const box = new THREE.Box3();
    for (let i = front.start; i < front.start + front.count; i++) {
      expect(n.getZ(i)).toBeGreaterThan(Math.cos((2 * Math.PI) / 180));
      box.expandByPoint(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
    }
    expect(box.max.x - box.min.x).toBeCloseTo(face.w, 6);
    expect(box.max.y - box.min.y).toBeCloseTo(face.h, 6);
  });

  test(`${cls}: is the face plus a rim either side, and reaches into the sand`, () => {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.x - b.min.x).toBeCloseTo(face.w + 2 * STELA_RIM, 2);
    expect(b.min.y).toBeLessThan(-STELA.faceY);
    expect(b.max.z).toBeLessThanOrEqual(0.01);
    expect(b.min.z).toBeCloseTo(-STELA.depth, 1);
  });
}
