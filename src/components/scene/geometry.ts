import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

/** A box with softened edges, as a carver leaves them. */
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)).translate(x, y, z);

/** A rounded limb from a to b, tapering from r0 to r1, with a ball at each joint. */
function limb(a: V3, b: V3, r0: number, r1 = r0) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  return merge([strut(va, vb, r0, r1, 14), new THREE.SphereGeometry(r0, 14, 10).translate(...a), new THREE.SphereGeometry(r1, 14, 10).translate(...b)]);
}

/** Toes along the front of a paw or foot: small rounded pads across z. */
const toes = (x: number, y: number, z: number, n: number, span: number, r: number, axis: "x" | "z") =>
  Array.from({ length: n }, (_, i) => {
    const o = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1);
    return axis === "x" ? ellipsoid(r, x, y, z + o, 1.1, 0.95, 0.75, 10, 8) : ellipsoid(r, x + o, y, z, 0.75, 0.95, 1.1, 10, 8);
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
 * 6 m long: lion body with chest, haunches and a tail curled along the right
 * flank; forelegs stretched forward to toed paws; a human head with brow,
 * nose, ears and a short beard, in the striped nemes with its flaring wings,
 * lappets falling to the chest and a plaited queue behind. Two geometries:
 * carved stone, and the striped headcloth.
 */
export function sphinxGeometry() {
  const stone = [
    // Plinth: base (the inscribed band is its own geometry), cavetto cornice, top slab.
    rbox(5.9, 0.16, 2.5, 0, 0.08, 0, 0.03),
    batter(new THREE.BoxGeometry(5.9, 0.22, 2.5), 1.025, 1.07).translate(0, 0.81, 0),
    box(6.08, 0.08, 2.7, 0, 0.96, 0),
    // Lion: body, chest, haunches.
    ellipsoid(1, -0.5, 1.6, 0, 2.0, 0.6, 0.7, 22, 14),
    ellipsoid(1, 1.02, 1.95, 0, 0.64, 0.86, 0.66),
    ellipsoid(1, -1.85, 1.58, 0.36, 0.9, 0.58, 0.42),
    ellipsoid(1, -1.85, 1.58, -0.36, 0.9, 0.58, 0.42),
    // Hind paws tucked forward along the flanks.
    rbox(1.0, 0.26, 0.34, -0.95, 1.13, 0.78, 0.12),
    rbox(1.0, 0.26, 0.34, -0.95, 1.13, -0.78, 0.12),
    ...toes(-0.42, 1.1, 0.78, 3, 0.2, 0.08, "x"),
    ...toes(-0.42, 1.1, -0.78, 3, 0.2, 0.08, "x"),
    // Forelegs: upper leg from the chest, forearm to the paw.
    limb([0.95, 1.95, 0.46], [0.78, 1.3, 0.46], 0.26, 0.22),
    limb([0.95, 1.95, -0.46], [0.78, 1.3, -0.46], 0.26, 0.22),
    limb([0.78, 1.24, 0.46], [2.3, 1.18, 0.46], 0.2, 0.16),
    limb([0.78, 1.24, -0.46], [2.3, 1.18, -0.46], 0.2, 0.16),
    rbox(0.6, 0.26, 0.44, 2.52, 1.13, 0.46, 0.11),
    rbox(0.6, 0.26, 0.44, 2.52, 1.13, -0.46, 0.11),
    ...toes(2.84, 1.1, 0.46, 4, 0.3, 0.085, "x"),
    ...toes(2.84, 1.1, -0.46, 4, 0.3, 0.085, "x"),
    // Tail along the right flank, ending in a tuft.
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.45, 1.4, 0.3),
        new THREE.Vector3(-2.55, 1.12, 0.72),
        new THREE.Vector3(-2.0, 1.07, 0.9),
        new THREE.Vector3(-1.1, 1.1, 0.95),
      ]),
      16,
      0.07,
      8,
      false,
    ),
    ellipsoid(0.11, -1.05, 1.1, 0.95, 1.4, 0.8, 0.9, 10, 8),
    // Face: a rounded mask with cheeks and chin; brow, eyes, nose, lips, beard and ears.
    ellipsoid(1, 1.42, 3.0, 0, 0.29, 0.39, 0.31, 20, 14),
    ellipsoid(1, 1.5, 2.93, 0.13, 0.17, 0.16, 0.12, 12, 10),
    ellipsoid(1, 1.5, 2.93, -0.13, 0.17, 0.16, 0.12, 12, 10),
    ellipsoid(1, 1.56, 2.72, 0, 0.12, 0.1, 0.14, 12, 10),
    ellipsoid(1, 1.66, 3.16, 0, 0.06, 0.035, 0.24, 8, 14),
    ellipsoid(0.04, 1.69, 3.08, 0.1, 0.6, 0.55, 1.4, 10, 8),
    ellipsoid(0.04, 1.69, 3.08, -0.1, 0.6, 0.55, 1.4, 10, 8),
    batter(new RoundedBoxGeometry(0.13, 0.2, 0.12, 2, 0.04), 0.6, 0.5).translate(1.72, 2.96, 0),
    ellipsoid(1, 1.69, 2.81, 0, 0.035, 0.03, 0.12, 10, 8),
    rbox(0.17, 0.46, 0.17, 1.64, 2.44, 0, 0.06),
    ellipsoid(0.12, 1.3, 3.06, 0.37, 0.55, 1.0, 0.45, 10, 8),
    ellipsoid(0.12, 1.3, 3.06, -0.37, 0.55, 1.0, 0.45, 10, 8),
    // Fillet across the brow and the rearing cobra at its centre.
    box(0.05, 0.08, 0.68, 1.69, 3.33, 0),
    new THREE.CylinderGeometry(0.035, 0.05, 0.24, 8).translate(1.72, 3.44, 0),
  ];
  const nemes = [
    // Hood over the crown of the head.
    new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.5, 0.42, 0.5).translate(1.24, 3.3, 0),
    // Wings flaring behind the face to the shoulders.
    batter(new RoundedBoxGeometry(0.52, 0.92, 1.18, 2, 0.1), 0.9, 0.62).translate(1.12, 2.92, 0),
    // Lappets falling onto the chest beside the face.
    batter(new RoundedBoxGeometry(0.2, 1.05, 0.15, 2, 0.05), 0.8, 1).translate(1.58, 2.38, 0.38),
    batter(new RoundedBoxGeometry(0.2, 1.05, 0.15, 2, 0.05), 0.8, 1).translate(1.58, 2.38, -0.38),
    // The queue: the cloth gathered into a plait behind.
    limb([0.86, 3.0, 0], [0.62, 2.3, 0], 0.1, 0.08),
  ];
  // The plinth's inscribed band: the temple's carved relief, a row of signs between the base and the cornice.
  const band = bandUV(box(5.9, 0.54, 2.5, 0, 0.43, 0), 2.6);
  return { stone: worldUV(merge(stone), STONE_TILE), nemes: worldUV(merge(nemes), NEMES_TILE), band };
}

