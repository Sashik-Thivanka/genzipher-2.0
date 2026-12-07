import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Sculpt, sculptSteps } from "./sculpt";

/**
 * Geometry helpers. Buildings are boxes and cylinders merged by material, so
 * a whole temple costs a few draw calls; world-space UVs keep the carved
 * reliefs at one scale across every wall, lintel and jamb.
 */

/** An axis-aligned box centred at (x, y, z). */
export function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/**
 * Taper (or flare, with factors above 1) a geometry's upper part about its
 * vertical axis, linearly with height. Egyptian walls batter inward; cavetto
 * cornices flare outward. Call before translating.
 */
export function batter(g: THREE.BufferGeometry, topX: number, topZ: number) {
  const pos = g.attributes.position;
  g.computeBoundingBox();
  const minY = g.boundingBox!.min.y;
  const span = g.boundingBox!.max.y - minY;
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) - minY) / span;
    pos.setX(i, pos.getX(i) * (1 + (topX - 1) * k));
    pos.setZ(i, pos.getZ(i) * (1 + (topZ - 1) * k));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Planar world-space UVs picked by each vertex's dominant normal axis, so one
 * texture tile covers `tile` metres everywhere (`tileV` for height, if
 * different). Call once the geometry is in its final world position.
 */
export function worldUV(g: THREE.BufferGeometry, tile: number, tileV = tile) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = x / tile;
      v = z / tile;
    } else if (ax >= az) {
      u = (nor.getX(i) > 0 ? -z : z) / tile;
      v = y / tileV;
    } else {
      u = (nor.getZ(i) > 0 ? x : -x) / tile;
      v = y / tileV;
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * UVs for a horizontal band such as a cornice: `v` runs 0 → 1 from the band's
 * foot to its top, `u` follows the face in metres / `tileU`. Lets a painted
 * pattern sit exactly on the moulding however tall it is.
 */
export function bandUV(g: THREE.BufferGeometry, tileU: number) {
  g.computeBoundingBox();
  const y0 = g.boundingBox!.min.y;
  const h = g.boundingBox!.max.y - y0;
  worldUV(g, tileU);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(nor.getY(i)) < 0.9) uv.setY(i, (pos.getY(i) - y0) / h);
  }
  uv.needsUpdate = true;
  return g;
}

/** Scale existing UVs (e.g. a cylinder's 0–1 wrap) to metres per tile. */
export function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return g;
}

/** Merge geometries that share a material into one. Indexed and non-indexed parts may mix. */
export function merge(parts: THREE.BufferGeometry[]) {
  const mixed = parts.some((p) => p.index) && parts.some((p) => !p.index);
  const ready = mixed ? parts.map((p) => (p.index ? p.toNonIndexed() : p)) : parts;
  const merged = mergeGeometries(ready, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error("mergeGeometries failed: attribute mismatch");
  merged.computeBoundingSphere();
  return merged;
}

/** A cylinder running from point a to point b (mouldings, masts, struts). */
export function strut(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, radial = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1);
  scaleUV(g, (2 * Math.PI * Math.max(r0, r1)) / 4, len / 4);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/**
 * A papyrus-bundle column, base at y = 0, total height 11.6 m, in two parts:
 * the carved shaft (base, shaft, abacus) and the painted bell capital with
 * its binding bands. Relief UVs: one 8 m tile around and along.
 */
export function columnGeometry(radial = 16) {
  const T = 8;
  const cyl = (rt: number, rb: number, h: number, y: number) =>
    scaleUV(new THREE.CylinderGeometry(rt, rb, h, radial, 1), (2 * Math.PI * Math.max(rt, rb)) / T, h / T).translate(0, y + h / 2, 0);
  const shaft = merge([
    cyl(1.12, 1.18, 0.45, 0),
    cyl(0.84, 1.0, 8.75, 0.45),
    scaleUV(new THREE.BoxGeometry(2.05, 0.9, 2.05), 2.05 / T, 0.9 / T).translate(0, 10.7 + 0.45, 0),
  ]);
  // Capital texture is 2:1 and wraps once around; bands and bell share it.
  const bell = (rt: number, rb: number, h: number, y: number) =>
    scaleUV(new THREE.CylinderGeometry(rt, rb, h, radial, 1), 1, 1).translate(0, y + h / 2, 0);
  const capital = merge([bell(0.9, 0.9, 0.14, 8.4), bell(0.9, 0.9, 0.14, 8.75), bell(1.52, 0.86, 1.5, 9.2)]);
  return { shaft, capital };
}

/** An obelisk shaft of the given height, base at y = 0 (4 sides, tapering). */
export function obeliskGeometry(height: number) {
  const shaftH = height * 0.93;
  const shaft = new THREE.CylinderGeometry(0.62, 0.95, shaftH, 4, 1).rotateY(Math.PI / 4).translate(0, shaftH / 2, 0);
  // One texture tile across each face (see obeliskTextures); v runs the whole shaft.
  scaleUV(shaft, 4, 1);
  return shaft;
}

export function pyramidionGeometry(height: number) {
  const shaftH = height * 0.93;
  return new THREE.ConeGeometry(0.62, height - shaftH, 4, 1).rotateY(Math.PI / 4).translate(0, shaftH + (height - shaftH) / 2, 0);
}

type V3 = readonly [number, number, number];

const ellipsoid = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, w = 18, h = 12) =>
  new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);

