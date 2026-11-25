import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Geometry helpers. The temple is boxes and cylinders merged by material, so
 * a whole building costs one draw call; world-space UVs keep the carved
 * reliefs at one scale across every wall, lintel and jamb.
 */

/** An axis-aligned box centred at (x, y, z). */
export function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/**
 * Taper a box's upper half toward its vertical axis (Egyptian "batter").
 * Call before translating: scales vertices above y = 0 about the origin.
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
 * Replace UVs with planar world-space coordinates picked by each vertex's
 * dominant normal axis, so one texture tile covers `tile` metres everywhere.
 * Call after the geometry is in its final world position.
 */
export function worldUV(g: THREE.BufferGeometry, tile: number) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const ny = nor.getY(i);
    const nz = nor.getZ(i);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = x;
      v = z;
    } else if (ax >= az) {
      u = nx > 0 ? -z : z;
      v = y;
    } else {
      u = nz > 0 ? x : -x;
      v = y;
    }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Scale existing UVs (e.g. a cylinder's 0–1 wrap) to metres per tile. */
export function scaleUV(g: THREE.BufferGeometry, su: number, sv: number) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return g;
}

/** Merge geometries that share a material into one. */
export function merge(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error("mergeGeometries failed: attribute mismatch");
  merged.computeBoundingSphere();
  return merged;
}

/**
 * A papyrus-bundle column, base at y = 0, total height 11.6 m:
 * base disc, tapering shaft with binding bands, bell capital, abacus.
 * Relief UVs: one 8 m tile around and along.
 */
export function columnGeometry(radial = 16) {
  const T = 8;
  const cyl = (rt: number, rb: number, h: number, y: number) =>
    scaleUV(new THREE.CylinderGeometry(rt, rb, h, radial, 1), (2 * Math.PI * Math.max(rt, rb)) / T, h / T).translate(0, y + h / 2, 0);
  const parts = [
    cyl(1.12, 1.18, 0.45, 0),
    cyl(0.84, 1.0, 8.75, 0.45),
    cyl(0.9, 0.9, 0.14, 8.4),
    cyl(0.9, 0.9, 0.14, 8.75),
    cyl(1.52, 0.86, 1.5, 9.2),
    scaleUV(new THREE.BoxGeometry(2.05, 0.9, 2.05), 2.05 / T, 0.9 / T).translate(0, 10.7 + 0.45, 0),
  ];
  return merge(parts);
}

/** An obelisk of the given height, base at y = 0: tapered shaft (4 sides) and a pyramidion. */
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

/**
 * A recumbent sphinx, simplified to blocks: plinth, body, chest and head.
 * Faces +X; rotate per instance. Base at y = 0.
 */
export function sphinxGeometry() {
  const parts = [
    box(4.4, 0.9, 2.0, 0, 0.45, 0),
    box(3.2, 1.1, 1.35, -0.35, 1.45, 0),
    box(1.1, 1.75, 1.25, 1.25, 1.78, 0),
    box(0.95, 0.9, 0.85, 1.45, 3.0, 0),
    box(0.5, 0.35, 1.2, 1.7, 1.05, 0),
  ];
  const g = merge(parts);
  return worldUV(g, 8);
}
