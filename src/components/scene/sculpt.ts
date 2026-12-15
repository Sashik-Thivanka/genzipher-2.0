import * as THREE from "three";

/**
 * Sculpted solids for the statues. A form is a signed distance field built
 * from a few primitives (ellipsoids, round cones, rounded boxes, tori, turned
 * profiles), each
 * blended into what came before with a smooth union or carved out of it with
 * a smooth cut, so joins flow like dressed stone instead of showing where one
 * primitive meets the next. `sculptMesh` meshes the field with surface nets,
 * pulls each vertex onto the true surface and takes its normal from the
 * field. Every primitive names a material; the mesher returns one geometry
 * per material, with world UVs picked per face so a texture never smears
 * across a turn.
 */

export type V3 = readonly [number, number, number];

export type PrimOpts = {
  /** Blend radius with everything before it, in metres (0: a hard join). */
  k?: number;
  /** Material index. On a cut, the carved face takes this material if given. */
  mat?: number;
  /** Euler rotation (radians, XYZ) about the primitive's centre. */
  rot?: V3;
  /** Carve the shape out of what came before instead of adding it. */
  cut?: boolean;
  /** Scale along the primitive's own axes (squashes a round cone into a flat blade, say). */
  squash?: V3;
};

const ELL = 0;
const CONE = 1;
const BOX = 2;
const TORUS = 3;
const LATHE = 4;

/**
 * A band of petals worked in relief round a turned solid, from height y0 up to y1: n petals, each
 * swelling `depth` proud of the profile, `width` (0–1) of its share of the round at its widest,
 * narrowing to a point at the top; every other petal reaches `short` of the way up (1: all alike).
 * A groove outlines each petal and a rib runs up its middle.
 */
export type Petals = { n: number; y0: number; y1: number; depth: number; width: number; short?: number; phase?: number };

type Prim = {
  shape: number;
  cut: boolean;
  k: number;
  mat: number;
  /** A cut that paints its carved face. */
  paints: boolean;
  cx: number;
  cy: number;
  cz: number;
  /** World → local rotation, row-major, or null. */
  R: number[] | null;
  sx: number;
  sy: number;
  sz: number;
  sMin: number;
  // Shape parameters in local space.
  a: number;
  b: number;
  c: number;
  r1: number;
  r2: number;
  l2: number;
  rr: number;
  a2: number;
  il2: number;
  lo: [number, number, number];
  hi: [number, number, number];
  /** A turned solid's profile, (radius, height) pairs, and the height span of each edge. */
  poly: Float64Array | null;
  span: Float64Array | null;
  petals: readonly Required<Petals>[] | null;
};

function rotation(rot?: V3) {
  if (!rot) return null;
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).elements;
  // Transpose of the world-from-local rotation (column-major elements).
  return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
}

export class Sculpt {
  readonly prims: Prim[] = [];

  private push(shape: number, c: V3, o: PrimOpts, params: Partial<Prim>, localLo: V3, localHi: V3) {
    const s = o.squash ?? [1, 1, 1];
    const R = rotation(o.rot);
    const p: Prim = {
      shape,
      cut: o.cut ?? false,
      k: o.k ?? 0,
      mat: o.mat ?? 0,
      paints: (o.cut ?? false) && o.mat !== undefined,
      cx: c[0],
      cy: c[1],
      cz: c[2],
      R,
      sx: s[0],
      sy: s[1],
      sz: s[2],
      sMin: Math.min(s[0], s[1], s[2]),
      a: 0,
      b: 0,
      c: 0,
      r1: 0,
      r2: 0,
      l2: 0,
      rr: 0,
      a2: 0,
      il2: 0,
      lo: [Infinity, Infinity, Infinity],
      hi: [-Infinity, -Infinity, -Infinity],
      poly: null,
      span: null,
      petals: null,
      ...params,
    };
    // World bounds: the eight corners of the local box, scaled, rotated back and moved.
    for (let n = 0; n < 8; n++) {
      const vx = (n & 1 ? localHi[0] : localLo[0]) * p.sx;
      const vy = (n & 2 ? localHi[1] : localLo[1]) * p.sy;
      const vz = (n & 4 ? localHi[2] : localLo[2]) * p.sz;
      const w = R
        ? [R[0] * vx + R[3] * vy + R[6] * vz, R[1] * vx + R[4] * vy + R[7] * vz, R[2] * vx + R[5] * vy + R[8] * vz]
        : [vx, vy, vz];
      for (let i = 0; i < 3; i++) {
        p.lo[i] = Math.min(p.lo[i], w[i] + c[i]);
        p.hi[i] = Math.max(p.hi[i], w[i] + c[i]);
      }
    }
    this.prims.push(p);
    return this;
  }