const ellipsoidOf = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, w = 18, h = 12) => ellipsoid(r, x, y, z, sx, sy, sz, w, h);

/** A box with softened edges, as a carver leaves them. */
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)).translate(x, y, z);

/** A rounded limb from a to b, tapering from r0 to r1, with a ball at each joint; `seg` segments round. */
function limb(a: V3, b: V3, r0: number, r1 = r0, seg = 14) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const rings = Math.max(4, Math.round((seg * 10) / 14));
  return merge([strut(va, vb, r0, r1, seg), new THREE.SphereGeometry(r0, seg, rings).translate(...a), new THREE.SphereGeometry(r1, seg, rings).translate(...b)]);
}

const limbOf = (a: V3, b: V3, r0: number, r1 = r0, seg = 14) => limb(a, b, r0, r1, seg);

/** Toes along the front of a paw or foot: small rounded pads across z. */
const toes = (x: number, y: number, z: number, n: number, span: number, r: number, axis: "x" | "z", w = 10, h = 8) =>
  Array.from({ length: n }, (_, i) => {
    const o = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1);
    return axis === "x" ? ellipsoid(r, x, y, z + o, 1.1, 0.95, 0.75, w, h) : ellipsoid(r, x + o, y, z, 0.75, 0.95, 1.1, w, h);
  });

/** World UVs with u and v swapped: stripes that run along v become vertical (pleats). */
function pleatUV(g: THREE.BufferGeometry, tile: number) {
  worldUV(g, tile);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  uv.needsUpdate = true;
  return g;
}

/** The striped headcloth tile: fourteen bands to the metre (see nemesTextures). */
const NEMES_TILE = 1;
/** Statue stone tile (see statueTextures). */
const STONE_TILE = 4;

/**
 * A recumbent sphinx on a moulded plinth, facing +X, base at y = 0, about
 * 6 m long. The lion and the head are sculpted (see sculpt.ts): one body
 * with ribcage, tucked waist and haunches, shoulders rolling into forelegs
 * stretched to toed paws, hind legs folded along the flanks and the tail
 * curled on the plinth; a human face with brow, eyes, nose, lips and a
 * plaited beard, framed by the striped nemes with its wings, lappets, brow
 * band, uraeus and queue. `res` scales the sculpting cell (1: high tier).
 * Three geometries: carved stone, the striped headcloth and the plinth band.
 * A generator: run it a step per frame (see statues.ts).
 */
