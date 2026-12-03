import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { type Face, STELA } from "./layout";

/** Stone left around the carved panel on each side. */
export const STELA_RIM = 0.2;
/** How far the stela runs down into the sand below ground level. */
const BURIED = 0.45;
const BEVEL = 0.05;

/**
 * A stela: a slab with a shallow rounded top and weathered, chipped edges,
 * its carved panel (material group 0, UVs over [0,1]²) facing +Z with its
 * centre at the origin. The body (group 1) runs back to z = -depth and down
 * past the ground, which is STELA.faceY below the panel's centre.
 */
export function stelaGeometry(face: Face, depth: number, seed: number): THREE.BufferGeometry {
  const rand = rng(seed);
  const half = face.w / 2 + STELA_RIM - BEVEL;
  const bottom = -STELA.faceY - BURIED;
  const shoulder = face.h / 2 + STELA_RIM;
  // A shallow arch over the panel: rise a third of the half-width.
  const rise = half * 0.36;
  const radius = (half * half + rise * rise) / (2 * rise);
  const centreY = shoulder + rise - radius;
  const sweep = Math.asin(half / radius);

  // Outline, counter-clockwise from the bottom-left. Edges above ground are chipped inward a little.
  const pts: THREE.Vector2[] = [];
  const chip = (p: THREE.Vector2, inward: THREE.Vector2, y: number) => {
    const k = y > 0.3 - STELA.faceY ? rand() * rand() * 0.07 : 0;
    pts.push(p.clone().addScaledVector(inward, k));
  };
  pts.push(new THREE.Vector2(-half, bottom), new THREE.Vector2(half, bottom));
  for (let y = bottom + 0.3; y < shoulder; y += 0.22) chip(new THREE.Vector2(half, y), new THREE.Vector2(-1, 0), y);
  for (let i = 0; i <= 24; i++) {
    const a = sweep - (2 * sweep * i) / 24;
    const p = new THREE.Vector2(radius * Math.sin(a), centreY + radius * Math.cos(a));
    const inward = new THREE.Vector2(-Math.sin(a), -Math.cos(a));
    if (i === 0 || i === 24) pts.push(p);
    else chip(p, inward, p.y);
  }
  for (let y = shoulder - 0.11; y > bottom + 0.3; y -= 0.22) chip(new THREE.Vector2(-half, y), new THREE.Vector2(1, 0), y);

  const body = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: depth - 2 * BEVEL,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 2,
    curveSegments: 1,
  });
  // Extrusion runs 0 → depth along +Z with the bevel outside it; put the front cap at z = 0.
  body.translate(0, 0, -(depth - BEVEL));
  body.clearGroups();

  const panel = new THREE.PlaneGeometry(face.w, face.h).toNonIndexed();
  panel.translate(0, 0, 0.003);
  const merged = mergeGeometries([panel, body], true)!;
  body.dispose();
  panel.dispose();
  return merged;
}