/**
 * A seated colossus of a pharaoh, as at Luxor and Abu Simbel, facing +Z, base
 * at y = 0, about 14.2 m tall; the back of the throne is at local z = -2.6.
 * Throne and back slab carry carved panels; the king sits with hands flat on
 * his knees, in a pleated kilt and a broad collar, the nemes and the double
 * crown, with toed feet, knees, arms, chest, face and plaited beard. Three
 * geometries: carved stone, the throne's relief and the striped cloth.
 */
export function colossusGeometry() {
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
      ...toes(sx * 0.6, 1.58, 2.9, 5, 0.62, 0.11, "z"),
      limb([sx * 0.6, 1.95, 1.85], [sx * 0.62, 5.25, 1.95], 0.36, 0.45),
      // Thighs, from the hip to the knee.
      limb([sx * 0.6, 5.55, -0.7], [sx * 0.62, 5.55, 1.95], 0.56, 0.47),
      // Shoulder, upper arm, forearm along the thigh, and the hand flat on the knee.
      new THREE.SphereGeometry(0.5, 16, 12).translate(sx * 1.28, 9.3, -0.85),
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
    batter(new RoundedBoxGeometry(1.8, 3.5, 1.3, 3, 0.35), 1.38, 1.0).translate(0, 7.95, -0.85),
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
    batter(new RoundedBoxGeometry(0.2, 0.34, 0.2, 2, 0.06), 0.5, 0.5).translate(0, 10.58, -0.04),
    ellipsoid(1, 0, 10.26, -0.06, 0.2, 0.055, 0.06, 12, 8),
    // Cobra on the brow.
    new THREE.CylinderGeometry(0.06, 0.09, 0.42, 8).translate(0, 11.3, -0.12),
    // The double crown: the red crown's cylinder and back, the white crown's bulb rising from it, the curl in front.
    new THREE.CylinderGeometry(0.62, 0.76, 1.2, 22).translate(0, 11.95, -0.95),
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
      22,
    ).translate(0, 12.5, -0.95),
    new THREE.TorusGeometry(0.17, 0.04, 6, 16, Math.PI * 1.5).rotateY(Math.PI / 2).translate(0, 12.75, -0.36),
  ];
  // The throne and its back slab: carved panels (the hall's relief texture).
  const relief = [box(3.6, 3.56, 3.3, 0, 3.2, -0.25), box(3.6, 4.56, 0.7, 0, 7.3, -2.25)];
  const nemes = [
    // Headcloth wings and hood, lappets on the chest, the queue behind.
    batter(new RoundedBoxGeometry(2.35, 1.9, 1.35, 2, 0.18), 0.62, 0.85).translate(0, 10.45, -1.0),
    new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 0.4, 0.74).translate(0, 11.35, -0.9),
    batter(new RoundedBoxGeometry(0.45, 1.55, 0.3, 2, 0.08), 0.75, 1).translate(0.82, 9.55, -0.25),
    batter(new RoundedBoxGeometry(0.45, 1.55, 0.3, 2, 0.08), 0.75, 1).translate(-0.82, 9.55, -0.25),
    limb([0, 10.2, -1.6], [0, 9.2, -1.85], 0.22, 0.18),
    // Broad collar: rows of beads across the chest.
    new THREE.CylinderGeometry(1.12, 1.12, 0.1, 28, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 9.32, -0.16),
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