export function* sphinxGeometry(res = 1) {
  const lion = new Sculpt()
    // Ribcage, tucked waist, hindquarters and the spine running between them.
    .ell([0.3, 1.72, 0], [1.05, 0.7, 0.66])
    .ell([-0.85, 1.6, 0], [0.95, 0.56, 0.58], { k: 0.45 })
    .ell([-1.95, 1.64, 0], [0.62, 0.62, 0.6], { k: 0.35 })
    .cone([-2.0, 2.05, 0], [0.75, 2.33, 0], 0.16, 0.2, { k: 0.35 })
    // Chest and neck.
    .ell([1.0, 1.78, 0], [0.42, 0.66, 0.58], { k: 0.3 })
    .cone([0.95, 2.05, 0], [1.25, 2.75, 0], 0.42, 0.3, { k: 0.25 });
  for (const sx of [-1, 1]) {
    lion
      // Shoulder and upper foreleg, down to the elbow on the plinth.
      .ell([0.72, 1.98, sx * 0.4], [0.48, 0.52, 0.3], { k: 0.25 })
      .cone([0.85, 1.85, sx * 0.47], [1.0, 1.24, sx * 0.48], 0.27, 0.19, { k: 0.2 })
      // Forearm stretched forward, the paw and four toes.
      .cone([1.0, 1.22, sx * 0.48], [2.3, 1.17, sx * 0.48], 0.19, 0.15, { k: 0.12 })
      .ell([2.55, 1.13, sx * 0.48], [0.3, 0.13, 0.2], { k: 0.1 });
    for (const t of [-0.16, -0.055, 0.055, 0.16]) lion.ell([2.83, 1.1, sx * 0.48 + t], [0.1, 0.09, 0.055], { k: 0.03 });
    lion
      // Haunch: the folded thigh on the flank, knee forward and low.
      .ell([-1.7, 1.62, sx * 0.36], [0.78, 0.6, 0.36], { k: 0.3, rot: [0, 0, -0.2] })
      // Hind leg: the hock runs forward along the plinth to a toed paw.
      .cone([-2.2, 1.22, sx * 0.62], [-1.15, 1.15, sx * 0.74], 0.18, 0.13, { k: 0.15 })
      .ell([-0.9, 1.12, sx * 0.76], [0.26, 0.11, 0.15], { k: 0.08 });
    for (const t of [-0.09, 0, 0.09]) lion.ell([-0.66, 1.1, sx * 0.76 + t], [0.08, 0.08, 0.05], { k: 0.025 });
  }
  lion
    // Tail curled along the right flank, ending in a tuft.
    .cone([-2.45, 1.6, 0.3], [-2.58, 1.18, 0.62], 0.085, 0.075, { k: 0.08 })
    .cone([-2.58, 1.18, 0.62], [-2.05, 1.08, 0.9], 0.075, 0.068, { k: 0.05 })
    .cone([-2.05, 1.08, 0.9], [-1.25, 1.09, 0.97], 0.068, 0.06, { k: 0.05 })
    .ell([-1.1, 1.1, 0.97], [0.15, 0.085, 0.095], { k: 0.05 })
    // Flat on the plinth.
    .box([0, 0.47, 0], [4, 0.5, 2], 0, { cut: true });

  // The nemes: hood over the crown, wings flaring to the shoulders, lappets, queue, brow band.
  const cloth = new Sculpt()
    .ell([1.24, 3.2, 0], [0.44, 0.42, 0.41])
    .box([1.0, 2.95, 0], [0.12, 0.42, 0.38], 0.08, { k: 0.12 });
  for (const sx of [-1, 1]) {
    cloth
      .box([1.12, 2.88, sx * 0.38], [0.2, 0.46, 0.06], 0.05, { k: 0.1, rot: [-sx * 0.42, 0, 0] })
      .box([1.5, 2.5, sx * 0.34], [0.09, 0.42, 0.075], 0.035, { k: 0.04, rot: [-sx * 0.1, 0, 0.12] });
  }
  cloth
    .cone([0.88, 3.05, 0], [0.7, 2.42, 0], 0.11, 0.085, { k: 0.06 })
    // The face opening, cut back to the brow, then the hem across the forehead.
    .box([1.78, 2.88, 0], [0.2, 0.32, 0.27], 0.08, { cut: true, k: 0.03 })
    .box([1.62, 3.27, 0], [0.04, 0.045, 0.32], 0.03, { k: 0.02, rot: [0, 0, 0.35] });

  // The face, a solid of its own set into the opening (the lion's neck and the hood hide its back): mass, jaw, cheekbones, brow.
  const face = new Sculpt()
    .ell([1.36, 3.02, 0], [0.3, 0.38, 0.29])
    .ell([1.5, 2.95, 0], [0.22, 0.33, 0.26], { k: 0.1 })
    .ell([1.56, 2.73, 0], [0.13, 0.11, 0.15], { k: 0.08 })
    .ell([1.58, 2.98, 0.14], [0.1, 0.09, 0.1], { k: 0.06 })
    .ell([1.58, 2.98, -0.14], [0.1, 0.09, 0.1], { k: 0.06 })
    .ell([1.66, 3.15, 0], [0.05, 0.035, 0.21], { k: 0.05 });
  for (const sx of [-1, 1]) {
    face
      // Eye sockets and the eyes set in them; the ears at the cloth's edge.
      .ell([1.7, 3.075, sx * 0.1], [0.05, 0.032, 0.065], { cut: true, k: 0.025 })
      .ell([1.665, 3.07, sx * 0.1], [0.04, 0.026, 0.055], { k: 0.012 })
      .ell([1.52, 3.0, sx * 0.31], [0.06, 0.12, 0.05], { k: 0.03 })
      // The wings of the nostrils.
      .ell([1.74, 2.93, sx * 0.04], [0.04, 0.03, 0.03], { k: 0.02 });
  }
  face
    // Nose, lips.
    .cone([1.69, 3.11, 0], [1.77, 2.93, 0], 0.028, 0.045, { k: 0.03 })
    .ell([1.725, 2.855, 0], [0.04, 0.022, 0.1], { k: 0.02 })
    .ell([1.715, 2.81, 0], [0.035, 0.02, 0.085], { k: 0.015 })
    // Plaited beard hanging from the chin.
    .box([1.66, 2.47, 0], [0.065, 0.25, 0.07], 0.03, { k: 0.04, rot: [0, 0, 0.1] });
  for (let i = 0; i < 4; i++) face.box([1.735 - i * 0.01, 2.32 + i * 0.1, 0], [0.03, 0.014, 0.09], 0.006, { cut: true, k: 0.01 });
  face
    // The rearing cobra on the brow; nothing behind the cloth's opening.
    .cone([1.68, 3.26, 0], [1.71, 3.44, 0], 0.032, 0.022, { k: 0.02 })
    .ell([1.715, 3.44, 0], [0.025, 0.055, 0.045], { k: 0.015 })
    .box([0.9, 3.0, 0], [0.5, 1, 1], 0, { cut: true });

  const [lionStone] = yield* sculptSteps(lion, 0.08 * res, [STONE_TILE]);
  const [nemes] = yield* sculptSteps(cloth, 0.045 * res, [NEMES_TILE]);
  const [faceStone] = yield* sculptSteps(face, 0.019 * res, [STONE_TILE]);
  const plinth = worldUV(
    merge([
      // Base (the inscribed band is its own geometry), cavetto cornice, top slab.
      rbox(5.9, 0.16, 2.5, 0, 0.08, 0, 0.03),
      batter(new THREE.BoxGeometry(5.9, 0.22, 2.5), 1.025, 1.07).translate(0, 0.81, 0),
      box(6.08, 0.08, 2.7, 0, 0.96, 0),
    ]),
    STONE_TILE,
  );
  // The plinth's inscribed band: the temple's carved relief, a row of signs between the base and the cornice.
  const band = bandUV(box(5.9, 0.54, 2.5, 0, 0.43, 0), 2.6);
  return { stone: merge([plinth, lionStone!, faceStone!]), nemes: nemes!, band };
}

