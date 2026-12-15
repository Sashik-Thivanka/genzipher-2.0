import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { site } from "@/content/site";
import { Sculpt, sculptSteps, type V3 } from "./sculpt";
import { staged } from "./staged";

/**
 * The prize chamber's three trophies, one on each pillar: lidded cups after
 * the lotus chalices of the New Kingdom, turned and chased. Each stands on a
 * stepped plinth of black onyx with a gold fillet, a gold plaque on its
 * front marked with the place in Egyptian numerals (one stroke for each).
 * Above it a beaded foot, a stem with a beaded knop, a bowl whose foot is
 * wrapped in lotus petals, a cloisonné frieze of gold and black glass under
 * the rim, scroll handles ending in volutes, a lid gadrooned with petals and
 * a lotus bud for a finial. The cup is in the prize's metal (site.prizes:
 * gold, electrum, copper); the beads, rims, finial and plaque are gold on
 * all three. Each bowl carries its title's emblem on its front: the winged
 * sun disk for the Crown of Ra, the wedjat for the Eye of Horus, and Thoth's
 * moon, the full disk in its crescent, for the Scroll of Thoth.
 *
 * Each is a signed distance sculpt (sculpt.ts) in pieces, meshed with its
 * own occlusion, one geometry per material slot. The frieze's cloisons, the
 * hammer marks, burnish and the onyx's veins are drawn by the materials
 * (metals.ts), in the trophy's own space so they turn with it.
 *
 * Local frame: standing on y = 0, facing +z, modelled 1 m tall (and set on
 * the pillar TROPHY_SCALE times that).
 */

export type Metal = (typeof site.prizes.items)[number]["metal"];
export const TROPHY_METAL = Object.fromEntries(site.prizes.items.map((p) => [p.place, p.metal])) as Record<1 | 2 | 3, Metal>;

/** The sculpts are modelled 1 m tall; on its pillar each stands this many times that. */
export const TROPHY_SCALE = 1.4;
/** Every trophy's height on its pillar, plinth to finial, in metres. */
export const TROPHY_HEIGHT = TROPHY_SCALE;

/** Material slots: each metal paints them its own way (see metals.ts). */
export const SLOT = {
  /** The cup itself, in the prize's metal: foot, stem, bowl, handles, lid. */
  body: 0,
  /** Gold work on every trophy: beads, rims, the finial, the plaque, the emblem's gold. */
  gilt: 1,
  /** The frieze under the rim: gold cloisons filled with black glass. */
  frieze: 2,
  /** The plinth: black onyx. */
  stone: 3,
  /** Black glass inlay: the emblem's field and feathers, the plaque's ground. */
  inlay: 4,
  /** The wedjat's white: calcite. */
  eye: 5,
  /** Its pupil: obsidian. */
  pupil: 6,
} as const;
export const SLOT_COUNT = 7;

/** How far out each vertex looks for surfaces closing in on it (its occlusion), in cells. */
const AO_CELLS = 5;
/** Cells: the gold work and emblems at 3 mm, the turned body and the frieze coarser, the plinth's flat stone coarser still. */
const FINE = 0.003;
const BAND = 0.0038;
const TURNED = 0.0045;
const STONE = 0.009;

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Euler angles (XYZ) turning a shape's local +z toward n, then `spin` about it. */
const facing = (n: V3, spin = 0): V3 => [-Math.asin(Math.max(-1, Math.min(1, n[1]))), Math.atan2(n[0], n[2]), spin];

/** Where a ray meets the sculpt so far; a missed ray is a mistake in the sculpt. */
function hit(s: Sculpt, from: V3, dir: V3): V3 {
  const p = s.hit(from, norm(dir));
  if (!p) throw new Error(`trophies: nothing hit from ${from.map((v) => v.toFixed(3))}`);
  return p;
}
/** The surface point at angle a round the axis (0: the front, +z) and height y. */
const around = (s: Sculpt, a: number, y: number) => hit(s, [Math.sin(a), y, Math.cos(a)], [-Math.sin(a), 0, -Math.cos(a)]);
/** A point pulled onto the surface along -n from just outside it. */
const snap = (s: Sculpt, q: V3, n: V3) => hit(s, add(q, n, 0.05), [-n[0], -n[1], -n[2]]);

