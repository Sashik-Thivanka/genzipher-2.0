import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { type Face, PARTNER_TABLET } from "./layout";

/** Stone left round the carved face. */
const RIM = 0.15;
/** How far the slab runs on below the face, into the sand. */
const BURIED = 0.4;
const BEVEL = 0.03;
/** The break never comes closer than this to the face's top edge. */
const CLEAR = 0.05;

const halfWidth = (face: Face) => face.w / 2 + RIM;
const bottom = (face: Face) => -face.h / 2 - RIM - BURIED;

/**
 * The jagged line the tablet snapped along, left to right across its top,
 * in the face's frame (centre at the origin). It always passes above the
 * carved face, so the copy below it stays whole.
 */
export function breakLine(face: Face, seed: number): THREE.Vector2[] {
  const rand = rng(seed * 7919 + 13);
  const hw = halfWidth(face);
  const top = face.h / 2 + CLEAR;
  const steps = 9 + Math.floor(rand() * 4);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = -hw + (2 * hw * i) / steps + (i > 0 && i < steps ? (rand() - 0.5) * (hw / steps) : 0);
    // A sawtooth: alternate teeth and notches, the whole line tilting one way.
    const tilt = ((seed % 3) - 1) * 0.12 * (x / hw);
    const tooth = i % 2 ? 0.14 + rand() * 0.22 : rand() * 0.08;
    pts.push(new THREE.Vector2(x, top + Math.max(0, tooth + tilt + 0.08)));
  }
  return pts;
}

/** An extruded outline whose front cap sits at z = 0, running back to -depth. */
function extrude(outline: THREE.Vector2[], depth: number) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: depth - 2 * BEVEL,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 1,
    curveSegments: 1,
  });
  g.translate(0, 0, -(depth - BEVEL));
  g.clearGroups();
  // An extrusion is already non-indexed (asking again only warns).
  return g.index ? g.toNonIndexed() : g;
}

/**
 * A partner tablet broken across its top: the slab, still carrying its
 * carved panel (material group 0, UVs over [0,1]², the stone group 1), and
 * 3–6 fragments of the lost top lying in the sand off one side (`seed`'s
 * parity picks the side: even left, odd right). Same seed, same stone.
 */
export function brokenTabletGeometry(face: Face, seed: number): { slab: THREE.BufferGeometry; fragments: THREE.BufferGeometry; count: number } {
  const hw = halfWidth(face);
  const y0 = bottom(face);
  const line = breakLine(face, seed);
  const outline = [new THREE.Vector2(-hw, y0), new THREE.Vector2(hw, y0), ...line.slice().reverse()];
  const body = extrude(outline, PARTNER_TABLET.depth);
  const panel = new THREE.PlaneGeometry(face.w, face.h).toNonIndexed().translate(0, 0, 0.003);
  const slab = mergeGeometries([panel, body], true)!;
  panel.dispose();
  body.dispose();

  const rand = rng(seed * 104729 + 7);
  const count = 3 + Math.floor(rand() * 4);
  const side = seed % 2 === 0 ? -1 : 1;
  const parts: THREE.BufferGeometry[] = [];
  let x = hw + BEVEL + 0.08;
  for (let i = 0; i < count; i++) {
    const r = 0.16 + rand() * 0.24;
    const n = 5 + Math.floor(rand() * 3);
    const poly: THREE.Vector2[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rand() * 0.4;
      poly.push(new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(r * (0.6 + 0.4 * rand())));
    }
    const piece = extrude(poly, 0.12 + rand() * 0.18);
    piece.rotateZ(rand() * Math.PI * 2);
    // Down by the slab's foot, where the sand would have caught them, each a little further out.
    piece.translate(side * (x + r + BEVEL), y0 + BURIED + 0.25 + rand() * 0.5, 0.02);
    x += 2 * r + 0.06 + rand() * 0.25;
    parts.push(piece);
  }
  const fragments = mergeGeometries(parts, true)!;
  parts.forEach((p) => p.dispose());
  return { slab, fragments, count };
}
