import * as THREE from "three";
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
  scaleUV(shaft, 3.2 / 8, shaftH / 8);
  return shaft;
}

export function pyramidionGeometry(height: number) {
  const shaftH = height * 0.93;
  return new THREE.ConeGeometry(0.62, height - shaftH, 4, 1).rotateY(Math.PI / 4).translate(0, shaftH + (height - shaftH) / 2, 0);
}

const ellipsoid = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
  new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z);

/**
 * A recumbent sphinx on its plinth: lion body and haunch, forelegs and paws
 * stretched forward, upright chest, a head in the striped nemes with lappets.
 * Faces +X. Base at y = 0, about 5.6 m long.
 */
export function sphinxGeometry() {
  const body = new THREE.CapsuleGeometry(0.66, 2.3, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.95, 1).translate(-0.45, 1.62, 0);
  const parts = [
    box(5.6, 0.85, 2.3, 0, 0.42, 0),
    box(5.8, 0.16, 2.5, 0, 0.93, 0),
    body,
    ellipsoid(0.82, -1.55, 1.66, 0, 1.15, 0.92, 1.05),
    box(1.9, 0.36, 0.4, 1.6, 1.2, 0.42),
    box(1.9, 0.36, 0.4, 1.6, 1.2, -0.42),
    box(0.48, 0.3, 0.5, 2.52, 1.17, 0.42),
    box(0.48, 0.3, 0.5, 2.52, 1.17, -0.42),
    new THREE.CylinderGeometry(0.52, 0.68, 1.5, 12).translate(1.0, 2.02, 0),
    box(0.7, 0.82, 0.74, 1.27, 3.05, 0),
    batter(new THREE.BoxGeometry(0.9, 0.62, 1.2), 0.7, 0.62).translate(1.08, 3.34, 0),
    box(0.22, 1.0, 0.24, 1.44, 2.55, 0.42),
    box(0.22, 1.0, 0.24, 1.44, 2.55, -0.42),
    box(0.24, 0.3, 0.42, 1.68, 2.95, 0),
    box(1.5, 0.12, 0.12, -1.3, 1.08, 0.78),
  ];
  return worldUV(merge(parts), 4);
}

/**
 * A seated colossus of a pharaoh, as at Luxor and Abu Simbel: throne with
 * back slab, legs and feet, hands on knees, the nemes and the double crown.
 * Faces +Z. Base at y = 0, about 13.9 m tall; the back of the throne is at
 * local z = -2.6.
 */
export function colossusGeometry() {
  const parts = [
    box(4.8, 1.4, 6.2, 0, 0.7, -0.2),
    box(3.6, 3.6, 4.0, 0, 3.2, -0.6),
    box(3.6, 4.6, 0.7, 0, 7.3, -2.25),
    box(0.95, 3.6, 1.1, 0.62, 3.2, 1.75),
    box(0.95, 3.6, 1.1, -0.62, 3.2, 1.75),
    box(0.95, 0.5, 1.7, 0.62, 1.65, 2.05),
    box(0.95, 0.5, 1.7, -0.62, 1.65, 2.05),
    box(1.0, 1.1, 3.1, 0.62, 5.55, 0.6),
    box(1.0, 1.1, 3.1, -0.62, 5.55, 0.6),
    batter(new THREE.BoxGeometry(2.3, 3.6, 1.45), 1.22, 1.0).translate(0, 7.9, -0.9),
    box(0.6, 2.5, 0.7, 1.58, 8.05, -0.75),
    box(0.6, 2.5, 0.7, -1.58, 8.05, -0.75),
    box(0.55, 0.5, 2.4, 1.25, 6.35, 0.55),
    box(0.55, 0.5, 2.4, -1.25, 6.35, 0.55),
    batter(new THREE.BoxGeometry(2.3, 1.7, 1.3), 0.62, 0.8).translate(0, 10.5, -1.05),
    box(1.25, 1.55, 1.35, 0, 10.55, -0.75),
    box(0.42, 1.5, 0.42, 0.78, 9.6, -0.35),
    box(0.42, 1.5, 0.42, -0.78, 9.6, -0.35),
    box(0.3, 0.75, 0.3, 0, 9.5, -0.1),
    new THREE.CylinderGeometry(0.55, 0.82, 1.6, 12).translate(0, 12.15, -0.9),
    new THREE.CylinderGeometry(0.22, 0.42, 1.1, 10).translate(0, 13.45, -0.9),
  ];
  return worldUV(merge(parts), 4);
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