/** A cord of round cones through points, radius r (or r[i] at each point). */
function cord(s: Sculpt, pts: V3[], r: number | number[], o: { mat: number; k?: number; squash?: V3 }) {
  const at = (i: number) => (typeof r === "number" ? r : r[i]);
  for (let i = 0; i + 1 < pts.length; i++) s.cone(pts[i], pts[i + 1], at(i), at(i + 1), { mat: o.mat, k: o.k ?? 0.003, squash: o.squash });
}

/** A smooth path through points (Catmull-Rom), `per` points to each span, with a value carried along it. */
function spline(pts: V3[], vals: number[], per: number) {
  const P: V3[] = [];
  const R: number[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i + 1 < pts.length; i++)
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const c = (k: number) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
      P.push([c(0), c(1), c(2)]);
      R.push(vals[i] + (vals[i + 1] - vals[i]) * t);
    }
  P.push(pts[pts.length - 1]);
  R.push(vals[vals.length - 1]);
  return { P, R };
}

/** Beads round the axis at height y, their centres on a ring of radius R. */
function beads(s: Sculpt, y: number, R: number, count: number, r: number) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    s.ell([R * Math.sin(a), y, R * Math.cos(a)], [r, r, r], { mat: SLOT.gilt, k: 0.0008 });
  }
}

/**
 * The turned body's outline, (radius, height) up from the plinth: foot, stem and knop, bowl, lid.
 * Each is closed along the axis; they overlap a little where they meet and are blended there.
 */
const FOOT: [number, number][] = [
  [0.15, 0.108], [0.153, 0.113], [0.153, 0.121], [0.148, 0.126], [0.14, 0.128], [0.139, 0.135], [0.128, 0.142],
  [0.105, 0.151], [0.082, 0.162], [0.062, 0.176], [0.048, 0.192], [0.04, 0.206], [0.036, 0.214],
];
const STEM: [number, number][] = [
  [0.03, 0.205], [0.028, 0.222], [0.03, 0.235], [0.042, 0.247], [0.054, 0.26], [0.058, 0.27], [0.055, 0.28],
  [0.045, 0.292], [0.032, 0.303], [0.026, 0.315], [0.025, 0.33], [0.03, 0.345],
];
const BOWL: [number, number][] = [
  [0.03, 0.335], [0.048, 0.345], [0.074, 0.354], [0.1, 0.368], [0.124, 0.387], [0.144, 0.412], [0.159, 0.442],
  [0.169, 0.478], [0.175, 0.52], [0.177, 0.56], [0.178, 0.6], [0.18, 0.64], [0.185, 0.68], [0.192, 0.71],
  [0.2, 0.73], [0.207, 0.746], [0.208, 0.75],
];
const LID: [number, number][] = [
  [0.213, 0.748], [0.215, 0.753], [0.213, 0.759], [0.198, 0.762], [0.19, 0.768], [0.176, 0.782], [0.155, 0.8],
  [0.128, 0.816], [0.098, 0.83], [0.07, 0.841], [0.048, 0.85], [0.034, 0.858], [0.027, 0.866], [0.026, 0.874],
];
const BUD: [number, number][] = [
  [0.022, 0.866], [0.03, 0.872], [0.031, 0.879], [0.024, 0.884], [0.019, 0.89], [0.024, 0.898], [0.033, 0.912],
  [0.038, 0.93], [0.036, 0.95], [0.028, 0.968], [0.016, 0.985], [0.004, 0.998], [0, 1],
];

/** A profile closed along the axis: down from its last point's height to its first's. */
const solid = (outline: [number, number][]): [number, number][] => [[0, outline[0][1]], ...outline, [0, outline[outline.length - 1][1]]];