  /** An ellipsoid centred at c with semi-axes r. */
  ell(c: V3, r: V3, o: PrimOpts = {}) {
    return this.push(ELL, c, o, { a: r[0], b: r[1], c: r[2] }, [-r[0], -r[1], -r[2]], r);
  }

  /** A round cone (a capsule that tapers) from a, radius ra, to b, radius rb. */
  cone(a: V3, b: V3, ra: number, rb: number, o: PrimOpts = {}) {
    if (o.rot) throw new Error("cone: give the end points; squash runs along the world axes");
    const s = o.squash ?? [1, 1, 1];
    const bx = (b[0] - a[0]) / s[0];
    const by = (b[1] - a[1]) / s[1];
    const bz = (b[2] - a[2]) / s[2];
    const l2 = bx * bx + by * by + bz * bz;
    const rr = ra - rb;
    if (l2 <= rr * rr) throw new Error("cone: one end swallows the other");
    const m = Math.max(ra, rb);
    return this.push(
      CONE,
      a,
      o,
      { a: bx, b: by, c: bz, r1: ra, r2: rb, l2, rr, a2: l2 - rr * rr, il2: 1 / l2 },
      [Math.min(0, bx) - m, Math.min(0, by) - m, Math.min(0, bz) - m],
      [Math.max(0, bx) + m, Math.max(0, by) + m, Math.max(0, bz) + m],
    );
  }

  /** A box centred at c with half extents `half`, its edges rounded by `round`. */
  box(c: V3, half: V3, round: number, o: PrimOpts = {}) {
    return this.push(BOX, c, o, { a: half[0], b: half[1], c: half[2], r1: round }, [-half[0], -half[1], -half[2]], half);
  }

  /** A torus centred at c, lying in its local xz plane: ring radius R, tube radius r. */
  torus(c: V3, R: number, r: number, o: PrimOpts = {}) {
    return this.push(TORUS, c, o, { a: R, b: r }, [-R - r, -r, -R - r], [R + r, r, R + r]);
  }

  /**
   * A solid turned about the vertical axis through c: the closed profile `pts`, (radius, height)
   * pairs with radius ≥ 0 (run it along the axis to close a solid), revolved. Optionally with bands
   * of petals in relief.
   */
  lathe(c: V3, pts: readonly (readonly [number, number])[], o: Omit<PrimOpts, "rot" | "squash"> & { petals?: readonly Petals[] } = {}) {
    if (pts.length < 3) throw new Error("lathe: a profile needs three points");
    const poly = new Float64Array(pts.length * 2);
    const span = new Float64Array(pts.length * 2);
    let rMax = 0;
    let yLo = Infinity;
    let yHi = -Infinity;
    pts.forEach(([r, y], i) => {
      if (r < 0) throw new Error("lathe: a radius below zero");
      poly[i * 2] = r;
      poly[i * 2 + 1] = y;
      rMax = Math.max(rMax, r);
      yLo = Math.min(yLo, y);
      yHi = Math.max(yHi, y);
    });
    // Each edge (from point i-1 to point i) and the heights it spans, so a far edge is skipped cheaply.
    for (let i = 0; i < pts.length; i++) {
      const j = (i + pts.length - 1) % pts.length;
      span[i * 2] = Math.min(poly[i * 2 + 1], poly[j * 2 + 1]);
      span[i * 2 + 1] = Math.max(poly[i * 2 + 1], poly[j * 2 + 1]);
    }
    const petals = o.petals?.map((b) => ({ short: 1, phase: 0, ...b })) ?? null;
    const out = rMax + Math.max(0, ...(petals ?? []).map((b) => b.depth));
    return this.push(LATHE, c, o, { poly, span, petals }, [-out, yLo, -out], [out, yHi, out]);
  }

