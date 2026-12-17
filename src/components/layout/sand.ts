import { fbmField } from "@/lib/noise";

/**
 * The preloader's logo as a mould of sand (Preloader.tsx). Grains stream in
 * from every side of the screen and pack into the letters, which fill from
 * their outer edges inward in clumps, as much as has loaded. Once everything
 * is in, the sand tops the logo up and settles into the bronze logo itself,
 * which stays as the hero's; or, when the hero's logo is not where the
 * preloader's is (the page opened scrolled down), it blows away as sand.
 *
 * Everything is drawn in device pixels on one viewport canvas. The filled
 * part of the logo is kept on its own canvas and redrawn only as the sand
 * rises; the grains in flight are batched into one path per tone and alpha.
 */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Once everything is in, the sand tops the logo up in this long. */
export const TOP_UP_MS = 220;
/** Then its grain settles into the bronze, as the field fades off the temple. */
export const SETTLE_MS = 400;
/** Or (the logo not staying) the front sweeps across it, then each grain flies. */
export const FRONT_MS = 850;
export const LIFE_MIN_MS = 600;
export const LIFE_MAX_MS = 1100;

/** The scatter of each grain's release around the front, as a share of the sweep. */
const RELEASE_JITTER = 0.12;
/** The front leaves the middle rows first: the top and bottom edges trail by this share. */
const BOW = 0.08;
/** The share of the sweep the front takes to cross the logo's width. */
const ACROSS = 0.78;
/** Incoming grains head for the next pixels to fill, within this share of the logo's ink. */
const FRONT_WINDOW = 0.06;
/** Grains per gust, and the longest trail a grain leaves (CSS pixels). */
const GUST_MIN = 8;
const GUST_MAX = 16;
const TAIL_PX = 7;

/**
 * The order the logo fills in, as a raw rank for the pixel at (nx, ny) of its box: the word's ends
 * and edges first, its middle last (`noise`, 0 → 1, clumps it; `grain`, 0 → 1, roughens it).
 */
export function fillRank(nx: number, ny: number, noise: number, grain: number): number {
  const dx = (clamp01(nx) - 0.5) * 2;
  const dy = (clamp01(ny) - 0.5) * 2 * 0.45;
  const fromCentre = Math.min(1, Math.hypot(dx, dy) / Math.hypot(1, 0.45));
  return 0.55 * (1 - fromCentre) + 0.37 * noise + 0.08 * grain;
}

/** The share of the order a lockup's name takes; the line under it fills in the rest. */
const NAME_RANKS = 0.9;

/**
 * `fillRank` for a lockup whose name takes the top `nameShare` of its box: the name fills first,
 * from its own ends and edges inward, and the line under it (the sponsor) after, in the same way.
 * Ranked on the whole box, that line, sitting in a corner, would fill before the name had begun.
 */
export function lockupRank(nx: number, ny: number, noise: number, grain: number, nameShare: number): number {
  const y = clamp01(ny);
  if (y < nameShare || nameShare >= 1) return NAME_RANKS * fillRank(nx, y / nameShare, noise, grain);
  return NAME_RANKS + (1 - NAME_RANKS) * fillRank(nx, (y - nameShare) / (1 - nameShare), noise, grain);
}

/** Indices 0 → n−1 ordered by `rank` (in [0, 1]), by counting sort into `levels` bins: O(n). */
export function orderByRank(rank: ArrayLike<number>, levels = 4096): Uint32Array {
  const n = rank.length;
  const bin = new Uint16Array(n);
  const counts = new Uint32Array(levels + 1);
  for (let i = 0; i < n; i++) {
    const b = Math.min(levels - 1, Math.max(0, Math.floor(rank[i] * levels)));
    bin[i] = b;
    counts[b + 1]++;
  }
  for (let b = 0; b < levels; b++) counts[b + 1] += counts[b];
  const out = new Uint32Array(n);
  for (let i = 0; i < n; i++) out[counts[bin[i]]++] = i;
  return out;
}

/**
 * When (as a share of the sweep, 0 → 1) a grain at (nx, ny) in the logo's box lifts off: left to
 * right, the middle rows first, `jitter` (0 → 1) scattering it a little either way.
 */