/** The bowl's radius at height y, read off its outline. */
export function bowlRadius(y: number) {
  for (let i = 1; i < BOWL.length; i++) {
    const [r0, y0] = BOWL[i - 1];
    const [r1, y1] = BOWL[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return BOWL[BOWL.length - 1][0];
}

/**
 * A trophy's pieces, each sculpted and meshed at its own cell. Each piece is a closed surface; where
 * two meet they simply overlap, as the parts of a real cup are made separately and soldered. Small
 * pieces keep the sculpting grids (a box round each piece) small.
 */
class Pieces {
  readonly list: { s: Sculpt; cell: number }[] = [];
  add(cell: number) {
    const s = new Sculpt();
    this.list.push({ s, cell });
    return s;
  }

  /** Mesh each piece (each shading the others' occlusion) and merge them slot by slot. */
  *mesh(res: number) {
    const tiles = new Array(SLOT_COUNT).fill(1);
    const bySlot: THREE.BufferGeometry[][] = Array.from({ length: SLOT_COUNT }, () => []);
    for (const p of this.list) {
      const occluders = this.list.filter((q) => q !== p).map((q) => q.s);
      const out = yield* sculptSteps(p.s, p.cell * res, tiles, { ao: p.cell * AO_CELLS, indexed: true, occluders });
      out.forEach((g, i) => g && bySlot[i].push(g));
    }
    return bySlot.map((list) => {
      if (list.length < 2) return list[0] ?? null;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      return merged;
    });
  }
}

/** The plinth: two courses of onyx, a gold fillet between, and the plaque with the place's strokes. */
function plinth(pieces: Pieces, place: 1 | 2 | 3) {
  pieces
    .add(STONE)
    .box([0, 0.036, 0], [0.215, 0.036, 0.215], 0.008, { mat: SLOT.stone })
    .box([0, 0.094, 0], [0.19, 0.016, 0.19], 0.006, { mat: SLOT.stone });
  const gold = pieces.add(FINE);
  gold
    // The fillet is a frame: its middle, hidden between the courses, is left out.
    .box([0, 0.0745, 0], [0.199, 0.0035, 0.199], 0.002, { mat: SLOT.gilt })
    .box([0, 0.0745, 0], [0.18, 0.01, 0.18], 0, { cut: true })
    .box([0, 0.036, 0.215], [0.085, 0.022, 0.004], 0.002, { mat: SLOT.gilt })
    .box([0, 0.036, 0.2195], [0.075, 0.015, 0.0025], 0.0008, { cut: true, mat: SLOT.inlay });
  for (let i = 0; i < place; i++) gold.box([(i - (place - 1) / 2) * 0.014, 0.036, 0.2175], [0.0028, 0.01, 0.0018], 0.001, { mat: SLOT.gilt });
}

/** A scroll handle on side sx: out from under the rim, down, and back into the bowl, a volute curling over its top. */
function handle(pieces: Pieces, body: Sculpt, sx: 1 | -1) {
  const s = pieces.add(FINE);
  const at = (x: number, y: number): V3 => [sx * x, y, 0];
  const loop: V3[] = [
    at(bowlRadius(0.7) - 0.006, 0.7), at(0.222, 0.716), at(0.262, 0.716), at(0.292, 0.698), at(0.308, 0.665), at(0.31, 0.625),
    at(0.3, 0.585), at(0.28, 0.548), at(0.252, 0.518), at(0.222, 0.498), at(bowlRadius(0.488) - 0.004, 0.488),
  ];
  const thick = loop.map((_, i) => (i === 0 || i === loop.length - 1 ? 0.013 : i === 1 || i === loop.length - 2 ? 0.012 : 0.011));
  // A strap, flatter across than it is deep, drawn smooth: a tight blend, so its joints don't swell.
  const strap = spline(loop, thick, 4);
  cord(s, strap.P, strap.R, { mat: SLOT.body, k: 0.0008, squash: [1, 1, 0.72] });
  // The volute: up from the loop's top, over outward and round, tightening.
  const C = [0.3, 0.738] as const;
  const a0 = Math.atan2(-0.021, -0.03);
  const curl: V3[] = [];
  const r: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const rho = 0.026 * (1 - 0.7 * t);
    const a = a0 - t * 1.75 * Math.PI;
    curl.push(at(C[0] + rho * Math.cos(a), C[1] + rho * Math.sin(a)));
    r.push(0.009 * (1 - 0.55 * t));
  }
  // The volute meets the strap with a fillet; along itself, a tight blend.
  const v = spline(curl, r, 2);
  s.cone(v.P[0], v.P[1], v.R[0], v.R[1], { mat: SLOT.body, k: 0.005, squash: [1, 1, 0.8] });
  cord(s, v.P.slice(1), v.R.slice(1), { mat: SLOT.body, k: 0.0008, squash: [1, 1, 0.8] });
  // Where it joins the bowl: a palmette fanning down under the upper root, a drop under the lower.
  const side = (sx * Math.PI) / 2;
  for (let i = -2; i <= 2; i++) {
    const p = around(body, side + (i * 0.016) / bowlRadius(0.68), 0.682 - 0.006 * Math.abs(i));
    s.ell(p, [0.0055, 0.017 - 0.002 * Math.abs(i), 0.004], { mat: SLOT.gilt, k: 0.002, rot: facing(body.normal(p), -sx * i * 0.32) });
  }
  const drop = around(body, side, 0.468);
  s.ell(drop, [0.011, 0.02, 0.0055], { mat: SLOT.body, k: 0.004, rot: facing(body.normal(drop)) });
}

/** The gold work round the body: beads at the foot, the knop, either side of the frieze and on the lid's flange; the rims. */
function trim(pieces: Pieces) {
  const s = pieces.add(FINE);
  beads(s, 0.117, 0.153, 60, 0.0055);
  beads(s, 0.27, 0.058, 30, 0.0045);
  beads(s, 0.656, bowlRadius(0.656), 64, 0.0042);
  beads(s, 0.704, bowlRadius(0.704), 68, 0.0042);
  beads(s, 0.7535, 0.215, 72, 0.0052);
  s.torus([0, 0.207, 0], 0.034, 0.006, { mat: SLOT.gilt })
    .torus([0, 0.338, 0], 0.03, 0.006, { mat: SLOT.gilt })
    .torus([0, 0.744, 0], 0.205, 0.0055, { mat: SLOT.gilt })
    .torus([0, 0.866, 0], 0.027, 0.006, { mat: SLOT.gilt });
  // The frieze: a band standing a few millimetres proud of the bowl between the rows of beads.
  const ys = [0.662, 0.671, 0.68, 0.689, 0.698];
  const ring: [number, number][] = [
    ...ys.map((y) => [bowlRadius(y) - 0.004, y] as [number, number]).reverse(),
    ...ys.map((y, i) => [bowlRadius(y) + (i === 0 || i === ys.length - 1 ? 0.0025 : 0.0035), y] as [number, number]),
  ];
  pieces.add(BAND).lathe([0, 0, 0], ring, { mat: SLOT.frieze });
  // The finial: a lotus bud, its petals closed.
  pieces.add(FINE).lathe([0, 0, 0], solid(BUD), { mat: SLOT.gilt, petals: [{ n: 6, y0: 0.892, y1: 0.995, depth: 0.004, width: 0.95, short: 0.8 }] });
}

/** A frame on the bowl's front at height y: the point, its normal and the surface's own across and up. */
function frontFrame(body: Sculpt, y: number) {
  const p = around(body, 0, y);
  const n = body.normal(p);
  const tx = norm(cross([0, 1, 0], n));
  const ty = norm(cross(n, tx));
  return { p, n, tx, ty };
}

/** The winged sun disk across the bowl's front: the Crown of Ra. */
function wingedDisk(pieces: Pieces, body: Sculpt) {
  const s = pieces.add(FINE);
  const y0 = 0.588;
  const r0 = bowlRadius(y0);
  const { p, n } = frontFrame(body, y0);
  s.ell(add(p, n, 0.002), [0.031, 0.031, 0.0085], { mat: SLOT.gilt, k: 0.002, rot: facing(n) });
  for (const sx of [-1, 1]) {
    // A cobra hanging from each side of the disk, its hood spread.
    const hood = add(around(body, (sx * 0.035) / r0, y0 - 0.022), n, 0.003);
    s.ell(hood, [0.0065, 0.013, 0.003], { mat: SLOT.gilt, k: 0.0015, rot: facing(n) })
      .ell(add(hood, [0, 0.013, 0.002]), [0.0038, 0.0045, 0.0045], { mat: SLOT.gilt, k: 0.0015 });
    cord(s, [add(hood, [0, -0.01, 0]), add(hood, [sx * 0.004, -0.02, 0.001]), add(hood, [sx * 0.001, -0.027, 0.002])], [0.0035, 0.003, 0.0018], { mat: SLOT.gilt });
    // The wings: four rows of long feathers, black glass and gold by turns, the lowest longest, the tips lifting.
    for (let k = 0; k < 4; k++) {
      const len = [0.1, 0.126, 0.148, 0.165][k];
      const yk = y0 + 0.016 - k * 0.011;
      const pts: V3[] = [];
      const rr: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const arc = 0.032 + len * t;
        const q = around(body, (sx * arc) / r0, yk + 0.02 * Math.pow(t, 2.2));
        pts.push(add(q, body.normal(q), 0.0018));
        rr.push(0.0052 * (1 - 0.45 * t));
      }
      cord(s, pts, rr, { mat: k % 2 ? SLOT.gilt : SLOT.inlay, k: 0.0015 });
    }
    // Small covert feathers over the wing's root.
    for (let i = 0; i < 7; i++) {
      const q = around(body, (sx * (0.036 + i * 0.0095)) / r0, y0 + 0.027 + 0.0014 * i);
      s.ell(add(q, n, 0.0012), [0.0042, 0.0042, 0.0032], { mat: SLOT.gilt, k: 0.001 });
    }
  }
}

