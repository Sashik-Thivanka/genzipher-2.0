import { expect, test } from "bun:test";
import { Sculpt, sculptMesh } from "./sculpt";

const faces = (g: import("three").BufferGeometry) => {
  const p = g.attributes.position.array as Float32Array;
  const n = g.attributes.normal.array as Float32Array;
  return { p, n, count: p.length / 9 };
};

test("a sphere meshes onto its surface, wound and lit outward", () => {
  const [geo] = sculptMesh(new Sculpt().ell([0.3, -0.2, 0.1], [1, 1, 1]), 0.1, [1]);
  const { p, n, count } = faces(geo!);
  expect(count).toBeGreaterThan(500);
  let wrongWay = 0;
  for (let f = 0; f < count; f++) {
    const o = f * 9;
    for (let c = 0; c < 3; c++) {
      const x = p[o + c * 3] - 0.3;
      const y = p[o + c * 3 + 1] + 0.2;
      const z = p[o + c * 3 + 2] - 0.1;
      expect(Math.abs(Math.hypot(x, y, z) - 1)).toBeLessThan(0.01);
      expect((x * n[o + c * 3] + y * n[o + c * 3 + 1] + z * n[o + c * 3 + 2]) / Math.hypot(x, y, z)).toBeGreaterThan(0.99);
    }
    // The face's own winding agrees with the normals.
    const ux = p[o + 3] - p[o];
    const uy = p[o + 4] - p[o + 1];
    const uz = p[o + 5] - p[o + 2];
    const vx = p[o + 6] - p[o];
    const vy = p[o + 7] - p[o + 1];
    const vz = p[o + 8] - p[o + 2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    if (cx * n[o] + cy * n[o + 1] + cz * n[o + 2] < 0) wrongWay++;
  }
  expect(wrongWay / count).toBeLessThan(0.01);
});

test("a smooth union fills the crease where two forms meet", () => {
  const hard = new Sculpt().ell([-0.6, 0, 0], [0.7, 0.7, 0.7]).ell([0.6, 0, 0], [0.7, 0.7, 0.7]);
  const soft = new Sculpt().ell([-0.6, 0, 0], [0.7, 0.7, 0.7]).ell([0.6, 0, 0], [0.7, 0.7, 0.7], { k: 0.4 });
  // Thickness at the waist (x = 0): the fillet makes it fuller.
  const waist = (s: Sculpt) => {
    const { p, count } = faces(sculptMesh(s, 0.05, [1])[0]!);
    let r = 0;
    for (let v = 0; v < count * 3; v++) if (Math.abs(p[v * 3]) < 0.03) r = Math.max(r, Math.hypot(p[v * 3 + 1], p[v * 3 + 2]));
    return r;
  };
  expect(waist(soft)).toBeGreaterThan(waist(hard) + 0.03);
});

test("each material gets its own geometry, and a cut can paint what it carves", () => {
  const s = new Sculpt()
    .box([0, 0, 0], [0.5, 0.5, 0.5], 0.05)
    .ell([0, 0.6, 0], [0.25, 0.25, 0.25], { cut: true, mat: 1 })
    .ell([0, -0.6, 0], [0.2, 0.2, 0.2], { mat: 2 });
  const [stone, carved, knob] = sculptMesh(s, 0.04, [4, 1, 1]);
  expect(stone).not.toBeNull();
  expect(carved).not.toBeNull();
  expect(knob).not.toBeNull();
  // The carved hollow lies below the box's top face.
  const { p, count } = faces(carved!);
  for (let v = 0; v < count * 3; v++) expect(p[v * 3 + 1]).toBeLessThan(0.52);
});