  /** Move everything sculpted so far by d. */
  translate(d: V3) {
    for (const p of this.prims) {
      p.cx += d[0];
      p.cy += d[1];
      p.cz += d[2];
      for (let i = 0; i < 3; i++) {
        p.lo[i] += d[i];
        p.hi[i] += d[i];
      }
    }
    return this;
  }

  private nearBuf = new Int32Array(64);

  /**
   * The field at (x, y, z) from only the primitives that could bring it within `reach` (their bounds,
   * grown by their blend and the reach, hold the point); `reach` or more when none can. Cheap enough to
   * probe another sculpt from every vertex of this one (see SculptOpts.occluders).
   */
  near(x: number, y: number, z: number, reach: number) {
    if (this.nearBuf.length < this.prims.length) this.nearBuf = new Int32Array(this.prims.length);
    let n = 0;
    let solid = false;
    for (let i = 0; i < this.prims.length; i++) {
      const p = this.prims[i];
      const m = p.k + reach;
      if (x < p.lo[0] - m || x > p.hi[0] + m || y < p.lo[1] - m || y > p.hi[1] + m || z < p.lo[2] - m || z > p.hi[2] + m) continue;
      this.nearBuf[n++] = i;
      if (!p.cut) solid = true;
    }
    return solid ? field(this.prims, this.nearBuf.subarray(0, n), x, y, z) : reach;
  }

  /** The field of everything sculpted so far, at p (negative inside). */
  distance(p: V3) {
    return field(this.prims, Int32Array.from(this.prims.keys()), p[0], p[1], p[2]);
  }

  /**
   * Where a ray from `from` along the unit vector `dir` first meets what is sculpted so far, or null
   * within `max` metres: for setting a feature on a surface whose blends are hard to work out by hand.
   */
  hit(from: V3, dir: V3, max = 2): [number, number, number] | null {
    const list = Int32Array.from(this.prims.keys());
    let t = 0;
    for (let n = 0; n < 400 && t < max; n++) {
      const x = from[0] + dir[0] * t;
      const y = from[1] + dir[1] * t;
      const z = from[2] + dir[2] * t;
      const d = field(this.prims, list, x, y, z);
      if (d < 2e-4) return [x, y, z];
      // Blends and squashed shapes make the field a little more than the true distance: step short.
      t += Math.max(d * 0.6, 1e-4);
    }
    return null;
  }

  /** The surface normal of what is sculpted so far, at p. */
  normal(p: V3): [number, number, number] {
    const list = Int32Array.from(this.prims.keys());
    const e = 1e-3;
    const g = [0, 1, 2].map((i) => {
      const a = [p[0], p[1], p[2]];
      const b = [p[0], p[1], p[2]];
      a[i] += e;
      b[i] -= e;
      return field(this.prims, list, a[0], a[1], a[2]) - field(this.prims, list, b[0], b[1], b[2]);
    });
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    return [g[0] / l, g[1] / l, g[2] / l];
  }
}

const FAR = 1e6;

let lastMat = 0;

/**
 * The field at a point from a list of primitives (in sculpting order); sets
 * lastMat. Each primitive's distance is written out in the loop: it is the
 * hottest code in the scene's load, and a helper here gets inlined by the
 * minifier as a closure made on every call.
 */