/**
 * A seated colossus of a pharaoh, as at Luxor and Abu Simbel, facing +Z, base
 * at y = 0, about 14.2 m tall; the back of the throne is at local z = -2.6.
 * Throne and back slab carry carved panels; the king sits with hands flat on
 * his knees, in a pleated kilt and a broad collar, the nemes and the double
 * crown, with toed feet, knees, arms, chest, face and plaited beard. Three
 * geometries: carved stone, the throne's relief and the striped cloth.
 */
export function colossusGeometry(detail = 1) {
  // Segment counts scale with `detail` (1: high tier); the low tier sees the colossi small and far.
  const n = (k: number) => Math.max(4, Math.round(k * detail));
  const rseg = detail < 0.8 ? 1 : 2;
  const limb = (a: V3, b: V3, r0: number, r1 = r0) => limbOf(a, b, r0, r1, n(14));
  const ellipsoid = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, w = 18, h = 12) =>
    ellipsoidOf(r, x, y, z, sx, sy, sz, n(w), n(h));
  const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.08) =>
    new RoundedBoxGeometry(w, h, d, rseg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)).translate(x, y, z);
  const stone = [
    // Pedestal and its moulding.
    rbox(4.9, 1.3, 6.4, 0, 0.65, -0.2, 0.06),
    box(5.1, 0.12, 6.6, 0, 1.36, -0.2),
    // Rolled edges framing the throne's carved panels.
    ...[-1, 1].flatMap((sx) => [
      limb([sx * 1.86, 1.45, 1.46], [sx * 1.86, 4.98, 1.46], 0.09),
      limb([sx * 1.86, 4.98, 1.46], [sx * 1.86, 4.98, -1.86], 0.09),
      limb([sx * 1.86, 1.45, -1.86], [sx * 1.86, 9.5, -1.86], 0.09),
    ]),
    rbox(3.8, 0.24, 0.8, 0, 9.66, -2.25, 0.1),
    // Feet, toes, shins and knees.
    ...[-1, 1].flatMap((sx) => [
      rbox(0.9, 0.42, 1.55, sx * 0.6, 1.63, 2.12, 0.16),
      ...toes(sx * 0.6, 1.58, 2.9, 5, 0.62, 0.11, "z", n(10), n(8)),
      limb([sx * 0.6, 1.95, 1.85], [sx * 0.62, 5.25, 1.95], 0.36, 0.45),
      // Thighs, from the hip to the knee.
      limb([sx * 0.6, 5.55, -0.7], [sx * 0.62, 5.55, 1.95], 0.56, 0.47),
      // Shoulder, upper arm, forearm along the thigh, and the hand flat on the knee.
      new THREE.SphereGeometry(0.5, n(16), n(12)).translate(sx * 1.28, 9.3, -0.85),
      limb([sx * 1.42, 9.2, -0.85], [sx * 1.4, 6.85, -0.72], 0.36, 0.31),
      limb([sx * 1.4, 6.72, -0.62], [sx * 1.12, 6.34, 1.35], 0.3, 0.24),
      rbox(0.5, 0.16, 0.5, sx * 0.98, 6.22, 1.7, 0.07),
      // Fingers over the knee, the thumb along the inside.
      ...[-0.17, -0.06, 0.06, 0.17].map((o) => limb([sx * 0.98 + o, 6.21, 1.95], [sx * 0.98 + o, 6.12, 2.32], 0.055, 0.045)),
      limb([sx * 0.72, 6.22, 1.72], [sx * 0.74, 6.16, 2.05], 0.06, 0.05),
      // Pectoral.
      ellipsoid(1, sx * 0.46, 8.72, -0.2, 0.6, 0.3, 0.12),
      // Ear.
      ellipsoid(0.16, sx * 0.62, 10.72, -0.72, 0.55, 1.0, 0.5, 10, 8),
    ]),
    // Torso, from a narrow waist to broad shoulders.
    batter(new RoundedBoxGeometry(1.8, 3.5, 1.3, rseg + 1, 0.35), 1.38, 1.0).translate(0, 7.95, -0.85),
    // Neck; a rounded face with cheeks and chin; brows, eyes, nose and lips.
    limb([0, 9.4, -0.85], [0, 10.05, -0.85], 0.44),
    ellipsoid(1, 0, 10.62, -0.6, 0.58, 0.78, 0.55, 22, 16),
    ellipsoid(1, 0.24, 10.45, -0.25, 0.26, 0.26, 0.2, 12, 10),
    ellipsoid(1, -0.24, 10.45, -0.25, 0.26, 0.26, 0.2, 12, 10),
    ellipsoid(1, 0, 10.05, -0.22, 0.24, 0.2, 0.22, 12, 10),
    // One soft brow ridge, almond eyes under it, and a nose that starts below the brow.
    ellipsoid(1, 0, 10.97, -0.2, 0.46, 0.07, 0.12, 18, 8),
    ellipsoid(0.07, 0.21, 10.84, -0.1, 1.6, 0.55, 0.5, 10, 8),
    ellipsoid(0.07, -0.21, 10.84, -0.1, 1.6, 0.55, 0.5, 10, 8),
    batter(new RoundedBoxGeometry(0.2, 0.34, 0.2, rseg, 0.06), 0.5, 0.5).translate(0, 10.58, -0.04),
    ellipsoid(1, 0, 10.26, -0.06, 0.2, 0.055, 0.06, 12, 8),
    // Cobra on the brow.
    new THREE.CylinderGeometry(0.06, 0.09, 0.42, n(8)).translate(0, 11.3, -0.12),
    // The double crown: the red crown's cylinder and back, the white crown's bulb rising from it, the curl in front.
    new THREE.CylinderGeometry(0.62, 0.76, 1.2, n(22)).translate(0, 11.95, -0.95),
    rbox(1.08, 1.05, 0.32, 0, 12.85, -1.42, 0.08),
    new THREE.LatheGeometry(
      [
        [0.5, 0],
        [0.47, 0.3],
        [0.4, 0.7],
        [0.32, 1.0],
        [0.27, 1.2],
        [0.31, 1.36],
        [0.28, 1.52],
        [0.16, 1.64],
        [0.0, 1.68],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      n(22),
    ).translate(0, 12.5, -0.95),
    new THREE.TorusGeometry(0.17, 0.04, n(6), n(16), Math.PI * 1.5).rotateY(Math.PI / 2).translate(0, 12.75, -0.36),
  ];
  // The throne and its back slab: carved panels (the hall's relief texture).
  const relief = [box(3.6, 3.56, 3.3, 0, 3.2, -0.25), box(3.6, 4.56, 0.7, 0, 7.3, -2.25)];
  const nemes = [
    // Headcloth wings and hood, lappets on the chest, the queue behind.
    batter(new RoundedBoxGeometry(2.35, 1.9, 1.35, rseg, 0.18), 0.62, 0.85).translate(0, 10.45, -1.0),
    new THREE.SphereGeometry(1, n(20), n(10), 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 0.4, 0.74).translate(0, 11.35, -0.9),
    batter(new RoundedBoxGeometry(0.45, 1.55, 0.3, rseg, 0.08), 0.75, 1).translate(0.82, 9.55, -0.25),
    batter(new RoundedBoxGeometry(0.45, 1.55, 0.3, rseg, 0.08), 0.75, 1).translate(-0.82, 9.55, -0.25),
    limb([0, 10.2, -1.6], [0, 9.2, -1.85], 0.22, 0.18),
    // Broad collar: rows of beads across the chest.
    new THREE.CylinderGeometry(1.12, 1.12, 0.1, n(28), 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 9.32, -0.16),
    // The plaited ceremonial beard.
    batter(new THREE.BoxGeometry(0.3, 0.85, 0.28), 0.8, 0.9).translate(0, 9.72, -0.12),
  ];
  // The kilt: pleats run down, so its stripes turn vertical. Its belt is plain stone.
  const kilt = pleatUV(rbox(2.3, 0.95, 2.4, 0, 5.72, 0.15, 0.22), NEMES_TILE);
  stone.push(rbox(2.0, 0.22, 1.45, 0, 6.28, -0.85, 0.08));
  return {
    stone: worldUV(merge(stone), STONE_TILE),
    relief: worldUV(merge(relief), 3.6),
    nemes: merge([worldUV(merge(nemes), NEMES_TILE), kilt]),
  };
}

