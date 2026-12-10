import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Sculpt, sculptSteps, type V3 } from "./sculpt";
import { staged } from "./staged";

/**
 * The prize chamber's three artifacts, one on each pillar, sculpted after
 * the great funerary pieces, all in black and gold: first place the boy
 * king's gold mask (striped nemes, braided beard, broad collar, vulture and
 * cobra on the brow), second a jackal mask of Anubis (black, gilded ears and
 * eyes, a striped headcloth), third a crocodile mask of Sobek (black scaled
 * hide, gold teeth, gold eyes, the sun disk between plumes over ram's horns).
 *
 * Each is a signed distance sculpt (sculpt.ts) meshed with its own occlusion,
 * one geometry per material slot. The detail the mesh can't hold (stripes,
 * collar beads, braids, scales, fur, hammer marks) is drawn in the materials
 * (relics.ts), in the artifact's own space so it turns with it.
 *
 * Local frame: standing on y = 0, facing +z, modelled at most 1 m tall
 * (and set on the pillar ARTIFACT_SCALE times that).
 */

export type ArtifactKind = "pharaoh" | "jackal" | "crocodile";
export const ARTIFACT_KIND: Record<1 | 2 | 3, ArtifactKind> = { 1: "pharaoh", 2: "jackal", 3: "crocodile" };

/** The sculpts are modelled 1 m tall; on its pillar each stands this many times that, larger than life. */
export const ARTIFACT_SCALE = 1.4;
/** Every artifact's height on its pillar, base to crown, in metres. */
export const ARTIFACT_HEIGHT = ARTIFACT_SCALE;

/** Material slots: each artifact paints them its own way (see relics.ts). */
export const SLOT = {
  /** Worked gold: bands, rims, the crown. */
  gold: 0,
  /** Striped headcloth: nemes, wig, lappets. */
  stripes: 1,
  /** The braided beard. */
  braid: 2,
  /** The broad collar's rows of beads. */
  collar: 3,
  /** The face or hide. */
  skin: 4,
  /** The eye's white (quartz or calcite; gold for the crocodile). */
  eye: 5,
  /** Pupils and the jackal's nose: obsidian. */
  pupil: 6,
  /** Black glass inlay: brows, kohl lines, the cobra's hood. */
  inlay: 7,
  /** Teeth. */
  teeth: 8,
} as const;
export const SLOT_COUNT = 9;

/** How far out each vertex looks for surfaces closing in on it (its occlusion), in cells: small work sees small hollows. */
const AO_CELLS = 5;

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Euler angles (XYZ) turning a shape's local +z toward n. */
const facing = (n: V3): V3 => [-Math.asin(Math.max(-1, Math.min(1, n[1]))), Math.atan2(n[0], n[2]), 0];

/** Where a ray meets the sculpt so far; a missed ray is a mistake in the sculpt. */
function hit(s: Sculpt, from: V3, dir: V3): V3 {
  const p = s.hit(from, norm(dir));
  if (!p) throw new Error(`artifacts: nothing hit from ${from.map((v) => v.toFixed(3))}`);
  return p;
}
/** The surface point in front at (x, y). */
const front = (s: Sculpt, x: number, y: number) => hit(s, [x, y, 1], [0, 0, -1]);
/** A point pulled onto the surface along -n from just outside it. */
const snap = (s: Sculpt, q: V3, n: V3) => hit(s, add(q, n, 0.05), [-n[0], -n[1], -n[2]]);

/** A cord of round cones through points, radius r (or r[i] at each point). */
function cord(s: Sculpt, pts: V3[], r: number | number[], o: { mat: number; k?: number }) {
  const at = (i: number) => (typeof r === "number" ? r : r[i]);
  for (let i = 0; i + 1 < pts.length; i++) s.cone(pts[i], pts[i + 1], at(i), at(i + 1), { mat: o.mat, k: o.k ?? 0.004 });
}

type EyeOpts = {
  /** Half width and half height of the almond. */
  w: number;
  h: number;
  /** Slot of the lids and kohl line, and their thickness. */
  rim: number;
  rimR: number;
  eye: number;
  pupil: number;
  /** Pupil: round (radius) or a crocodile's slit. */
  iris: number;
  slit?: boolean;
  /** How far the kohl line runs out toward the temple (0: none). */
  kohl: number;
};