/** The medallions' size: their emblems are drawn at 1 and set this many times larger. */
const E = 1.25;

/** A black glass medallion on the bowl's front, rimmed in gold, for the emblems of the second and third places. */
function medallion(pieces: Pieces, body: Sculpt) {
  const s = pieces.add(FINE);
  const f = frontFrame(body, 0.59);
  s.ell(add(f.p, f.n, -0.0005), [0.062 * E, 0.043 * E, 0.0062], { mat: SLOT.inlay, k: 0.002, rot: facing(f.n) });
  const rim: V3[] = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const q = around(body, (0.062 * E * Math.cos(a)) / bowlRadius(0.59), 0.59 + 0.043 * E * Math.sin(a));
    rim.push(add(q, body.normal(q), 0.0022));
  }
  cord(s, rim, 0.0036, { mat: SLOT.gilt, k: 0.0015 });
  /** A point on the medallion's face, u across and v up from its centre (in the emblem's units). */
  const on = (u: number, v: number) => snap(s, add(add(f.p, f.tx, u * E), f.ty, v * E), f.n);
  return { s, f, on };
}

/** The wedjat, the Eye of Horus, in gold, calcite and obsidian on its medallion. */
function wedjat(pieces: Pieces, body: Sculpt) {
  const { s, f, on } = medallion(pieces, body);
  // The brow, arched, then the eye under it.
  const brow: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = -0.026 + (i / 8) * 0.058;
    brow.push(add(on(u, 0.02 + 0.005 * Math.sin((i / 8) * Math.PI) - 0.002 * (i / 8)), f.n, 0.001));
  }
  cord(s, brow, brow.map((_, i) => 0.0034 * E * (1 - 0.35 * (i / 8))), { mat: SLOT.gilt, k: 0.0015 });
  const c = on(-0.002, 0.004);
  const w = 0.021;
  const h = 0.0092;
  // The eye's sizes on the face, its outline traced in emblem units through `on`.
  const W = w * E;
  const H = h * E;
  // The almond's lids, traced on the face, then the socket cut and the eye set in it.
  const upper: V3[] = [];
  const lower: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = -1 + (2 * i) / 8;
    const bulge = Math.pow(1 - u * u, 0.75);
    upper.push(on(-0.002 + u * w * 1.08, 0.004 + h * 1.15 * bulge));
    lower.push(on(-0.002 + u * w * 1.08, 0.004 - h * 0.9 * bulge));
  }
  // The cosmetic line, straight back from the outer corner.
  const line: V3[] = [upper[8]];
  for (let i = 1; i <= 4; i++) line.push(on(-0.002 + w * 1.08 + 0.0065 * i, 0.004 + 0.0006 * i));
  const rot = facing(f.n);
  s.ell(c, [W * 1.05, H * 1.1, H * 1.2], { cut: true, k: H * 0.5, rot })
    .ell(add(c, f.n, -H * 1.0), [W, H, H * 1.15], { mat: SLOT.eye, k: H * 0.15, rot })
    .ell(add(c, f.n, -0.0008), [0.0072 * E, 0.0072 * E, 0.0036 * E], { mat: SLOT.pupil, k: 0.001, rot });
  cord(s, upper, upper.map((_, i) => 0.003 * E * (0.6 + 0.4 * Math.sin((i / 8) * Math.PI))), { mat: SLOT.gilt, k: 0.002 });
  cord(s, lower, lower.map((_, i) => 0.0026 * E * (0.5 + 0.4 * Math.sin((i / 8) * Math.PI))), { mat: SLOT.gilt, k: 0.002 });
  cord(s, line, line.map((_, i) => 0.003 * E * (1 - 0.3 * (i / 4))), { mat: SLOT.gilt, k: 0.002 });
  // The falcon's markings under the eye: the teardrop straight down, the spiral curling back.
  cord(s, [on(-0.006, -0.006), on(-0.007, -0.018), on(-0.0085, -0.03)].map((q) => add(q, f.n, 0.0008)), [0.0028 * E, 0.0024 * E, 0.0016 * E], { mat: SLOT.gilt, k: 0.0015 });
  // From under the eye's middle, down into a spiral that tightens as it turns.
  const curl: V3[] = [on(0.004, -0.006)];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = 0.75 * Math.PI - 1.5 * Math.PI * t;
    const rho = 0.011 * (1 - 0.6 * t);
    curl.push(on(0.014 + rho * Math.cos(a), -0.024 + rho * Math.sin(a)));
  }
  cord(s, curl.map((q) => add(q, f.n, 0.0008)), curl.map((_, i) => 0.0027 * E * (1 - 0.4 * (i / 15))), { mat: SLOT.gilt, k: 0.0015 });
}