export function releaseAt(nx: number, ny: number, jitter = 0.5): number {
  return ACROSS * clamp01(nx) + BOW * (1 - Math.sin(clamp01(ny) * Math.PI)) + RELEASE_JITTER * clamp01(jitter);
}

/** The front's x (a share of the logo's width) on row `ny`, `sweep` into the dissolve: solid stone is to its right. */
export function frontX(sweep: number, ny: number): number {
  return (sweep - BOW * (1 - Math.sin(clamp01(ny) * Math.PI)) - RELEASE_JITTER / 2) / ACROSS;
}

/** Split sorted luminances into `n` equal-count bands: the band edges (n − 1 of them). */
export function bandEdges(sorted: ArrayLike<number>, n: number): number[] {
  const edges: number[] = [];
  for (let k = 1; k < n; k++) edges.push(sorted[Math.min(sorted.length - 1, Math.floor((k * sorted.length) / n))] ?? 0);
  return edges;
}

export function bandOf(lum: number, edges: readonly number[]): number {
  let b = 0;
  while (b < edges.length && lum >= edges[b]) b++;
  return b;
}

/** How the logo leaves: it stays on as the hero's, or it blows away as sand. */
export type Exit = "stay" | "blow";

export type SandLogo = {
  /** Set how full the mould should look (0 → 1); the sand eases toward it. */
  setTarget(level: number): void;
  /**
   * Fill up, then go. `onReveal` runs as the field should start to fade off the temple (the sand
   * settling, or the front starting); `done` once the logo is the hero's or the last grain is gone.
   */
  leave(exit: Exit, onReveal: () => void, done: () => void): void;
  /** The viewport or the logo's box changed size. */
  resize(): void;
  dispose(): void;
};

type Options = {
  /** Reduced motion: the sand appears in place, no grains in flight and no blowing away. */
  still: boolean;
  /** Grains in flight at once while the logo fills. */
  flying: number;
  /** Grains the logo breaks into if it blows away. */
  grains: number;
  /** The share of the logo's height its name takes, above the line under it (1: all name). */
  nameShare?: number;
};

/** Sand in flight: light, warm and bronze, so the streams read as sand, not snow. */
const TONES = ["rgb(240 214 164)", "rgb(214 166 104)", "rgb(168 112 62)"];
const ALPHAS = 4;

function makeCanvas(w: number, h: number, read = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", read ? { willReadFrequently: true } : undefined);
  if (!ctx) throw new Error("no 2d context");
  return { c, ctx };
}