/**
 * An inlaid eye on the surface at p, looking along its normal: an almond socket, the eyeball in it,
 * the pupil, rimmed lids, and the cosmetic line drawn out from the outer corner. `out` is +1 or -1:
 * which way, in x, the outer corner lies.
 */
function inlaidEye(s: Sculpt, p: V3, out: number, e: EyeOpts) {
  const n = s.normal(p);
  const tx = norm(cross([0, 1, 0], n));
  const ty = norm(cross(n, tx));
  // tx points to the eye's outer side for out = sign(tx.x); flip so +u runs to the outer corner.
  const ox: V3 = Math.sign(tx[0] || 1) === out ? tx : [-tx[0], -tx[1], -tx[2]];
  const on = (u: number, v: number) => snap(s, add(add(p, ox, u), ty, v), n);
  // The lids, traced before the socket is cut, so they sit on the face around it.
  const upper: V3[] = [];
  const lower: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = -1 + (2 * i) / 8;
    const bulge = Math.pow(1 - u * u, 0.75);
    // The almond tilts up a little toward the outer corner, and its top peaks inward of centre.
    upper.push(on(u * e.w * 1.08, e.h * (1.15 * bulge * (1 - 0.15 * u)) + u * e.h * 0.12));
    lower.push(on(u * e.w * 1.08, -e.h * 0.9 * bulge + u * e.h * 0.12));
  }
  const kohl: V3[] = [];
  if (e.kohl > 0) {
    const end = upper[upper.length - 1];
    for (let i = 1; i <= 5; i++) kohl.push(on(e.w * 1.08 + (e.kohl * i) / 5, e.h * 0.12 + e.h * 0.25 * (i / 5)));
    kohl.unshift(end);
  }
  const rot = facing(n);
  s.ell(add(p, n, -0.004), [e.w * 1.05, e.h * 1.1, e.h * 1.3], { cut: true, k: e.h * 0.5, rot });
  s.ell(add(p, n, -e.h * 1.1), [e.w, e.h, e.h * 1.15], { mat: e.eye, k: e.h * 0.15, rot });
  if (e.slit) s.ell(add(p, n, -e.h * 0.1), [e.iris * 0.28, e.h * 0.85, e.iris * 0.4], { mat: e.pupil, k: 0.001, rot });
  else s.ell(add(p, n, -e.iris * 0.35), [e.iris, e.iris, e.iris * 0.5], { mat: e.pupil, k: 0.001, rot });
  cord(s, upper, upper.map((_, i) => e.rimR * (0.6 + 0.4 * Math.sin((i / 8) * Math.PI))), { mat: e.rim, k: 0.003 });
  cord(s, lower, lower.map((_, i) => e.rimR * (0.5 + 0.3 * Math.sin((i / 8) * Math.PI))), { mat: e.rim, k: 0.003 });
  if (kohl.length) cord(s, kohl, kohl.map((_, i) => e.rimR * (1 - 0.35 * (i / (kohl.length - 1)))), { mat: e.rim, k: 0.003 });
}

/** Shoulders and chest under a broad collar, flat underneath, with the neck rising from them. */
function bust(s: Sculpt, o: { z: number; neck: number; neckTop: V3; neckMat: number }) {
  // Sloping shoulders: a bell from the chest's full width up to the root of the neck; the chest swelling in front.
  s.cone([0, 0.02, o.z], [0, 0.27, o.z], 0.3, 0.12, { mat: SLOT.collar, squash: [1, 1, 0.62] })
    .ell([0, 0.12, o.z + 0.07], [0.19, 0.14, 0.11], { mat: SLOT.collar, k: 0.08 })
    .box([0, -0.3, o.z], [0.8, 0.3, 0.8], 0, { cut: true })
    .cone([0, 0.2, o.z + 0.02], o.neckTop, o.neck, o.neck * 0.86, { k: 0.05, mat: o.neckMat });
}

/**
 * Teardrop pendants round the collar's foot at height y, across the front (from -span to +span
 * radians off +z), set on `on` (the body) and sculpted in `into` (a finer piece).
 */
function pendants(on: Sculpt, into: Sculpt, centre: V3, y: number, span: number, count: number, r: number) {
  for (let i = 0; i < count; i++) {
    const a = -span + (2 * span * (i + 0.5)) / count;
    const dir: V3 = [Math.sin(a), 0, Math.cos(a)];
    const p = hit(on, add([centre[0], y, centre[2]], dir, 1), [-dir[0], 0, -dir[2]]);
    const n = on.normal(p);
    into.ell(add(p, n, r * 0.15), [r * 0.62, r, r * 0.45], { mat: SLOT.gold, k: 0.002, rot: facing(n) });
    into.ell(add(add(p, n, r * 0.45), [0, -1, 0], r * 0.15), [r * 0.32, r * 0.55, r * 0.2], { mat: i % 2 ? SLOT.inlay : SLOT.pupil, k: 0.001, rot: facing(n) });
  }
}