/** Anubis's shrine chest: footprint and height, in the statue's own metres (before its scale in the hall). */
export const ANUBIS_SHRINE = { length: 4.0, width: 1.5, plinth: 0.25, chest: 1.75 } as const;
/** The jackal's inlaid eyes, in the statue's own (unscaled) frame: just proud of each eye's front. */
export const ANUBIS_EYES: readonly [number, number, number][] = [-1, 1].map((sx) => [
  sx * 0.1,
  ANUBIS_SHRINE.plinth + ANUBIS_SHRINE.chest + 0.23 + 1.712,
  1.17,
]);

/**
 * Anubis as the jackal recumbent on his shrine, after the guardian from the
 * tomb of Tutankhamun, facing +Z, base at y = 0. The chest stands on a
 * plinth with gilded sledge runners and carrying poles, gilded mouldings and
 * a cavetto cornice; its sides carry carved panels. On the lid the jackal
 * lies alert: forelegs stretched to the front edge, hind legs folded under
 * the haunches, a long neck raising the head, tall pointed ears, a slender
 * muzzle, and the tail hanging over the back. The jackal is sculpted (see
 * sculpt.ts); `res` scales its cell. Three geometries: the dark stone
 * jackal, the gilding (ears, eyes, collar, mouldings, poles) and the carved
 * chest. A generator: run it a step per frame (see statues.ts).
 */