/** Light and dark specks over the sand, so the fill reads as grains rather than a wipe. */
function makeSpeck(w: number, h: number) {
  const { c, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const r = Math.random();
    const o = i * 4;
    if (r < 0.09) {
      d[o] = 250;
      d[o + 1] = 230;
      d[o + 2] = 188;
      d[o + 3] = 120;
    } else if (r > 0.92) {
      d[o] = 36;
      d[o + 1] = 22;
      d[o + 2] = 12;
      d[o + 3] = 110;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Start the mould on `cv` (a viewport-sized canvas), over the logo `img` laid out in `box`.
 * The caller decides when to leave; the engine runs its own animation frames until disposed.
 */
export function createSandLogo(cv: HTMLCanvasElement, box: HTMLElement, img: HTMLImageElement, opts: Options): SandLogo {
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("no 2d context");

  let dpr = 1;
  // The logo's box in device pixels.
  let bx = 0;
  let by = 0;
  let bw = 1;
  let bh = 1;
  let art = makeCanvas(1, 1, true);
  let speck: HTMLCanvasElement = art.c;
  // The filled part of the logo, and the sand that has just landed (it glows, then fades).
  let filled = makeCanvas(1, 1);
  let fresh = makeCanvas(1, 1);
  let landed = makeCanvas(1, 1);
  let mask = new ImageData(1, 1);
  let landedData = new ImageData(1, 1);
  // The logo's ink, pixel indices in the order they fill.
  let order = new Uint32Array(0);
  let shown = 0;

  let level = 0;
  let target = 0;

  const layout = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.max(1, Math.round(window.innerWidth * dpr));
    cv.height = Math.max(1, Math.round(window.innerHeight * dpr));
    const r = box.getBoundingClientRect();
    bx = Math.round(r.left * dpr);
    by = Math.round(r.top * dpr);
    bw = Math.max(1, Math.round(r.width * dpr));
    bh = Math.max(1, Math.round(r.height * dpr));
    art = makeCanvas(bw, bh, true);
    art.ctx.drawImage(img, 0, 0, bw, bh);
    speck = makeSpeck(bw, bh);
    filled = makeCanvas(bw, bh);
    fresh = makeCanvas(bw, bh);
    landed = makeCanvas(bw, bh);
    mask = new ImageData(bw, bh);
    landedData = new ImageData(bw, bh);

    // The fill order: clumps from a noise field at about one cell per 10 CSS pixels.
    const data = art.ctx.getImageData(0, 0, bw, bh).data;
    const cw = Math.max(1, Math.round(bw / dpr));
    const ch = Math.max(1, Math.round(bh / dpr));
    const noise = fbmField(cw, ch, 7, cw / 10, 3);
    const ink: number[] = [];
    for (let i = 0; i < bw * bh; i++) if (data[i * 4 + 3] > 8) ink.push(i);
    const rank = new Float32Array(ink.length);
    for (let k = 0; k < ink.length; k++) {
      const i = ink[k];
      const x = i % bw;
      const y = (i / bw) | 0;
      const n = noise[Math.min(ch - 1, (y / dpr) | 0) * cw + Math.min(cw - 1, (x / dpr) | 0)];
      rank[k] = lockupRank(x / bw, y / bh, n, Math.random(), opts.nameShare ?? 1);
    }
    const sorted = orderByRank(rank);
    order = new Uint32Array(ink.length);
    for (let k = 0; k < ink.length; k++) order[k] = ink[sorted[k]];
    shown = 0;
    reveal(false);
  };

  /** Bring the filled part up to `level`. `glow`: the new sand lights up as it lands. */
  const reveal = (glow: boolean) => {
    const want = Math.min(order.length, Math.floor(level * order.length));
    if (want <= shown) return false;
    const m = mask.data;
    const l = landedData.data;
    for (let k = shown; k < want; k++) {
      const o = order[k] * 4;
      m[o] = m[o + 1] = m[o + 2] = m[o + 3] = 255;
      if (glow) {
        l[o] = 252;
        l[o + 1] = 232;
        l[o + 2] = 190;
        l[o + 3] = 255;
      }
    }
    if (glow) {
      landed.ctx.putImageData(landedData, 0, 0);
      fresh.ctx.drawImage(landed.c, 0, 0);
      for (let k = shown; k < want; k++) l[order[k] * 4 + 3] = 0;
    }
    shown = want;
    paintFilled();
    return true;
  };

  const paintFilled = () => {
    const f = filled.ctx;
    f.globalCompositeOperation = "source-over";
    f.globalAlpha = 1;
    f.putImageData(mask, 0, 0);
    f.globalCompositeOperation = "source-in";
    f.drawImage(art.c, 0, 0);
    f.globalCompositeOperation = "source-atop";
    f.drawImage(speck, 0, 0);
    f.globalCompositeOperation = "source-over";
  };

  // --- Grains in flight: gusts of sand from every side of the screen to the next pixels to fill. ---
  const M = opts.still ? 0 : opts.flying;
  const ox = new Float32Array(M);
  const oy = new Float32Array(M);
  const tx = new Float32Array(M);
  const ty = new Float32Array(M);
  // Times stay in double precision: a float32 timestamp can round past the frame's own clock.
  const t0 = new Float64Array(M);
  const dur = new Float32Array(M);
  const curl = new Float32Array(M);
  const size = new Float32Array(M);
  const tone = new Uint8Array(M);
  const live = new Uint8Array(M);
  let spawnDebt = 0;
  let free = 0;

  /** A gust: a dozen or so grains from one direction, a little apart, landing close together. */
  const gust = (now: number) => {
    const left = order.length - shown;
    if (left <= 0) return 0;
    const k = shown + Math.floor(Math.random() ** 2 * Math.min(left, Math.max(1, FRONT_WINDOW * order.length)));
    const i = order[Math.min(order.length - 1, k)];
    const cx = bx + (i % bw);
    const cy = by + ((i / bw) | 0);
    const a = Math.random() * Math.PI * 2;
    const d = (0.3 + Math.random() * 0.45) * Math.hypot(cv.width, cv.height);
    const span = 450 + Math.random() * 350;
    const bend = (Math.random() - 0.5) * 0.45;
    const n = GUST_MIN + Math.floor(Math.random() * (GUST_MAX - GUST_MIN));
    let made = 0;
    for (let tries = 0; made < n && tries < M; tries++) {
      const g = free;
      free = (free + 1) % M;
      if (live[g]) continue;
      const spread = 12 * dpr;
      tx[g] = cx + (Math.random() - 0.5) * spread;
      ty[g] = cy + (Math.random() - 0.5) * spread * 0.6;
      const ga = a + (Math.random() - 0.5) * 0.12;
      const gd = d * (0.92 + Math.random() * 0.16);
      ox[g] = tx[g] + Math.cos(ga) * gd;
      oy[g] = ty[g] + Math.sin(ga) * gd;
      // Staggered a little, so a gust arrives as a stream rather than a block.
      t0[g] = now + Math.random() * 180;
      dur[g] = span * (0.9 + Math.random() * 0.2);
      curl[g] = bend + (Math.random() - 0.5) * 0.06;
      size[g] = (0.9 + Math.random() * 1.1) * dpr;
      tone[g] = Math.floor(Math.random() * TONES.length);
      live[g] = 1;
      made++;
    }
    return made;
  };

  /** Where grain g is, k (0 → 1) along its flight: eased in and out, curving to one side. */
  const at = (g: number, k: number): [number, number] => {
    const e = k * k * (3 - 2 * k);
    const dx = tx[g] - ox[g];
    const dy = ty[g] - oy[g];
    const side = curl[g] * Math.sin(Math.PI * k);
    return [ox[g] + dx * e - dy * side, oy[g] + dy * e + dx * side];
  };

  /** Advance and draw the grains in flight. */
  const drawFlight = (now: number, dt: number, spawning: boolean) => {
    if (!M) return;
    if (spawning) {
      // Keep about M in the air: each lives a second or so.
      spawnDebt = Math.min(M / 3, spawnDebt + (M * dt) / 1.0);
      while (spawnDebt >= GUST_MIN) {
        const made = gust(now);
        if (!made) break;
        spawnDebt -= made;
      }
    }
    const dots = Array.from({ length: TONES.length * ALPHAS }, () => new Path2D());
    const tails = Array.from({ length: TONES.length }, () => new Path2D());
    const tail = TAIL_PX * dpr;
    for (let g = 0; g < M; g++) {
      if (!live[g]) continue;
      const k = (now - t0[g]) / dur[g];
      if (k >= 1) {
        live[g] = 0;
        continue;
      }
      if (k <= 0) continue;
      const [x, y] = at(g, k);
      const [px, py] = at(g, Math.max(0, k - 0.02));
      const a = Math.min(ALPHAS - 1, Math.floor(Math.min(1, k / 0.25) * ALPHAS));
      const s = size[g];
      dots[tone[g] * ALPHAS + a].rect(x - s / 2, y - s / 2, s, s);
      // A short, faint trail along its path, never longer than TAIL_PX: grains, not streaks.
      const len = Math.hypot(x - px, y - py);
      if (len > s) {
        const f = Math.min(1, tail / len);
        tails[tone[g]].moveTo(x - (x - px) * f, y - (y - py) * f);
        tails[tone[g]].lineTo(x, y);
      }
    }
    ctx.lineWidth = 0.8 * dpr;
    ctx.globalAlpha = 0.28;
    for (let t = 0; t < TONES.length; t++) {
      ctx.strokeStyle = TONES[t];
      ctx.stroke(tails[t]);
    }
    for (let t = 0; t < TONES.length; t++) {
      ctx.fillStyle = TONES[t];
      for (let a = 0; a < ALPHAS; a++) {
        ctx.globalAlpha = (a + 1) / ALPHAS;
        ctx.fill(dots[t * ALPHAS + a]);
      }
    }
    ctx.globalAlpha = 1;
  };

  layout();

  let last = performance.now();
  let leaving: { exit: Exit; onReveal: () => void; done: () => void } | null = null;
  let topUp: { from: number; at: number } | null = null;
  let settle: number | null = null;
  let dissolve: Dissolve | null = null;
  let frame = 0;
  let disposed = false;
  let failed = false;

  const tick = (now: number) => {
    if (disposed) return;
    try {
      step(now);
    } catch (err) {
      // Never leave the page behind a stuck preloader: give up the sand and let it go.
      console.error(err);
      failed = true;
      disposed = true;
      ctx.clearRect(0, 0, cv.width, cv.height);
      leaving?.done();
      leaving = null;
    }
  };

  const step = (now: number) => {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    ctx.clearRect(0, 0, cv.width, cv.height);

    if (dissolve) {
      if (dissolve.draw(now)) {
        leaving?.done();
        leaving = null;
        return;
      }
      frame = requestAnimationFrame(tick);
      return;
    }

    if (leaving) {
      // Top up in a fixed, short time, however slow the frames.
      topUp ??= { from: level, at: now };
      const k = Math.min(1, (now - topUp.at) / TOP_UP_MS);
      level = topUp.from + (1 - topUp.from) * (1 - (1 - k) ** 2);
    } else if (target > level) {
      // Ease toward the target, never back.
      level += (target - level) * (1 - Math.exp(-dt / 0.35));
    }
    reveal(!opts.still);

    // Settling: the sand's grain fades off the bronze, the full logo beneath it.
    const grain = settle === null ? 1 : 1 - clamp01((now - settle) / (SETTLE_MS * 0.7));
    // The fresh sand's glow fades.
    const fr = fresh.ctx;
    fr.globalCompositeOperation = "destination-out";
    fr.globalAlpha = 1 - Math.exp(-dt / 0.18);
    fr.fillRect(0, 0, bw, bh);
    fr.globalCompositeOperation = "source-over";
    fr.globalAlpha = 1;

    // Keep the faint outline and the incoming grains on one canvas.
    if (level < 1) {
      ctx.globalAlpha = 0.16;
      ctx.drawImage(art.c, bx, by);
      ctx.globalAlpha = 1;
    }
    if (grain < 1) {
      ctx.drawImage(art.c, bx, by);
      ctx.globalAlpha = grain;
    }
    ctx.drawImage(filled.c, bx, by);
    if (!opts.still) ctx.drawImage(fresh.c, bx, by);
    ctx.globalAlpha = 1;
    drawFlight(now, dt, !leaving && shown < order.length);

    if (leaving && level >= 1 && settle === null) {
      if (leaving.exit === "blow" && !opts.still) {
        dissolve = startDissolve(now);
        leaving.onReveal();
        frame = requestAnimationFrame(tick);
        return;
      }
      settle = now;
      leaving.onReveal();
    }
    if (leaving && settle !== null && now - settle >= SETTLE_MS) {
      // The canvas now shows the plain bronze logo, exactly over the hero's.
      leaving.done();
      leaving = null;
      return;
    }
    frame = requestAnimationFrame(tick);
  };

  const startDissolve = (start: number): Dissolve => {
    const data = art.ctx.getImageData(0, 0, bw, bh).data;
    const inked: number[] = [];
    for (let i = 0; i < bw * bh; i++) if (data[i * 4 + 3] > 110) inked.push(i);
    const n = Math.min(opts.grains, inked.length);
    // Enough grain to cover the letters as they first lift.
    const size = Math.min(3.5 * dpr, Math.max(1.2 * dpr, Math.sqrt(inked.length / Math.max(1, n))));
    const hx = new Float32Array(n);
    const hy = new Float32Array(n);
    const rel = new Float32Array(n);
    const relMean = new Float32Array(n);
    const vx = new Float32Array(n);
    const vy = new Float32Array(n);
    const ax = new Float32Array(n);
    const life = new Float32Array(n);
    const seed = new Float32Array(n);
    const lum = new Float32Array(n);
    const rgb = new Float32Array(n * 3);
    for (let g = 0; g < n; g++) {
      const i = inked[Math.floor(Math.random() * inked.length)];
      const x = i % bw;
      const y = Math.floor(i / bw);
      hx[g] = bx + x;
      hy[g] = by + y;
      rel[g] = releaseAt(x / bw, y / bh, Math.random());
      relMean[g] = releaseAt(x / bw, y / bh, 0.5);
      vx[g] = (120 + Math.random() * 280) * dpr;
      vy[g] = -(25 + Math.random() * 95) * dpr;
      ax[g] = (200 + Math.random() * 300) * dpr;
      life[g] = (LIFE_MIN_MS + Math.random() * (LIFE_MAX_MS - LIFE_MIN_MS)) / 1000;
      seed[g] = Math.random() * Math.PI * 2;
      // Each grain keeps the logo's colour where it came from (with the sand's specks lightening a few).
      const o = i * 4;
      const fleck = Math.random() < 0.1 ? 0.45 : 0;
      rgb[g * 3] = data[o] + (250 - data[o]) * fleck;
      rgb[g * 3 + 1] = data[o + 1] + (230 - data[o + 1]) * fleck;
      rgb[g * 3 + 2] = data[o + 2] + (188 - data[o + 2]) * fleck;
      lum[g] = 0.2126 * rgb[g * 3] + 0.7152 * rgb[g * 3 + 1] + 0.0722 * rgb[g * 3 + 2];
    }
    // A few tones, each the mean colour of an equal share of the grains: one fill per tone and alpha.
    const BANDS = 6;
    const STEPS = 5;
    const edges = bandEdges(Float32Array.from(lum).sort(), BANDS);
    const band = new Uint8Array(n);
    const sum = Array.from({ length: BANDS }, () => [0, 0, 0, 0]);
    for (let g = 0; g < n; g++) {
      const b = bandOf(lum[g], edges);
      band[g] = b;
      sum[b][0] += rgb[g * 3];
      sum[b][1] += rgb[g * 3 + 1];
      sum[b][2] += rgb[g * 3 + 2];
      sum[b][3]++;
    }
    const tones = sum.map(([r, gg, b, c]) => (c ? `rgb(${Math.round(r / c)} ${Math.round(gg / c)} ${Math.round(b / c)})` : TONES[0]));
    const front = FRONT_MS / 1000;
    const rest = makeCanvas(bw, bh);

    return {
      draw(now: number) {
        const t = (now - start) / 1000;
        const sweep = t / front;
        // The stone not yet reached by the front, still whole.
        if (sweep < 1 + RELEASE_JITTER) {
          const l = rest.ctx;
          l.clearRect(0, 0, bw, bh);
          const part = new Path2D();
          const rows = 12;
          part.moveTo(bw, 0);
          for (let k = 0; k <= rows; k++) part.lineTo(Math.max(0, frontX(sweep, k / rows) * bw), (k / rows) * bh);
          part.lineTo(bw, bh);
          part.closePath();
          l.save();
          l.clip(part);
          l.drawImage(filled.c, 0, 0);
          l.restore();
          ctx.drawImage(rest.c, bx, by);
        }
        const paths = Array.from({ length: BANDS * STEPS }, () => new Path2D());
        let alive = false;
        for (let g = 0; g < n; g++) {
          const s = t - rel[g] * front;
          if (s < 0) {
            // Waiting just behind the front: hold its place, so the front shows no gap.
            alive = true;
            if (relMean[g] < sweep) paths[band[g] * STEPS + STEPS - 1].rect(hx[g], hy[g], size, size);
            continue;
          }
          if (s >= life[g]) continue;
          alive = true;
          const k = s / life[g];
          const x = hx[g] + vx[g] * s + 0.5 * ax[g] * s * s + Math.sin(seed[g] + s * 5) * 10 * dpr * s;
          const y = hy[g] + vy[g] * s + Math.cos(seed[g] * 1.7 + s * 4) * 14 * dpr * s;
          const a = Math.min(STEPS - 1, Math.floor((1 - k) * STEPS));
          const sz = size * (1 - 0.4 * k);
          paths[band[g] * STEPS + a].rect(x, y, sz, sz);
        }
        for (let b = 0; b < BANDS; b++) {
          ctx.fillStyle = tones[b];
          for (let a = 0; a < STEPS; a++) {
            ctx.globalAlpha = (a + 1) / STEPS;
            ctx.fill(paths[b * STEPS + a]);
          }
        }
        ctx.globalAlpha = 1;
        return !alive && sweep >= 1 + RELEASE_JITTER;
      },
    };
  };

  frame = requestAnimationFrame(tick);

  return {
    setTarget(v) {
      target = clamp01(v);
    },
    leave(exit, onReveal, done) {
      if (failed) return done();
      leaving ??= { exit, onReveal, done };
    },
    resize() {
      if (disposed || dissolve) return;
      live.fill(0);
      layout();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
    },
  };
}

type Dissolve = { draw(now: number): boolean };