/** A falcon's head in gold, looking along dir: the terminal at each end of the broad collar. */
function falconHead(s: Sculpt, at: V3, dir: V3, r: number) {
  const across = norm(cross([0, 1, 0], dir));
  s.ell(at, [r, r * 1.05, r * 1.1], { mat: SLOT.gold, k: r * 0.4, rot: facing(dir) })
    .cone(add(at, dir, r * 0.7), add(add(at, dir, r * 1.4), [0, -1, 0], r * 0.5), r * 0.42, r * 0.1, { mat: SLOT.gold, k: r * 0.2 });
  for (const side of [-1, 1]) {
    const eye = add(add(add(at, dir, r * 0.6), across, side * r * 0.62), [0, 1, 0], r * 0.18);
    s.ell(eye, [r * 0.2, r * 0.2, r * 0.2], { mat: SLOT.pupil, k: 0.001 });
    // The falcon's tear mark under each eye.
    s.cone(add(eye, [0, -1, 0], r * 0.15), add(add(eye, [0, -1, 0], r * 0.7), dir, -r * 0.1), r * 0.08, r * 0.06, { mat: SLOT.inlay, k: 0.001 });
  }
}

/** The surface detail goes in pieces meshed at a fine cell, the broad forms at a coarse one. */
const FINE = 0.003;
const BODY = 0.0068;

/**
 * An artifact's pieces, each sculpted and meshed at its own cell: a coarse body, and fine pieces for
 * the face and the small gold work. Each piece is a closed surface; where two meet they simply
 * overlap, as the parts of the real pieces were made separately and fitted. Small pieces keep the
 * sculpting grids (a box round each piece) small.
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

/** The broad collar's trim: a falcon head on each shoulder, pendants round its foot. */
function collarTrim(pieces: Pieces, body: Sculpt, z: number, count: number) {
  const falcons = pieces.add(FINE);
  for (const sx of [-1, 1]) {
    const p = hit(body, [sx * 0.8, 0.21, z + 0.02], [-sx, 0, 0]);
    falconHead(falcons, add(p, [-sx * 0.006, 0.006, 0]), norm([sx * 0.3, 0, 1]), 0.024);
  }
  pendants(body, pieces.add(FINE), [0, 0, z], 0.026, 1.2, count, 0.013);
}

/**
 * A lappet: a flat band of striped cloth falling from under the headdress in front of a shoulder,
 * ending in a gold band (sculpted finer, in `trim`). `top` and `foot` are the centres of its ends.
 */
function lappet(body: Sculpt, trim: Sculpt, top: V3, foot: V3, w: number, t: number) {
  const mid: V3 = [(top[0] + foot[0]) / 2, (top[1] + foot[1]) / 2, (top[2] + foot[2]) / 2];
  const len = Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]);
  // Tipped forward (about x) and splayed (about z) to run from top to foot.
  const rot: V3 = [Math.atan2(foot[2] - top[2], top[1] - foot[1]), 0, -Math.atan2(foot[0] - top[0], top[1] - foot[1])];
  body.box(mid, [w, len / 2, t], t * 0.92, { mat: SLOT.stripes, k: 0.05, rot });
  const up = norm([top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]]);
  trim.box(add(foot, up, 0.014), [w + 0.0015, 0.011, t + 0.0015], t * 0.6, { mat: SLOT.gold, k: 0.002, rot });
}