/** Thoth's moon on its medallion: the full disk in its crescent, for the Scroll of Thoth. */
function moon(pieces: Pieces, body: Sculpt) {
  const { s, f, on } = medallion(pieces, body);
  s.ell(add(on(0, 0.006), f.n, 0.001), [0.017 * E, 0.017 * E, 0.0045 * E], { mat: SLOT.gilt, k: 0.0015, rot: facing(f.n) });
  const arc: V3[] = [];
  const N = 20;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - 0.32 + ((Math.PI + 0.64) * i) / N;
    arc.push(add(on(0.025 * Math.cos(a), 0.004 + 0.025 * Math.sin(a)), f.n, 0.0012));
  }
  cord(s, arc, arc.map((_, i) => (0.0016 + 0.0034 * Math.sin((i / N) * Math.PI)) * E), { mat: SLOT.gilt, k: 0.0015 });
}

/** One trophy: its place picks the plaque's strokes and the emblem; its metal is the material's (metals.ts). */
export function* trophyGeometry(place: 1 | 2 | 3, res = 1) {
  const pieces = new Pieces();
  plinth(pieces, place);
  const body = pieces.add(TURNED);
  body
    .lathe([0, 0, 0], solid(FOOT), { mat: SLOT.body })
    .lathe([0, 0, 0], solid(STEM), { mat: SLOT.body, k: 0.004 })
    .lathe([0, 0, 0], solid(BOWL), { mat: SLOT.body, k: 0.004, petals: [{ n: 16, y0: 0.338, y1: 0.52, depth: 0.007, width: 0.9, short: 0.72 }] })
    .lathe([0, 0, 0], solid(LID), { mat: SLOT.body, k: 0.002, petals: [{ n: 16, y0: 0.764, y1: 0.846, depth: 0.005, width: 0.85, short: 0.75 }] });
  trim(pieces);
  handle(pieces, body, 1);
  handle(pieces, body, -1);
  if (place === 1) wingedDisk(pieces, body);
  else if (place === 2) wedjat(pieces, body);
  else moon(pieces, body);
  return yield* pieces.mesh(res);
}

export type TrophyParts = (THREE.BufferGeometry | null)[];

/** Sculpt all three, a few milliseconds per frame (see staged.ts), first place first. */
export async function buildTrophies(res: number): Promise<Record<1 | 2 | 3, TrophyParts>> {
  const out = {} as Record<1 | 2 | 3, TrophyParts>;
  for (const place of [1, 2, 3] as const) out[place] = await staged(trophyGeometry(place, res));
  return out;
}

export function disposeTrophies(set: Record<1 | 2 | 3, TrophyParts>) {
  for (const parts of Object.values(set)) parts.forEach((g) => g?.dispose());
}
