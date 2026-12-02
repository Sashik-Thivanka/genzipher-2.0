import * as THREE from "three";

/**
 * Sculpted solids for the statues. A form is a signed distance field built
 * from a few primitives (ellipsoids, round cones, rounded boxes, tori), each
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
    } else {
      const t = Math.sqrt(px * px + pz * pz) - q.a;
      d = Math.sqrt(t * t + py * py) - q.b;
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
 * Mesh a sculpt at cell size h, yielding every few milliseconds (run it one
 * step per frame). Returns one geometry per material index (null where a
 * material has no faces), each non-indexed with position, normal and world
 * UVs at `tiles[mat]` metres per texture tile.
 */
export function* sculptSteps(s: Sculpt, h: number, tiles: readonly number[]): Generator<void, (THREE.BufferGeometry | null)[], void> {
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
    const tile = tiles[m];
    const pos = new Float32Array(faces.length * 9);
    const nor = new Float32Array(faces.length * 9);
    const uv = new Float32Array(faces.length * 6);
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
    geo.computeBoundingSphere();
    out[m] = geo;
  }
  return out;
}

/** Mesh a sculpt in one go (tests, tools); the scene runs sculptSteps a frame at a time. */
export function sculptMesh(s: Sculpt, h: number, tiles: readonly number[]) {
  const steps = sculptSteps(s, h, tiles);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
