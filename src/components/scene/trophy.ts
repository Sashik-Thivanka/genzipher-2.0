import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The three trophies, turned on a lathe from the brand's trophy icon
 * (public/brand/trophy-*.svg, a 28-unit grid): a footed base, a slim stem,
 * a deep cup with straight sides, and two looped handles. The icon is the
 * same for every place; the metal tells them apart.
 */
export type TrophyKind = "gold" | "electrum" | "copper";

/** The icon runs from its base (y 23.33) to its rim (y 4.67); this is that span in metres. */
export const TROPHY_HEIGHT = 0.9;
const BASE_Y = 23.33;
const UNIT = TROPHY_HEIGHT / (BASE_Y - 4.67);
const CX = 14;

/** Icon coordinates → (radius, height) in metres. */
const at = (x: number, y: number) => new THREE.Vector2(Math.abs(x - CX) * UNIT, (BASE_Y - y) * UNIT);

export function trophyProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  // Base: three stepped courses inside the icon's foot line (10.4 → 17.6), each with a small chamfer,
  // then a waist up into the stem.
  pts.push(at(14, 23.33), at(17.6, 23.33), at(17.6, 22.95), at(17.45, 22.82));
  pts.push(at(16.95, 22.82), at(16.95, 22.32), at(16.8, 22.2));
  pts.push(at(16.25, 22.2), at(16.25, 21.62), at(16.05, 21.45));
  pts.push(at(15.2, 21.2), at(14.7, 20.6));
  // Stem, 14 ± 0.55, swelling into a knop halfway, up to the cup's foot at y 15.17.
  pts.push(at(14.55, 19.7), at(14.9, 19.15), at(15.4, 18.75), at(15.5, 18.4), at(15.4, 18.05), at(14.9, 17.65), at(14.55, 17.1));
  pts.push(at(14.55, 16.0), at(15.1, 15.3));
  // The cup's outside: a quarter-round from its foot to the rim's radius at y 10.5, then straight to the rim.
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    pts.push(at(CX + 4.67 * Math.sin(a), 10.5 + 4.67 * Math.cos(a)));
  }
  pts.push(at(18.67, 4.95), at(18.85, 4.67));
  // The lip, then the inside back down, a hair inside the wall.
  const wall = 0.35;
  pts.push(at(18.67 - wall, 4.67));
  for (let i = 0; i <= 14; i++) {
    const a = (1 - i / 14) * (Math.PI / 2);
    pts.push(at(CX + (4.67 - wall) * Math.sin(a), Math.min(10.5 + (4.67 - wall) * Math.cos(a), 14.6)));
  }
  pts.push(at(14, 14.6));
  return pts;
}

/** One handle: out from the rim, down, and curling back into the cup's side (icon x 18.67 → 22.17). */
function handle(side: 1 | -1) {
  const p = (x: number, y: number) => new THREE.Vector3(side * (x - CX) * UNIT, (BASE_Y - y) * UNIT, 0);
  const curve = new THREE.CatmullRomCurve3([p(18.3, 7), p(21.2, 7), p(22.17, 7.9), p(21.6, 10.4), p(19.9, 11.8), p(18.3, 12.25)]);
  return new THREE.TubeGeometry(curve, 32, 0.32 * UNIT, 6, false);
}

export function trophyGeometry(kind: TrophyKind): THREE.BufferGeometry {
  const cup = new THREE.LatheGeometry(trophyProfile(), 48);
  const parts = [cup, handle(1), handle(-1)].map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    return flat;
  });
  // Each part keeps its own smooth normals (recomputing on the merged soup would facet it).
  const merged = mergeGeometries(parts, false)!;
  // A touch smaller for the lower places, so first place reads first.
  const scale = kind === "gold" ? 1 : kind === "electrum" ? 0.92 : 0.86;
  merged.scale(scale, scale, scale);
  return merged;
}