function field(prims: Prim[], list: Int32Array, x: number, y: number, z: number) {
  let acc = FAR;
  let mat = 0;
  for (let n = 0; n < list.length; n++) {
    const q = prims[list[n]];
    let px = x - q.cx;
    let py = y - q.cy;
    let pz = z - q.cz;
    const R = q.R;
    if (R) {
      const lx = R[0] * px + R[1] * py + R[2] * pz;
      const ly = R[3] * px + R[4] * py + R[5] * pz;
      pz = R[6] * px + R[7] * py + R[8] * pz;
      px = lx;
      py = ly;
    }
    px /= q.sx;
    py /= q.sy;
    pz /= q.sz;
    let d: number;
    if (q.shape === ELL) {
      // Quilez's ellipsoid bound.
      const ax = px / q.a;
      const ay = py / q.b;
      const az = pz / q.c;
      const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      const bx = ax / q.a;
      const by = ay / q.b;
      const bz = az / q.c;
      const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      d = k1 > 1e-12 ? (k0 * (k0 - 1)) / k1 : -Math.min(q.a, q.b, q.c);
    } else if (q.shape === CONE) {
      // Quilez's exact round cone, one square root.
      const t = px * q.a + py * q.b + pz * q.c;
      const u = t - q.l2;
      const wx = px * q.l2 - q.a * t;
      const wy = py * q.l2 - q.b * t;
      const wz = pz * q.l2 - q.c * t;
      const x2 = wx * wx + wy * wy + wz * wz;
      const k = Math.sign(q.rr) * q.rr * q.rr * x2;
      if (Math.sign(u) * q.a2 * u * u * q.l2 > k) d = Math.sqrt(x2 + u * u * q.l2) * q.il2 - q.r2;
      else if (Math.sign(t) * q.a2 * t * t * q.l2 < k) d = Math.sqrt(x2 + t * t * q.l2) * q.il2 - q.r1;
      else d = (Math.sqrt(x2 * q.a2 * q.il2) + t * q.rr) * q.il2 - q.r1;
    } else if (q.shape === BOX) {
      const r = q.r1;
      const qx = Math.abs(px) - q.a + r;
      const qy = Math.abs(py) - q.b + r;
      const qz = Math.abs(pz) - q.c + r;
      const ox = qx > 0 ? qx : 0;
      const oy = qy > 0 ? qy : 0;
      const oz = qz > 0 ? qz : 0;
      const inner = Math.max(qx, qy, qz);
      d = Math.sqrt(ox * ox + oy * oy + oz * oz) + (inner < 0 ? inner : 0) - r;
    } else if (q.shape === TORUS) {
      const t = Math.sqrt(px * px + pz * pz) - q.a;
      d = Math.sqrt(t * t + py * py) - q.b;
    } else {
      // A turned solid: the distance, in the (radius, height) plane, to its profile polygon (Quilez),
      // the radius first pushed in where a petal stands proud.
      let r = Math.sqrt(px * px + pz * pz);
      const bands = q.petals;
      if (bands)
        for (let b = 0; b < bands.length; b++) {
          const B = bands[b];
          if (py <= B.y0 || py >= B.y1) continue;
          const u = (Math.atan2(px, pz) / (2 * Math.PI)) * B.n + B.phase;
          const idx = Math.round(u);
          const f = Math.abs(u - idx);
          const t = (py - B.y0) / ((B.y1 - B.y0) * (idx % 2 === 0 ? 1 : B.short));
          if (t >= 1) continue;
          // Rounded at the foot, pointed at the tip.
          const w = 0.5 * B.width * Math.pow(1 - t, 0.75) * Math.sqrt(Math.min(1, t / 0.12));
          const a = w > 1e-6 ? f / w : 2;
          const swell = a < 1 ? 1 - a * a : 0;
          const groove = Math.exp(-((a - 1) * (a - 1)) / 0.02);
          const rib = a < 0.14 ? (1 - a / 0.14) * (1 - t) : 0;
          r -= B.depth * (swell - 0.35 * groove + 0.18 * rib);
        }
      const P = q.poly!;
      const S = q.span!;
      const nP = P.length / 2;
      let best = (r - P[0]) * (r - P[0]) + (py - P[1]) * (py - P[1]);
      let inside = false;
      for (let i = 0, j = nP - 1; i < nP; j = i++) {
        const vx = P[i * 2];
        const vy = P[i * 2 + 1];
        const ux = P[j * 2];
        const uy = P[j * 2 + 1];
        if (vy > py !== uy > py && r < ((ux - vx) * (py - vy)) / (uy - vy) + vx) inside = !inside;
        const dy = py < S[i * 2] ? S[i * 2] - py : py > S[i * 2 + 1] ? py - S[i * 2 + 1] : 0;
        if (dy * dy >= best) continue;
        const ex = ux - vx;
        const ey = uy - vy;
        const wx = r - vx;
        const wy = py - vy;
        const e2 = ex * ex + ey * ey;
        const h = e2 > 0 ? Math.max(0, Math.min(1, (wx * ex + wy * ey) / e2)) : 0;
        const bx = wx - ex * h;
        const by = wy - ey * h;
        const dd = bx * bx + by * by;
        if (dd < best) best = dd;
      }
      d = inside ? -Math.sqrt(best) : Math.sqrt(best);
    }
    d *= q.sMin;
    // Smooth union, or smooth cut: a polynomial fillet of radius about k where the surfaces meet.
    const k = q.k;
    if (q.cut) {
      if (q.paints && -d > acc) mat = q.mat;
      const a = -acc;
      const h = k > 0 ? Math.max(k - Math.abs(a - d), 0) / k : 0;
      acc = -(Math.min(a, d) - h * h * k * 0.25);
    } else {
      if (d < acc) mat = q.mat;
      const h = k > 0 ? Math.max(k - Math.abs(acc - d), 0) / k : 0;
      acc = Math.min(acc, d) - h * h * k * 0.25;
    }
  }
  lastMat = mat;
  return acc;
}