/** The boy king's gold mask: first place. */
export function* pharaohMask(res = 1) {
  const pieces = new Pieces();
  const body = pieces.add(BODY);
  const trim = pieces.add(FINE);
  // The nemes: a dome over the head and its back, a wing flaring behind each ear, trimmed level where it meets the shoulders.
  body.ell([0, 0.75, -0.05], [0.185, 0.25, 0.205], { mat: SLOT.stripes })
    .ell([0, 0.55, -0.11], [0.19, 0.3, 0.18], { mat: SLOT.stripes, k: 0.06 });
  for (const sx of [-1, 1]) body.ell([sx * 0.195, 0.47, -0.085], [0.135, 0.23, 0.08], { mat: SLOT.stripes, k: 0.07, rot: [0, sx * 0.38, sx * 0.3] });
  body.box([0, 0.25 - 0.3, 0], [0.7, 0.3, 0.7], 0, { cut: true, k: 0.03 });
  // Shoulders under the broad collar; the neck, burnished like the face.
  bust(body, { z: -0.06, neck: 0.1, neckTop: [0, 0.47, 0], neckMat: SLOT.skin });
  // A lappet falling from under each wing in front of the shoulder.
  for (const sx of [-1, 1]) lappet(body, trim, [sx * 0.2, 0.5, -0.05], [sx * 0.203, 0.1, 0.05], 0.057, 0.018);
  // The queue at the back, bound in gold.
  body.cone([0, 0.62, -0.22], [0, 0.33, -0.255], 0.07, 0.042, { mat: SLOT.stripes, k: 0.05 });
  const queue = pieces.add(FINE);
  for (let i = 0; i < 4; i++) {
    const t = 0.2 + i * 0.22;
    queue.torus([0, 0.62 - 0.29 * t, -0.22 - 0.035 * t], 0.07 - 0.028 * t + 0.002, 0.006, { mat: SLOT.gold, k: 0.002, rot: [-0.12, 0, 0] });
  }
  // The beard: braided, curving forward, bound to the chin and ending in a gold roll.
  body.cone([0, 0.39, 0.112], [0, 0.185, 0.19], 0.03, 0.037, { mat: SLOT.braid, k: 0.02, squash: [1, 1, 0.72] });
  pieces
    .add(FINE)
    .ell([0, 0.18, 0.195], [0.04, 0.016, 0.03], { mat: SLOT.gold })
    .torus([0, 0.378, 0.116], 0.031, 0.0065, { mat: SLOT.gold, rot: [0.35, 0, 0] });

  // The face, finer: a slender oval set in the nemes, high cheekbones, the jaw tapering to a small chin.
  const face = pieces.add(FINE);
  face.ell([0, 0.565, 0.03], [0.118, 0.19, 0.13], { mat: SLOT.skin })
    .ell([0, 0.67, 0.04], [0.112, 0.085, 0.115], { mat: SLOT.skin, k: 0.04 })
    .ell([0.068, 0.578, 0.083], [0.044, 0.038, 0.055], { mat: SLOT.skin, k: 0.035 })
    .ell([-0.068, 0.578, 0.083], [0.044, 0.038, 0.055], { mat: SLOT.skin, k: 0.035 })
    .ell([0, 0.445, 0.07], [0.066, 0.07, 0.07], { mat: SLOT.skin, k: 0.04 });
  // Nose: the bridge, the tip and the wings; the nostrils tucked under.
  const bridge = front(face, 0, 0.625);
  const tip = add(front(face, 0, 0.537), [0, 0, 0.025]);
  face.cone(add(bridge, [0, 0, -0.012]), tip, 0.012, 0.018, { mat: SLOT.skin, k: 0.02 });
  for (const sx of [-1, 1]) {
    face.ell(add(tip, [sx * 0.017, -0.006, -0.015]), [0.013, 0.011, 0.013], { mat: SLOT.skin, k: 0.012 });
    face.ell(add(tip, [sx * 0.01, -0.017, -0.014]), [0.0045, 0.0025, 0.005], { cut: true, k: 0.003 });
  }
  // Full lips, parted by the mouth line, the corners pressed in.
  const mouth = front(face, 0, 0.478);
  face.ell(add(mouth, [0, 0.009, -0.003]), [0.038, 0.012, 0.013], { mat: SLOT.skin, k: 0.01 })
    .ell(add(mouth, [0, -0.011, -0.004]), [0.033, 0.013, 0.013], { mat: SLOT.skin, k: 0.01 })
    .box(add(mouth, [0, -0.001, 0.016]), [0.036, 0.0012, 0.024], 0.001, { cut: true, k: 0.003 });
  for (const sx of [-1, 1]) face.ell(add(mouth, [sx * 0.038, 0, -0.008]), [0.005, 0.004, 0.007], { cut: true, k: 0.004 });
  // The chin, and the hollow above it.
  face.ell(add(front(face, 0, 0.405), [0, 0, -0.011]), [0.026, 0.02, 0.018], { mat: SLOT.skin, k: 0.014 })
    .ell(add(front(face, 0, 0.443), [0, 0, 0.003]), [0.024, 0.007, 0.009], { cut: true, k: 0.01 });
  // Cut away behind and above, inside the nemes, where no one sees it.
  face.box([0, 0.55, -0.28], [0.3, 0.4, 0.3], 0, { cut: true }).box([0, 1.06, 0], [0.3, 0.3, 0.4], 0, { cut: true });
  // Ears outside the nemes: helix, the hollow, the lobe pierced for earrings.
  for (const sx of [-1, 1]) {
    // Turned to face out and forward, as on the mask: the shell's thin axis runs back and in.
    const c: V3 = [sx * 0.124, 0.565, 0.035];
    const rot: V3 = [0, sx * 1.0, 0];
    const fwd: V3 = [sx * 0.84, 0, 0.54];
    face.ell(c, [0.017, 0.056, 0.034], { mat: SLOT.skin, k: 0.014, rot })
      .ell(add(c, fwd, 0.011), [0.008, 0.037, 0.021], { cut: true, k: 0.005, rot })
      .ell(add(c, fwd, 0.006), [0.006, 0.015, 0.01], { mat: SLOT.skin, k: 0.004, rot })
      .cone(add(add(c, [0, -0.043, 0]), fwd, -0.04), add(add(c, [0, -0.043, 0]), fwd, 0.04), 0.0045, 0.0045, { cut: true, k: 0.0015 });
  }
  // Inlaid eyes: quartz and obsidian in black glass lids, the kohl lines drawn to the temples; black glass brows.
  for (const sx of [-1, 1]) {
    const p = front(face, sx * 0.048, 0.602);
    const n = face.normal(p);
    const brow: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      brow.push(snap(face, [sx * (0.016 + u * 0.092), 0.637 + 0.019 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.75) - 0.016 * u * u, p[2]], n));
    }
    cord(face, brow, brow.map((_, i) => 0.0055 * (1 - 0.4 * (i / 8))), { mat: SLOT.inlay, k: 0.002 });
    inlaidEye(face, p, sx, { w: 0.033, h: 0.0135, rim: SLOT.inlay, rimR: 0.0036, eye: SLOT.eye, pupil: SLOT.pupil, iris: 0.012, kohl: 0.036 });
  }
  // The headband across the brow, the vulture and the cobra on it, the cobra's body looped back over the crown.
  const crown = pieces.add(FINE);
  crown.ell([0, 0.737, -0.02], [0.167, 0.021, 0.182], { mat: SLOT.gold }).ell([0, 0.737, -0.02], [0.15, 0.06, 0.165], { cut: true });
  const band = hit(crown, [0, 0.737, 1], [0, 0, -1]);
  const vx = -0.022;
  crown
    .cone(add(band, [vx, 0, -0.006]), add(band, [vx, 0.034, 0.022]), 0.011, 0.009, { mat: SLOT.gold, k: 0.006 })
    .ell(add(band, [vx, 0.04, 0.028]), [0.012, 0.012, 0.016], { mat: SLOT.gold, k: 0.004 })
    .cone(add(band, [vx, 0.04, 0.038]), add(band, [vx, 0.029, 0.054]), 0.0062, 0.002, { mat: SLOT.gold, k: 0.002 });
  for (const side of [-1, 1]) crown.ell(add(band, [vx + side * 0.0105, 0.043, 0.032]), [0.0026, 0.0026, 0.0022], { mat: SLOT.pupil, k: 0.0005 });
  const cx = 0.022;
  crown
    .ell(add(band, [cx, 0.028, 0.01]), [0.019, 0.03, 0.0075], { mat: SLOT.gold, k: 0.006 })
    .ell(add(band, [cx, 0.03, 0.017]), [0.0125, 0.022, 0.003], { mat: SLOT.inlay, k: 0.001 })
    .ell(add(band, [cx, 0.064, 0.014]), [0.0085, 0.008, 0.012], { mat: SLOT.gold, k: 0.004 });
  const loops: V3[] = [add(band, [cx, 0.015, -0.008])];
  for (let i = 1; i <= 7; i++) {
    const z = band[2] - 0.03 - i * 0.032;
    loops.push(add(hit(body, [cx + 0.024 * Math.sin(i * 1.3), 1.5, z], [0, -1, 0]), [0, 0.002, 0]));
  }
  cord(pieces.add(FINE), loops, loops.map((_, i) => 0.0085 - i * 0.0006), { mat: SLOT.gold, k: 0.004 });
  collarTrim(pieces, body, -0.06, 34);

  return yield* pieces.mesh(res);
}