export function* anubisGeometry(res = 1) {
  const { length: L, width: W, plinth: P, chest: C } = ANUBIS_SHRINE;
  const y0 = P + C + 0.23; // the lid the jackal lies on
  const halfL = L / 2;
  const halfW = W / 2;

  const chest = [box(W, C, L, 0, P + C / 2, 0)];

  const gilt = [
    // Mouldings: the rolled edges up each corner and around the top.
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => limb([sx * halfW, P, sz * halfL], [sx * halfW, P + C, sz * halfL], 0.05)),
    ),
    limb([-halfW, P + C, halfL], [halfW, P + C, halfL], 0.05),
    limb([-halfW, P + C, -halfL], [halfW, P + C, -halfL], 0.05),
    limb([halfW, P + C, -halfL], [halfW, P + C, halfL], 0.05),
    limb([-halfW, P + C, -halfL], [-halfW, P + C, halfL], 0.05),
    // Cavetto cornice and lid.
    batter(new THREE.BoxGeometry(W + 0.1, 0.18, L + 0.1), 1.07, 1.03).translate(0, P + C + 0.09, 0),
    box(W + 0.24, 0.05, L + 0.24, 0, P + C + 0.205, 0),
    // Sledge runners and the four carrying poles, with their capped ends.
    ...[-1, 1].flatMap((sx) => [
      limb([sx * (halfW - 0.12), P + 0.06, -halfL - 0.3], [sx * (halfW - 0.12), P + 0.06, halfL + 0.3], 0.07),
      limb([sx * (halfW + 0.12), P + 0.42, -halfL - 0.95], [sx * (halfW + 0.12), P + 0.42, halfL + 0.95], 0.065, 0.065),
      new THREE.SphereGeometry(0.09, 10, 8).translate(sx * (halfW + 0.12), P + 0.42, halfL + 0.95),
      new THREE.SphereGeometry(0.09, 10, 8).translate(sx * (halfW + 0.12), P + 0.42, -halfL - 0.95),
    ]),
  ];

  const y = y0;
  const body = new Sculpt()
    // Deep ribcage, tucked waist, rump, and the line of the back over them.
    .ell([0, y + 0.62, 0.3], [0.34, 0.5, 0.78])
    .ell([0, y + 0.46, -0.65], [0.28, 0.38, 0.65], { k: 0.3 })
    .ell([0, y + 0.52, -1.32], [0.3, 0.44, 0.42], { k: 0.25 })
    .cone([0, y + 0.82, -1.35], [0, y + 1.02, 0.55], 0.12, 0.15, { k: 0.3 })
    // Chest and the long neck.
    .ell([0, y + 0.7, 0.82], [0.28, 0.46, 0.3], { k: 0.2 })
    .cone([0, y + 0.85, 0.72], [0, y + 1.52, 0.98], 0.22, 0.16, { k: 0.2 });
  for (const sx of [-1, 1]) {
    body
      // Haunch, and the hind leg folded forward along the lid.
      .ell([sx * 0.22, y + 0.5, -1.12], [0.2, 0.42, 0.52], { k: 0.2, rot: [-0.25, 0, 0] })
      .cone([sx * 0.3, y + 0.15, -1.45], [sx * 0.36, y + 0.08, -0.62], 0.1, 0.07, { k: 0.1 })
      .ell([sx * 0.37, y + 0.06, -0.5], [0.075, 0.06, 0.15], { k: 0.05 })
      // Shoulder, and the foreleg stretched to the front edge.
      .ell([sx * 0.19, y + 0.72, 0.5], [0.17, 0.38, 0.28], { k: 0.2 })
      .cone([sx * 0.2, y + 0.55, 0.72], [sx * 0.2, y + 0.12, 0.98], 0.13, 0.09, { k: 0.12 })
      .cone([sx * 0.2, y + 0.1, 0.98], [sx * 0.19, y + 0.08, 1.74], 0.085, 0.06, { k: 0.06 })
      .ell([sx * 0.19, y + 0.06, 1.86], [0.085, 0.06, 0.14], { k: 0.05 });
    for (const t of [-0.05, -0.017, 0.017, 0.05]) body.ell([sx * 0.19 + t, y + 0.045, 1.99], [0.025, 0.035, 0.04], { k: 0.015 });
  }
  body
    // The tail along the lid and over the back edge, clear of the cornice.
    .cone([0, y + 0.6, -1.68], [0.08, y + 0.16, -1.98], 0.08, 0.07, { k: 0.08 })
    .cone([0.08, y + 0.16, -1.98], [0.12, y - 0.2, -2.22], 0.07, 0.065, { k: 0.05 })
    .cone([0.12, y - 0.2, -2.22], [0.12, y - 0.9, -2.22], 0.065, 0.072, { k: 0.04 })
    // Flat on the lid (the tail hangs past its back edge).
    .box([0, y - 0.5, 0.1], [1, 0.5, 2.08], 0, { cut: true });

  const head = new Sculpt()
    // Neck (overlapping the body's) with the collar round it.
    .cone([0, y + 0.92, 0.75], [0, y + 1.6, 0.99], 0.2, 0.16)
    // Skull, cheeks, the long muzzle and lower jaw, nose.
    .ell([0, y + 1.68, 0.97], [0.19, 0.2, 0.24], { k: 0.06 })
    .ell([0.1, y + 1.6, 1.08], [0.1, 0.11, 0.13], { k: 0.06 })
    .ell([-0.1, y + 1.6, 1.08], [0.1, 0.11, 0.13], { k: 0.06 })
    .cone([0, y + 1.66, 1.1], [0, y + 1.555, 1.7], 0.13, 0.04, { k: 0.08, squash: [0.82, 0.88, 1] })
    .cone([0, y + 1.53, 1.06], [0, y + 1.485, 1.58], 0.09, 0.03, { k: 0.04, squash: [0.85, 1, 1] })
    .ell([0, y + 1.565, 1.71], [0.042, 0.036, 0.04], { k: 0.02 });
  for (const sx of [-1, 1]) {
    head
      // Brow, eye socket and the inlaid eye.
      .ell([sx * 0.1, y + 1.76, 1.08], [0.06, 0.03, 0.06], { k: 0.03 })
      .ell([sx * 0.105, y + 1.715, 1.14], [0.035, 0.026, 0.04], { cut: true, k: 0.015 })
      .ell([sx * 0.1, y + 1.712, 1.13], [0.028, 0.02, 0.035], { mat: 1, k: 0.008 })
      // Tall ears, hollowed in front, gilded inside.
      .cone([sx * 0.13, y + 1.8, 0.92], [sx * 0.17, y + 2.34, 0.86], 0.13, 0.012, { k: 0.05, squash: [1, 1, 0.36] })
      .cone([sx * 0.13, y + 1.88, 0.97], [sx * 0.165, y + 2.27, 0.905], 0.09, 0.008, { cut: true, mat: 1, k: 0.01, squash: [1, 1, 0.24] });
  }
  head
    // The gilded collar, tied at the throat.
    .torus([0, y + 1.08, 0.81], 0.23, 0.04, { mat: 1, k: 0.015, rot: [0.37, 0, 0] })
    .box([0, y + 0.98, 1.03], [0.05, 0.09, 0.025], 0.015, { mat: 1, k: 0.01, rot: [0.37, 0, 0] });

  const [bodyStone] = yield* sculptSteps(body, 0.05 * res, [STONE_TILE]);
  const [headStone, headGold] = yield* sculptSteps(head, 0.024 * res, [STONE_TILE, STONE_TILE]);
  // The plinth under the chest.
  const plinth = worldUV(rbox(W + 0.5, P, L + 0.6, 0, P / 2, 0, 0.04), STONE_TILE);

  return {
    jackal: merge([plinth, bodyStone!, headStone!]),
    gold: merge([worldUV(merge(gilt), STONE_TILE), headGold!]),
    chest: worldUV(merge(chest), 2.4),
  };
}