const BLOCK = 4;

/** Corner pairs of a cell's 12 edges (bit 0: +x, bit 1: +y, bit 2: +z). */
const EDGES: [number, number][] = [];
for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) if (!(c & bit)) EDGES.push([c, c | bit]);

/** Work done between yields, so a frame is never held for long. */
const SLICE_MS = 6;

/**
 * Options for sculptSteps. `ao`: also measure how enclosed the surface is at each vertex (an `ao`
 * attribute, 1 open … 0 deep in a crevice), sampling the field `ao` metres out along the normal.
 */
export type SculptOpts = {
  ao?: number;
  /** Other sculpts that shade this one's occlusion (separate pieces of one object, meshed at their own cells). */
  occluders?: readonly Sculpt[];
  /** Share vertices between a material's faces (an index buffer, smooth normals, no UVs): about a third of the memory. */
  indexed?: boolean;
};

/**
 * Mesh a sculpt at cell size h, yielding every few milliseconds (run it one
 * step per frame). Returns one geometry per material index (null where a
 * material has no faces), each non-indexed with position, normal and world
 * UVs at `tiles[mat]` metres per texture tile (and `ao`, if asked for).
 */
export function* sculptSteps(s: Sculpt, h: number, tiles: readonly number[], opts: SculptOpts = {}): Generator<void, (THREE.BufferGeometry | null)[], void> {
  let last = performance.now();
  const tired = () => performance.now() - last > SLICE_MS;
  const prims = s.prims;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of prims) {
    if (p.cut) continue;
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], p.lo[i] - 3 * h);
      hi[i] = Math.max(hi[i], p.hi[i] + 3 * h);
    }
  }
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / h) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const nbx = Math.ceil(nx / BLOCK);
  const nby = Math.ceil(ny / BLOCK);
  const nbz = Math.ceil(nz / BLOCK);

  // Which primitives can touch each block of grid points (with their blend reach).
  const cands: Int32Array[] = new Array(nbx * nby * nbz);
  const pick: number[] = [];
  for (let bk = 0; bk < nbz; bk++)
    for (let bj = 0; bj < nby; bj++)
      for (let bi = 0; bi < nbx; bi++) {
        const b0 = [lo[0] + bi * BLOCK * h, lo[1] + bj * BLOCK * h, lo[2] + bk * BLOCK * h];
        const b1 = [b0[0] + BLOCK * h, b0[1] + BLOCK * h, b0[2] + BLOCK * h];
        pick.length = 0;
        for (let n = 0; n < prims.length; n++) {
          const p = prims[n];
          const m = p.k + 2 * h;
          if (p.lo[0] - m <= b1[0] && p.hi[0] + m >= b0[0] && p.lo[1] - m <= b1[1] && p.hi[1] + m >= b0[1] && p.lo[2] - m <= b1[2] && p.hi[2] + m >= b0[2])
            pick.push(n);
        }
        // A block that only cuts has nothing to carve.
        cands[bi + nbx * (bj + nby * bk)] = pick.some((n) => !prims[n].cut) ? Int32Array.from(pick) : new Int32Array(0);
      }
  const blockAt = (x: number, y: number, z: number) => {
    const bi = Math.min(nbx - 1, Math.max(0, Math.floor((x - lo[0]) / h / BLOCK)));
    const bj = Math.min(nby - 1, Math.max(0, Math.floor((y - lo[1]) / h / BLOCK)));
    const bk = Math.min(nbz - 1, Math.max(0, Math.floor((z - lo[2]) / h / BLOCK)));
    return cands[bi + nbx * (bj + nby * bk)];
  };

  // Sample the field. A block whose centre lies well clear of every surface is filled with its sign.
  const F = new Float32Array(nx * ny * nz);
  for (let bk = 0; bk < nbz; bk++)
    for (let bj = 0; bj < nby; bj++)
      for (let bi = 0; bi < nbx; bi++) {
        const list = cands[bi + nbx * (bj + nby * bk)];
        const i0 = bi * BLOCK;
        const j0 = bj * BLOCK;
        const k0 = bk * BLOCK;
        const i1 = Math.min(i0 + BLOCK, nx);
        const j1 = Math.min(j0 + BLOCK, ny);
        const k1 = Math.min(k0 + BLOCK, nz);
        let fill = NaN;
        if (!list.length) fill = FAR;
        else {
          const ex = i1 - 1 - i0;
          const ey = j1 - 1 - j0;
          const ez = k1 - 1 - k0;
          const dc = field(prims, list, lo[0] + h * (i0 + ex / 2), lo[1] + h * (j0 + ey / 2), lo[2] + h * (k0 + ez / 2));
          const reach = h * Math.sqrt(ex * ex + ey * ey + ez * ez); // twice the half-diagonal, for safety
          if (Math.abs(dc) > reach + 2 * h) fill = dc;
        }
        for (let k = k0; k < k1; k++)
          for (let j = j0; j < j1; j++)
            for (let i = i0; i < i1; i++)
              F[i + nx * (j + ny * k)] = Number.isNaN(fill) ? field(prims, list, lo[0] + h * i, lo[1] + h * j, lo[2] + h * k) : fill;
        if (tired()) {
          yield;
          last = performance.now();
        }
      }

  // Surface nets: one vertex per cell the surface crosses, at the mean of its edge crossings.
  const cx1 = nx - 1;
  const cy1 = ny - 1;
  const cellV = new Int32Array(cx1 * cy1 * (nz - 1)).fill(-1);
  const P: number[] = [];
  const g = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        if (i === 0 && tired()) {
          yield;
          last = performance.now();
        }
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          g[c] = F[i + (c & 1) + nx * (j + ((c >> 1) & 1) + ny * (k + ((c >> 2) & 1)))];
          if (g[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        for (const [c0, c1] of EDGES) {
          if (((mask >> c0) & 1) === ((mask >> c1) & 1)) continue;
          const t = g[c0] / (g[c0] - g[c1]);
          sx += (c0 & 1) + t * ((c1 & 1) - (c0 & 1));
          sy += ((c0 >> 1) & 1) + t * (((c1 >> 1) & 1) - ((c0 >> 1) & 1));
          sz += ((c0 >> 2) & 1) + t * (((c1 >> 2) & 1) - ((c0 >> 2) & 1));
          n++;
        }
        cellV[i + cx1 * (j + cy1 * k)] = P.length / 3;
        P.push(lo[0] + h * (i + sx / n), lo[1] + h * (j + sy / n), lo[2] + h * (k + sz / n));
      }

  // Faces: a quad of the four cells around each grid edge the surface crosses, wound outward.
  const T: number[] = [];
  const cell = (i: number, j: number, k: number) => cellV[i + cx1 * (j + cy1 * k)];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) [b, d] = [d, b];
    const d02 = (P[a * 3] - P[c * 3]) ** 2 + (P[a * 3 + 1] - P[c * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[c * 3 + 2]) ** 2;
    const d13 = (P[b * 3] - P[d * 3]) ** 2 + (P[b * 3 + 1] - P[d * 3 + 1]) ** 2 + (P[b * 3 + 2] - P[d * 3 + 2]) ** 2;
    if (d02 <= d13) T.push(a, b, c, a, c, d);
    else T.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        if (i === 1 && tired()) {
          yield;
          last = performance.now();
        }
        const inside = F[i + nx * (j + ny * k)] < 0;
        if (inside !== F[i + 1 + nx * (j + ny * k)] < 0)
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !inside);
        if (inside !== F[i + nx * (j + 1 + ny * k)] < 0)
          quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !inside);
        if (inside !== F[i + nx * (j + ny * (k + 1))] < 0)
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !inside);
      }

  // Pull each vertex onto the surface with one Newton step along the field's gradient; the gradient is its normal.
  const V = P.length / 3;
  const N = new Float32Array(V * 3);
  const M = new Uint8Array(V);
  const e = h * 0.3;
  const grad = (list: Int32Array, x: number, y: number, z: number, out: number[]) => {
    out[0] = field(prims, list, x + e, y, z) - field(prims, list, x - e, y, z);
    out[1] = field(prims, list, x, y + e, z) - field(prims, list, x, y - e, z);
    out[2] = field(prims, list, x, y, z + e) - field(prims, list, x, y, z - e);
  };
  const gv = [0, 0, 0];
  for (let v = 0; v < V; v++) {
    if ((v & 255) === 0 && tired()) {
      yield;
      last = performance.now();
    }
    let x = P[v * 3];
    let y = P[v * 3 + 1];
    let z = P[v * 3 + 2];
    const list = blockAt(x, y, z);
    const d = field(prims, list, x, y, z);
    grad(list, x, y, z, gv);
    const l2 = (gv[0] * gv[0] + gv[1] * gv[1] + gv[2] * gv[2]) / (4 * e * e);
    if (l2 > 1e-10) {
      let step = d / l2 / (2 * e);
      const len = Math.abs(step) * Math.sqrt(l2) * 2 * e;
      if (len > h * 0.5) step *= (h * 0.5) / len;
      x -= gv[0] * step;
      y -= gv[1] * step;
      z -= gv[2] * step;
    }
    field(prims, list, x, y, z);
    M[v] = lastMat;
    const l = Math.hypot(gv[0], gv[1], gv[2]) || 1;
    P[v * 3] = x;
    P[v * 3 + 1] = y;
    P[v * 3 + 2] = z;
    N[v * 3] = gv[0] / l;
    N[v * 3 + 1] = gv[1] / l;
    N[v * 3 + 2] = gv[2] / l;
  }

  // Occlusion: march out along the normal; where the field grows slower than the distance walked, other
  // surfaces close in (Quilez's SDF ambient occlusion, four steps, each weighted half the one before).
  const A = new Float32Array(V).fill(1);
  if (opts.ao) {
    const reach = opts.ao;
    for (let v = 0; v < V; v++) {
      if ((v & 255) === 0 && tired()) {
        yield;
        last = performance.now();
      }
      let occ = 0;
      let w = 1;
      for (let k = 1; k <= 4; k++) {
        const d = (reach * k) / 4;
        const x = P[v * 3] + N[v * 3] * d;
        const y = P[v * 3 + 1] + N[v * 3 + 1] * d;
        const z = P[v * 3 + 2] + N[v * 3 + 2] * d;
        let f = field(prims, blockAt(x, y, z), x, y, z);
        for (const o of opts.occluders ?? []) f = Math.min(f, o.near(x, y, z, reach));
        occ += w * Math.max(0, d - f);
        w *= 0.5;
      }
      A[v] = Math.min(1, Math.max(0, 1 - (occ / reach) * 1.6));
    }
  }

  // One geometry per material, non-indexed, UVs projected per face (as worldUV does per vertex).
  const out: (THREE.BufferGeometry | null)[] = tiles.map(() => null);
  const byMat: number[][] = tiles.map(() => []);
  for (let t = 0; t < T.length; t += 3) {
    const m0 = M[T[t]];
    const m1 = M[T[t + 1]];
    const m2 = M[T[t + 2]];
    const m = m0 === m1 || m0 === m2 ? m0 : m1 === m2 ? m1 : m0;
    byMat[Math.min(m, tiles.length - 1)].push(t);
  }
  for (let m = 0; m < byMat.length; m++) {
    const faces = byMat[m];
    if (!faces.length) continue;
    if (tired()) {
      yield;
      last = performance.now();
    }
    if (opts.indexed) {
      out[m] = indexedPart(faces, T, P, N, opts.ao ? A : null);
      continue;
    }
    const tile = tiles[m];
    const pos = new Float32Array(faces.length * 9);
    const nor = new Float32Array(faces.length * 9);
    const uv = new Float32Array(faces.length * 6);
    const ao = opts.ao ? new Float32Array(faces.length * 3) : null;
    faces.forEach((t, f) => {
      let fx = 0;
      let fy = 0;
      let fz = 0;
      for (let c = 0; c < 3; c++) {
        const v = T[t + c];
        fx += N[v * 3];
        fy += N[v * 3 + 1];
        fz += N[v * 3 + 2];
      }
      const ax = Math.abs(fx);
      const ay = Math.abs(fy);
      const az = Math.abs(fz);
      for (let c = 0; c < 3; c++) {
        const v = T[t + c];
        const o = f * 9 + c * 3;
        const x = P[v * 3];
        const y = P[v * 3 + 1];
        const z = P[v * 3 + 2];
        pos[o] = x;
        pos[o + 1] = y;
        pos[o + 2] = z;
        nor[o] = N[v * 3];
        nor[o + 1] = N[v * 3 + 1];
        nor[o + 2] = N[v * 3 + 2];
        if (ao) ao[f * 3 + c] = A[v];
        const u = f * 6 + c * 2;
        if (ay >= ax && ay >= az) {
          uv[u] = x / tile;
          uv[u + 1] = z / tile;
        } else if (ax >= az) {
          uv[u] = (fx > 0 ? -z : z) / tile;
          uv[u + 1] = y / tile;
        } else {
          uv[u] = (fz > 0 ? x : -x) / tile;
          uv[u + 1] = y / tile;
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (ao) geo.setAttribute("ao", new THREE.BufferAttribute(ao, 1));
    geo.computeBoundingSphere();
    out[m] = geo;
  }
  return out;
}

/** One material's faces as an indexed geometry: each surface vertex once, with its normal (and occlusion). */
function indexedPart(faces: number[], T: number[], P: number[], N: Float32Array, A: Float32Array | null) {
  const remap = new Map<number, number>();
  const index = faces.length * 3 > 65535 ? new Uint32Array(faces.length * 3) : new Uint16Array(faces.length * 3);
  faces.forEach((t, f) => {
    for (let c = 0; c < 3; c++) {
      const v = T[t + c];
      let i = remap.get(v);
      if (i === undefined) remap.set(v, (i = remap.size));
      index[f * 3 + c] = i;
    }
  });
  const pos = new Float32Array(remap.size * 3);
  const nor = new Float32Array(remap.size * 3);
  const ao = A ? new Float32Array(remap.size) : null;
  for (const [v, i] of remap) {
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = P[v * 3 + k];
      nor[i * 3 + k] = N[v * 3 + k];
    }
    if (ao && A) ao[i] = A[v];
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (ao) geo.setAttribute("ao", new THREE.BufferAttribute(ao, 1));
  geo.computeBoundingSphere();
  return geo;
}

/** Mesh a sculpt in one go (tests, tools); the scene runs sculptSteps a frame at a time. */
export function sculptMesh(s: Sculpt, h: number, tiles: readonly number[], opts: SculptOpts = {}) {
  const steps = sculptSteps(s, h, tiles, opts);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