/**
 * Anubis as the jackal recumbent on his shrine, after the guardian from the
 * tomb of Tutankhamun, facing +Z, base at y = 0. The chest stands on a
 * plinth with gilded sledge runners and carrying poles, gilded mouldings and
 * a cavetto cornice; its sides carry carved panels. On the lid the jackal
 * lies alert: forelegs stretched to the front edge, hind legs folded under
 * the haunches, a long neck raising the head, tall pointed ears, a slender
 * muzzle, and the tail hanging over the back. Three geometries: the dark
 * stone jackal, the gilding (ears, eyes, collar, mouldings, poles) and the
 * carved chest.
 */
export function anubisGeometry() {
  const { length: L, width: W, plinth: P, chest: C } = ANUBIS_SHRINE;
  const y0 = P + C + 0.23; // the lid the jackal lies on
  const halfL = L / 2;
  const halfW = W / 2;

  const chest = [box(W, C, L, 0, P + C / 2, 0)];

  const gold = [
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
    // Gilded insides of the ears, the eyes, the collar and its tie.
    ...[-1, 1].flatMap((sx) => [
      new THREE.ConeGeometry(0.095, 0.44, 12).scale(1, 1, 0.2).rotateZ(-sx * 0.14).rotateX(-0.12).translate(sx * 0.15, y0 + 1.97, 0.915),
      ellipsoid(0.045, sx * 0.16, y0 + 1.73, 1.16, 1.3, 0.7, 0.8, 10, 8),
    ]),
    new THREE.TorusGeometry(0.29, 0.04, 8, 28).rotateX(Math.PI / 2 - 0.5).translate(0, y0 + 1.06, 0.8),
    rbox(0.12, 0.22, 0.05, 0, y0 + 0.86, 0.98, 0.02),
  ];

  const jackal = [
    // Body, deep chest and the folded haunches.
    ellipsoid(1, 0, y0 + 0.52, -0.35, 0.42, 0.5, 1.35, 22, 14),
    ellipsoid(1, 0, y0 + 0.74, 0.72, 0.37, 0.62, 0.46),
    ellipsoid(1, 0.27, y0 + 0.52, -1.1, 0.27, 0.5, 0.62),
    ellipsoid(1, -0.27, y0 + 0.52, -1.1, 0.27, 0.5, 0.62),
    // Hind paws along the flanks, forelegs stretched forward to the front edge.
    ...[-1, 1].flatMap((sx) => [
      rbox(0.17, 0.16, 0.72, sx * 0.4, y0 + 0.09, -0.62, 0.07),
      limb([sx * 0.21, y0 + 0.32, 0.72], [sx * 0.21, y0 + 0.13, 0.95], 0.14, 0.1),
      limb([sx * 0.21, y0 + 0.11, 0.95], [sx * 0.2, y0 + 0.1, 1.72], 0.1, 0.085),
      rbox(0.19, 0.11, 0.3, sx * 0.2, y0 + 0.07, 1.86, 0.05),
      ...[-0.06, -0.02, 0.02, 0.06].map((o) => ellipsoid(0.04, sx * 0.2 + o, y0 + 0.05, 2.0, 0.9, 0.8, 1.2, 8, 6)),
    ]),
    // Neck, skull, muzzle, jaw and nose.
    limb([0, y0 + 0.88, 0.72], [0, y0 + 1.55, 0.94], 0.26, 0.2),
    ellipsoid(1, 0, y0 + 1.68, 0.97, 0.23, 0.23, 0.3),
    strut(new THREE.Vector3(0, y0 + 1.66, 1.12), new THREE.Vector3(0, y0 + 1.53, 1.72), 0.14, 0.05, 14),
    strut(new THREE.Vector3(0, y0 + 1.53, 1.08), new THREE.Vector3(0, y0 + 1.46, 1.6), 0.1, 0.035, 12),
    new THREE.SphereGeometry(0.055, 10, 8).translate(0, y0 + 1.53, 1.74),
    // Tall pointed ears.
    ...[-1, 1].map((sx) =>
      new THREE.ConeGeometry(0.14, 0.62, 14).scale(1, 1, 0.38).rotateZ(-sx * 0.14).rotateX(-0.12).translate(sx * 0.15, y0 + 2.0, 0.88),
    ),
    // The tail along the lid and over the back edge.
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.05, y0 + 0.45, -1.62),
        new THREE.Vector3(0.12, y0 + 0.12, -1.98),
        new THREE.Vector3(0.14, y0 - 0.4, -halfL - 0.12),
        new THREE.Vector3(0.12, y0 - 0.95, -halfL - 0.1),
      ]),
      16,
      0.075,
      8,
      false,
    ),
    // The plinth under the chest.
    rbox(W + 0.5, P, L + 0.6, 0, P / 2, 0, 0.04),
  ];

  return {
    jackal: worldUV(merge(jackal), STONE_TILE),
    gold: worldUV(merge(gold), STONE_TILE),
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