/**
 * A date palm, base at y = 0: a leaning, tapering trunk and a crown of
 * drooping fronds. Returned as two geometries (two materials).
 */
export function palmGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 3.5, 0.05),
    new THREE.Vector3(1.1, 7.2, 0.2),
    new THREE.Vector3(2.0, 10.6, 0.35),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 10, 0.3, 7, false);
  const pos = trunk.attributes.position;
  // Taper towards the crown.
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const t = Math.min(1, Math.max(0, p.y / 10.6));
    const c = curve.getPoint(t);
    p.sub(c).multiplyScalar(1 - 0.35 * t).add(c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  trunk.computeVertexNormals();
  scaleUV(trunk, 3, 2);

  const crown = curve.getPoint(1);
  const fronds: THREE.BufferGeometry[] = [];
  const count = 12;
  for (let k = 0; k < count; k++) {
    const az = (k / count) * Math.PI * 2 + (k % 2) * 0.2;
    const up = 0.55 - (k % 3) * 0.28;
    const g = new THREE.PlaneGeometry(1.15, 5.2, 1, 7);
    const fp = g.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const t = fp.getY(i) / 5.2 + 0.5;
      const across = fp.getX(i) * (0.25 + 0.75 * Math.sin(Math.min(1, t * 1.25) * Math.PI));
      const reach = t * 5.2;
      // Rise a little, then droop with the weight of the leaflets.
      const y = reach * up - reach * reach * 0.16;
      const r = reach * Math.cos(up * 0.6);
      fp.setXYZ(i, Math.cos(az) * r - Math.sin(az) * across, y, Math.sin(az) * r + Math.cos(az) * across);
    }
    g.translate(crown.x, crown.y, crown.z);
    g.computeVertexNormals();
    fronds.push(g);
  }
  return { trunk, fronds: merge(fronds) };
}