/** A jackal mask of Anubis: second place. */
export function* jackalMask(res = 1) {
  const pieces = new Pieces();
  const body = pieces.add(BODY);
  const trim = pieces.add(FINE);
  bust(body, { z: -0.05, neck: 0.1, neckTop: [0, 0.53, -0.02], neckMat: SLOT.skin });
  // The striped headcloth over the nape, its lappets in front of the shoulders.
  body.ell([0, 0.6, -0.1], [0.13, 0.13, 0.11], { mat: SLOT.stripes, k: 0.03 })
    .ell([0, 0.48, -0.115], [0.14, 0.16, 0.095], { mat: SLOT.stripes, k: 0.05 });
  for (const sx of [-1, 1]) lappet(body, trim, [sx * 0.125, 0.6, -0.06], [sx * 0.152, 0.17, 0.035], 0.05, 0.018);

  // The head, finer: skull, cheeks and throat; the long muzzle and the jaw under it.
  const head = pieces.add(FINE * 1.15);
  head.ell([0, 0.64, -0.035], [0.118, 0.118, 0.135], { mat: SLOT.skin })
    .ell([0.064, 0.602, 0.04], [0.058, 0.062, 0.075], { mat: SLOT.skin, k: 0.045 })
    .ell([-0.064, 0.602, 0.04], [0.058, 0.062, 0.075], { mat: SLOT.skin, k: 0.045 })
    .ell([0, 0.535, -0.015], [0.075, 0.065, 0.085], { mat: SLOT.skin, k: 0.05 })
    .cone([0, 0.628, 0.05], [0, 0.585, 0.34], 0.078, 0.026, { mat: SLOT.skin, k: 0.07, squash: [0.84, 0.8, 1] })
    .cone([0, 0.565, 0.02], [0, 0.552, 0.3], 0.06, 0.02, { mat: SLOT.skin, k: 0.03, squash: [0.8, 0.7, 1] });
  // Brow ridges over the eyes, the stop between them.
  for (const sx of [-1, 1]) head.ell([sx * 0.052, 0.672, 0.055], [0.043, 0.02, 0.05], { mat: SLOT.skin, k: 0.03 });
  head.ell([0, 0.658, 0.085], [0.012, 0.03, 0.02], { cut: true, k: 0.02 });
  // The mouth: a line from under the eye to the nose, dipping at the tip.
  head.box([0, 0.567, 0.2], [0.075, 0.0022, 0.14], 0.0018, { cut: true, k: 0.003, rot: [0.075, 0, 0] });
  for (const sx of [-1, 1]) head.ell([sx * 0.046, 0.574, 0.075], [0.01, 0.006, 0.014], { cut: true, k: 0.004 });
  // Obsidian nose, its nostrils.
  head.ell([0, 0.592, 0.348], [0.02, 0.016, 0.016], { mat: SLOT.pupil, k: 0.008 });
  for (const sx of [-1, 1]) head.ell([sx * 0.008, 0.586, 0.362], [0.005, 0.0035, 0.005], { cut: true, k: 0.002 });
  // Tall ears, hollowed and gilt inside, a ridge down the middle of each hollow.
  for (const sx of [-1, 1]) {
    head
      .cone([sx * 0.07, 0.72, -0.055], [sx * 0.1, 0.99, -0.075], 0.066, 0.006, { mat: SLOT.skin, k: 0.04, squash: [1, 1, 0.42] })
      .cone([sx * 0.072, 0.75, -0.022], [sx * 0.097, 0.96, -0.052], 0.047, 0.004, { cut: true, mat: SLOT.gold, k: 0.008, squash: [1, 1, 0.28] })
      .cone([sx * 0.072, 0.75, -0.04], [sx * 0.094, 0.93, -0.058], 0.01, 0.003, { mat: SLOT.gold, k: 0.008 });
  }
  // Inlaid eyes: calcite and obsidian, gold lids and a gold line out toward the ears.
  for (const sx of [-1, 1]) {
    const p = hit(head, [sx * 0.5, 0.648, 0.33], [-sx * 0.44, 0, -0.27]);
    inlaidEye(head, p, sx, { w: 0.025, h: 0.0115, rim: SLOT.gold, rimR: 0.0034, eye: SLOT.eye, pupil: SLOT.pupil, iris: 0.0088, kohl: 0.035 });
  }
  // A gold collar close round the throat.
  pieces.add(FINE).torus([0, 0.47, -0.025], 0.098, 0.012, { mat: SLOT.gold, rot: [0.32, 0, 0] });
  collarTrim(pieces, body, -0.05, 30);

  return yield* pieces.mesh(res);
}

/** A ram's horn spiralling out level from the temple: a tapering tube along a tightening helix. */
function ramHorn(s: Sculpt, sx: number, root: V3, reach: number) {
  const pts: V3[] = [];
  const r: number[] = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * Math.PI * 6;
    const R = 0.009 * (1 - 0.5 * t);
    // Level, then lifting a little at the tip.
    pts.push([root[0] + sx * t * reach, root[1] + R * Math.sin(a) + 0.02 * t * t * t, root[2] + R * Math.cos(a)]);
    r.push(0.019 * (1 - 0.78 * t) + 0.0025);
  }
  cord(s, pts, r, { mat: SLOT.gold, k: 0.006 });
}

/** A crocodile mask of Sobek: third place. */
export function* crocodileMask(res = 1) {
  const pieces = new Pieces();
  const body = pieces.add(BODY);
  const trim = pieces.add(FINE);
  bust(body, { z: -0.06, neck: 0.11, neckTop: [0, 0.45, -0.05], neckMat: SLOT.skin });
  // The tripartite wig in black and gold strands: over the back of the head and down behind the neck, a lappet before each shoulder.
  body.ell([0, 0.6, -0.12], [0.158, 0.155, 0.14], { mat: SLOT.stripes, k: 0.03 })
    .ell([0, 0.44, -0.135], [0.16, 0.2, 0.11], { mat: SLOT.stripes, k: 0.06 });
  for (const sx of [-1, 1]) lappet(body, trim, [sx * 0.13, 0.6, -0.08], [sx * 0.16, 0.16, 0.01], 0.054, 0.018);

  // The head, finer: a broad flat skull, the snout tapering to a bulb at the nostrils, the jaw under it.
  const head = pieces.add(FINE * 1.15);
  head.box([0, 0.6, -0.04], [0.122, 0.066, 0.12], 0.055, { mat: SLOT.skin })
    .cone([0, 0.598, 0.04], [0, 0.581, 0.335], 0.106, 0.054, { mat: SLOT.skin, k: 0.05, squash: [1, 0.42, 1] })
    .ell([0, 0.582, 0.345], [0.062, 0.028, 0.042], { mat: SLOT.skin, k: 0.03 })
    .cone([0, 0.54, -0.03], [0, 0.537, 0.33], 0.11, 0.05, { mat: SLOT.skin, k: 0.025, squash: [1, 0.32, 1] });
  // The jaw line, a long curving grin, and the corner of the mouth tucked under the eye.
  head.box([0, 0.557, 0.16], [0.2, 0.0024, 0.22], 0.0018, { cut: true, k: 0.003, rot: [-0.03, 0, 0] });
  for (const sx of [-1, 1]) head.ell([sx * 0.1, 0.56, -0.02], [0.02, 0.008, 0.03], { cut: true, k: 0.006 });
  // The nostrils on their bulb.
  for (const sx of [-1, 1]) {
    head
      .ell([sx * 0.017, 0.602, 0.36], [0.015, 0.011, 0.015], { mat: SLOT.skin, k: 0.01 })
      .ell([sx * 0.018, 0.611, 0.366], [0.0055, 0.0035, 0.007], { cut: true, k: 0.002 });
  }
  // Rows of bony scutes along the top of the skull and down the snout, set before the eyes are cut.
  for (let r = 0; r < 3; r++)
    for (const sx of [-1, 1]) {
      const x = sx * (0.02 + r * 0.028);
      for (let i = 0; i < 4 - r; i++) {
        const p = hit(head, [x, 1.5, -0.13 + i * 0.034 + r * 0.012], [0, -1, 0]);
        head.ell(add(p, [0, -0.003, 0]), [0.011, 0.0075, 0.014], { mat: SLOT.skin, k: 0.005 });
      }
    }
  for (let i = 0; i < 6; i++)
    for (const sx of [-1, 1]) {
      const p = hit(head, [sx * (0.026 - i * 0.002), 1.5, 0.1 + i * 0.037], [0, -1, 0]);
      head.ell(add(p, [0, -0.002, 0]), [0.008, 0.0045, 0.01], { mat: SLOT.skin, k: 0.004 });
    }
  // Teeth along both jaws, interlocking: the uppers hang over the lower lip, the lowers rise outside the upper.
  const half = (z: number) => {
    const t = Math.max(0, Math.min(1, (z - 0.04) / 0.295));
    return 0.106 + (0.054 - 0.106) * t;
  };
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const z = 0.03 + i * 0.03;
      const big = i === 3 || i === 8 ? 1.45 : 1;
      const x = sx * (half(z) - 0.004);
      head.cone([x, 0.565, z], [x * 1.02, 0.54 - 0.006 * big, z + 0.002], 0.0062 * big, 0.0014, { mat: SLOT.teeth, k: 0.002 });
      const zl = z + 0.015;
      const xl = sx * (half(zl) - 0.002);
      if (zl < 0.33) head.cone([xl, 0.549, zl], [xl * 1.03, 0.572, zl], 0.0052, 0.0012, { mat: SLOT.teeth, k: 0.002 });
    }
  }
  // Raised orbits at the back of the skull, gold eyes with slit pupils under heavy bony lids.
  for (const sx of [-1, 1]) {
    head
      .ell([sx * 0.058, 0.655, 0.02], [0.042, 0.032, 0.048], { mat: SLOT.skin, k: 0.03 })
      .ell([sx * 0.058, 0.684, 0.014], [0.04, 0.012, 0.042], { mat: SLOT.skin, k: 0.012 });
    const p = hit(head, [sx * 0.5, 0.664, 0.33], [-sx * 0.42, 0, -0.29]);
    inlaidEye(head, p, sx, { w: 0.021, h: 0.0125, rim: SLOT.gold, rimR: 0.003, eye: SLOT.eye, pupil: SLOT.pupil, iris: 0.012, slit: true, kohl: 0 });
  }
  // Sculpted at a crocodile's height; set lower, on a short neck in the wig.
  head.translate([0, -0.06, 0]);

  // The crown: ram's horns spread level over the wig, the sun disk on them between two tall plumes, a cobra before it.
  const crown = pieces.add(FINE * 1.3);
  for (const sx of [-1, 1]) {
    ramHorn(crown, sx, [sx * 0.04, 0.745, -0.115], 0.21);
    // A tall gold plume, its quill down the middle.
    crown
      .ell([sx * 0.033, 0.865, -0.15], [0.03, 0.115, 0.008], { mat: SLOT.gold, k: 0.004, rot: [0, 0, sx * -0.12] })
      .cone([sx * 0.026, 0.76, -0.142], [sx * 0.05, 0.965, -0.142], 0.005, 0.002, { mat: SLOT.gold, k: 0.003 });
  }
  crown
    .cone([0, 0.735, -0.12], [0, 0.775, -0.11], 0.05, 0.042, { mat: SLOT.gold, k: 0.02 })
    .ell([0, 0.83, -0.105], [0.084, 0.084, 0.02], { mat: SLOT.gold, k: 0.012 })
    .torus([0, 0.83, -0.088], 0.081, 0.005, { mat: SLOT.gold, k: 0.003, rot: [Math.PI / 2, 0, 0] })
    .ell([0, 0.771, -0.08], [0.016, 0.026, 0.007], { mat: SLOT.gold, k: 0.004 })
    .ell([0, 0.773, -0.074], [0.01, 0.018, 0.003], { mat: SLOT.inlay, k: 0.001 })
    .ell([0, 0.801, -0.079], [0.0075, 0.007, 0.01], { mat: SLOT.gold, k: 0.003 });
  collarTrim(pieces, body, -0.06, 30);

  return yield* pieces.mesh(res);
}

export type ArtifactParts = (THREE.BufferGeometry | null)[];

export const artifactGeometry = (kind: ArtifactKind, res = 1) =>
  kind === "pharaoh" ? pharaohMask(res) : kind === "jackal" ? jackalMask(res) : crocodileMask(res);

/** Sculpt all three, a few milliseconds per frame (see staged.ts), first place first. */
export async function buildArtifacts(res: number): Promise<Record<1 | 2 | 3, ArtifactParts>> {
  const out = {} as Record<1 | 2 | 3, ArtifactParts>;
  for (const place of [1, 2, 3] as const) out[place] = await staged(artifactGeometry(ARTIFACT_KIND[place], res));
  return out;
}

export function disposeArtifacts(set: Record<1 | 2 | 3, ArtifactParts>) {
  for (const parts of Object.values(set)) parts.forEach((g) => g?.dispose());
}
