import * as THREE from "three";
import { fbmField } from "@/lib/noise";
import { rng } from "@/lib/random";

/**
 * Every texture in the world is painted at runtime on a canvas: no image
 * downloads, and the hieroglyphs are real Unicode signs from the page's own
 * Noto font. Painters are seeded, so walls look the same on every visit.
 *
 * Stone is built in layers, the way the real thing reads: fractal sandstone,
 * ashlar courses with staggered joints, rain streaks and chipped edges, then
 * sunken reliefs with remnants of their original paint. Height maps share the
 * same layout, so bumps line up with what is painted.
 */

const WALL_GLYPHS = Array.from(
  "𓀀𓀭𓁐𓂀𓂋𓂧𓃀𓃭𓄿𓅓𓅱𓆑𓆓𓆣𓇋𓇌𓇳𓈖𓉐𓉔𓊃𓊪𓋴𓋹𓌀𓍯𓍿𓎛𓎡𓎼𓏏𓏺𓐍𓊽𓆄𓄣𓇼𓂝𓌳𓍶",
);
const DEITIES = Array.from("𓁟𓁦𓃣𓁛𓁚𓁨𓀭");
/** Faded Egyptian pigments: blue frit, red ochre, yellow ochre, malachite green. */
const PIGMENTS = ["#2f5f93", "#9a3b24", "#c99a3c", "#3d7a5c"];

function cssVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Font stacks from next/font's CSS variables (family names are hashed). */
export function fonts() {
  return {
    glyph: cssVar("--font-hieroglyphs", "'Noto Sans Egyptian Hieroglyphs'"),
    display: cssVar("--font-cinzel", "serif"),
  };
}

/** Make sure the glyph font is ready before any canvas draws with it. */
export async function loadTextureFonts() {
  const f = fonts();
  try {
    await Promise.all([document.fonts.load(`64px ${f.glyph}`, "𓂀𓋹𓁟"), document.fonts.load(`600 64px ${f.display}`, "IV")]);
  } catch {
    // Missing fonts only make the reliefs plainer; never block the scene.
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d", { willReadFrequently: false })! };
}

function finish(c: HTMLCanvasElement, opts: { repeat?: boolean; srgb?: boolean } = {}) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** A tile of random grain, drawn as a repeating pattern: per-pixel texture at GPU cost. */
let grainTile: HTMLCanvasElement | null = null;
function grainPattern(ctx: CanvasRenderingContext2D) {
  if (!grainTile) {
    const { c, ctx: g } = canvas(128, 128);
    const img = g.createImageData(128, 128);
    const rand = rng(5150);
    for (let i = 0; i < 128 * 128; i++) {
      const v = rand() * 255;
      img.data.set([v, v, v, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    grainTile = c;
  }
  return ctx.createPattern(grainTile, "repeat")!;
}

/**
 * Fill a canvas from two noise fields: `base` blends between two colours,
 * `stain` darkens in broad patches, plus grain. The fields are smooth, so
 * large canvases compute them at half resolution and let the canvas scale
 * them up; the grain then restores per-pixel detail.
 */
function paintField(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  dark: RGB,
  light: RGB,
  opts: { cells?: number; stain?: number; grain?: number } = {},
) {
  const k2 = w > 512 ? 2 : 1;
  const fw = w / k2;
  const fh = h / k2;
  const base = fbmField(fw, fh, seed, opts.cells ?? 6, 5, 0.55);
  const stain = fbmField(fw, fh, seed + 101, 3, 3, 0.5);
  const target = k2 === 1 ? { c: ctx.canvas, ctx } : canvas(fw, fh);
  const img = target.ctx.createImageData(fw, fh);
  const s = opts.stain ?? 0.22;
  for (let i = 0; i < fw * fh; i++) {
    const k = Math.min(1, Math.max(0, (base[i] - 0.2) * 1.6));
    const shade = 1 - s * Math.max(0, stain[i] - 0.45) * 2;
    img.data[i * 4] = (dark[0] + (light[0] - dark[0]) * k) * shade;
    img.data[i * 4 + 1] = (dark[1] + (light[1] - dark[1]) * k) * shade;
    img.data[i * 4 + 2] = (dark[2] + (light[2] - dark[2]) * k) * shade;
    img.data[i * 4 + 3] = 255;
  }
  target.ctx.putImageData(img, 0, 0);
  if (k2 !== 1) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(target.c, 0, 0, w, h);
  }
  // Grain: light and dark specks in equal measure, centred on the stone colour.
  ctx.save();
  ctx.globalAlpha = ((opts.grain ?? 14) / 255) * 1.6;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = grainPattern(ctx);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------ stone walls */

type Block = { x: number; y: number; w: number; h: number; tint: number };
type Mark = { ch: string; x: number; y: number; size: number; paint: string | null };
type Streak = { x: number; y: number; w: number; len: number; a: number };
type Chip = { x: number; y: number; r: number };

type ReliefLayout = {
  size: number;
  blocks: Block[];
  streaks: Streak[];
  chips: Chip[];
  bands: { y: number }[];
  dividers: { x: number; y: number; len: number }[];
  marks: Mark[];
  frieze: { top: number; h: number } | null;
  dado: { top: number; h: number } | null;
};

/** Decide where everything goes once, so colour and height maps agree. */
function layoutRelief(size: number, variant: "wall" | "frieze"): ReliefLayout {
  const rand = rng(variant === "wall" ? 7 : 11);
  const m = size / 8; // pixels per metre (one tile = 8 m)
  const blocks: Block[] = [];
  for (let y = 0; y < size; y += m) {
    let x = -rand() * m * 1.4;
    while (x < size) {
      const w = m * (1.3 + rand() * 1.5);
      blocks.push({ x, y, w, h: m, tint: rand() * 2 - 1 });
      x += w;
    }
  }
  const streaks = Array.from({ length: 26 }, () => ({
    x: rand() * size,
    y: rand() * size * 0.6,
    w: m * (0.05 + rand() * 0.25),
    len: m * (1 + rand() * 4),
    a: 0.05 + rand() * 0.1,
  }));
  const chips = Array.from({ length: 70 }, () => {
    const b = blocks[(rand() * blocks.length) | 0];
    return { x: b.x + (rand() < 0.5 ? 0 : b.w), y: b.y + (rand() < 0.5 ? 0 : b.h), r: m * (0.05 + rand() * 0.16) };
  });

  const bands: { y: number }[] = [];
  const dividers: { x: number; y: number; len: number }[] = [];
  const marks: Mark[] = [];
  const paint = () => (rand() < 0.38 ? PIGMENTS[(rand() * PIGMENTS.length) | 0] : null);

  let frieze: ReliefLayout["frieze"] = null;
  let dado: ReliefLayout["dado"] = null;
  let top = 0;
  if (variant === "frieze") {
    // Khekher frieze crowning the wall, a procession of gods, text below, painted dado.
    frieze = { top: 0, h: m * 0.7 };
    top = m * 0.75;
    bands.push({ y: top });
    const godBand = m * 2.7;
    const n = 4;
    for (let i = 0; i < n; i++) {
      marks.push({
        ch: DEITIES[(rand() * DEITIES.length) | 0],
        x: (i + 0.5) * (size / n),
        y: top + godBand * 0.52,
        size: m * 2.1,
        paint: PIGMENTS[i % PIGMENTS.length],
      });
    }
    top += godBand;
    dado = { top: size - m * 0.9, h: m * 0.9 };
  }

  const end = dado ? dado.top : size;
  const regH = m * 2;
  for (let r = top; r + regH * 0.6 <= end; r += regH) {
    bands.push({ y: r });
    const col = m * 0.5;
    const glyph = m * 0.36;
    for (let x = col / 2; x < size; x += col) {
      dividers.push({ x: x + col / 2, y: r + m * 0.12, len: Math.min(regH, end - r) - m * 0.2 });
      for (let y = r + m * 0.36; y < Math.min(r + regH, end) - m * 0.15; y += glyph * 1.18) {
        if (rand() < 0.07) continue;
        marks.push({ ch: WALL_GLYPHS[(rand() * WALL_GLYPHS.length) | 0], x, y, size: glyph, paint: paint() });
      }
    }
  }
  return { size, blocks, streaks, chips, bands, dividers, marks, frieze, dado };
}

/** Sunken reliefs, drawn in chunks so a frame never waits on thousands of glyphs at once. */
function* drawMarks(ctx: CanvasRenderingContext2D, L: ReliefLayout, mode: "color" | "height") {
  const font = fonts().glyph;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let n = 0;
  for (const g of L.marks) {
    if (++n % 700 === 0) yield;
    ctx.font = `${g.size}px ${font}`;
    const d = Math.max(1, g.size * 0.035);
    if (mode === "height") {
      ctx.fillStyle = "rgb(70,70,70)";
      ctx.fillText(g.ch, g.x, g.y);
      continue;
    }
    // Sunken relief under light from the upper left: lit lip, then the shadowed cut.
    ctx.fillStyle = "rgba(255,236,200,0.34)";
    ctx.fillText(g.ch, g.x + d, g.y + d);
    ctx.fillStyle = "rgba(44,24,10,0.66)";
    ctx.fillText(g.ch, g.x, g.y);
    if (g.paint) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g.paint;
      ctx.fillText(g.ch, g.x + d * 0.4, g.y + d * 0.4);
      ctx.globalAlpha = 1;
    }
  }
}

function* paintRelief(ctx: CanvasRenderingContext2D, L: ReliefLayout, mode: "color" | "height", seed: number) {
  const { size } = L;
  const m = size / 8;
  if (mode === "color") paintField(ctx, size, size, seed, hex("#9a7246"), hex("#d6b27b"), { cells: 5 });
  else {
    const half = size / 2;
    const f = fbmField(half, half, seed, 8, 4);
    const tmp = canvas(half, half);
    const img = tmp.ctx.createImageData(half, half);
    for (let i = 0; i < half * half; i++) {
      const v = 150 + f[i] * 60;
      img.data.set([v, v, v, 255], i * 4);
    }
    tmp.ctx.putImageData(img, 0, 0);
    ctx.drawImage(tmp.c, 0, 0, size, size);
  }
  yield;

  // Ashlar: each block a slightly different stone, joints cut and lit.
  for (const b of L.blocks) {
    if (mode === "color") {
      ctx.fillStyle = b.tint > 0 ? `rgba(255,238,205,${b.tint * 0.09})` : `rgba(70,40,18,${-b.tint * 0.12})`;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.fillStyle = mode === "color" ? "rgba(50,28,12,0.55)" : "rgb(60,60,60)";
    ctx.fillRect(b.x, b.y, b.w, Math.max(1.5, m * 0.022));
    ctx.fillRect(b.x, b.y, Math.max(1.5, m * 0.022), b.h);
    if (mode === "color") {
      ctx.fillStyle = "rgba(255,236,200,0.22)";
      ctx.fillRect(b.x, b.y + m * 0.024, b.w, Math.max(1, m * 0.01));
    }
  }
  for (const c of L.chips) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = mode === "color" ? "rgba(60,34,14,0.35)" : "rgb(90,90,90)";
    ctx.fill();
  }
  if (mode === "color") {
    for (const s of L.streaks) {
      const g = ctx.createLinearGradient(0, s.y, 0, s.y + s.len);
      g.addColorStop(0, `rgba(40,24,12,${s.a})`);
      g.addColorStop(1, "rgba(40,24,12,0)");
      ctx.fillStyle = g;
      ctx.fillRect(s.x, s.y, s.w, s.len);
    }
  }

  // Register lines and column dividers, cut into the stone.
  for (const b of L.bands) {
    ctx.fillStyle = mode === "color" ? "rgba(44,24,10,0.6)" : "rgb(55,55,55)";
    ctx.fillRect(0, b.y + m * 0.05, size, m * 0.03);
    if (mode === "color") {
      ctx.fillStyle = "rgba(255,232,190,0.28)";
      ctx.fillRect(0, b.y + m * 0.08, size, m * 0.015);
    }
  }
  for (const d of L.dividers) {
    ctx.fillStyle = mode === "color" ? "rgba(44,24,10,0.28)" : "rgb(95,95,95)";
    ctx.fillRect(d.x, d.y, Math.max(1, m * 0.012), d.len);
  }

  if (L.frieze) {
    // Khekher: bound reed bundles, painted in alternating colours.
    const { top, h } = L.frieze;
    const w = m * 0.32;
    for (let x = 0, i = 0; x < size; x += w, i++) {
      ctx.fillStyle = mode === "color" ? PIGMENTS[i % 3] : "rgb(110,110,110)";
      ctx.globalAlpha = mode === "color" ? 0.6 : 1;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.15, top + h);
      ctx.lineTo(x + w * 0.15, top + h * 0.35);
      ctx.quadraticCurveTo(x + w * 0.5, top - h * 0.05, x + w * 0.85, top + h * 0.35);
      ctx.lineTo(x + w * 0.85, top + h);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (L.dado) {
    const stripes = ["#2f5f93", "#c99a3c", "#9a3b24", "#1d140c"];
    const sh = L.dado.h / stripes.length;
    stripes.forEach((c, i) => {
      ctx.fillStyle = mode === "color" ? c : `rgb(${120 - i * 10},${120 - i * 10},${120 - i * 10})`;
      ctx.globalAlpha = mode === "color" ? 0.5 : 1;
      ctx.fillRect(0, L.dado!.top + i * sh, size, sh * 0.82);
      ctx.globalAlpha = 1;
    });
  }

  yield;
  yield* drawMarks(ctx, L, mode);
}

/**
 * Carved sandstone wall (or the hall's frieze) and its matching height map.
 * One tile = 8 m. A generator: it yields between stages so the caller can
 * spread the work over several frames.
 */
export function* reliefTextures(size: number, variant: "wall" | "frieze", withHeight: boolean) {
  const L = layoutRelief(size, variant);
  const seed = variant === "wall" ? 17 : 23;
  const color = canvas(size, size);
  yield* paintRelief(color.ctx, L, "color", seed);
  let height: THREE.CanvasTexture | null = null;
  if (withHeight) {
    yield;
    const h = canvas(size, size);
    yield* paintRelief(h.ctx, L, "height", seed);
    height = finish(h.c, { repeat: true, srgb: false });
  }
  return { map: finish(color.c, { repeat: true }), height };
}

/* ------------------------------------------------- painted architecture */

/**
 * Cavetto cornice paint: the palm-leaf stripes over every Egyptian doorway,
 * blue, green and red between gold ribs, sun-faded and worn. One tile = 4 m.
 */
export function corniceTexture(size: number) {
  const { c, ctx } = canvas(size, size / 2);
  const h = size / 2;
  paintField(ctx, size, h, 31, hex("#8c6a44"), hex("#cdaa76"), { cells: 6, stain: 0.3 });
  const colors = ["#2f5f93", "#3d7a5c", "#2f5f93", "#9a3b24"];
  const leaf = size / 24;
  for (let i = 0; i < 24; i++) {
    const x = i * leaf;
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x + leaf * 0.12, h * 0.82);
    ctx.lineTo(x + leaf * 0.12, h * 0.2);
    ctx.quadraticCurveTo(x + leaf * 0.5, h * 0.02, x + leaf * 0.88, h * 0.2);
    ctx.lineTo(x + leaf * 0.88, h * 0.82);
    ctx.fill();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = "#c99a3c";
    ctx.fillRect(x + leaf * 0.46, h * 0.18, leaf * 0.08, h * 0.64);
  }
  ctx.globalAlpha = 1;
  // Torus moulding at the foot: a bound roll with diagonal ties.
  ctx.fillStyle = "rgba(40,24,10,0.5)";
  ctx.fillRect(0, h * 0.84, size, h * 0.02);
  for (let x = 0; x < size; x += leaf * 0.5) {
    ctx.fillStyle = "rgba(201,154,60,0.55)";
    ctx.beginPath();
    ctx.moveTo(x, h * 0.86);
    ctx.lineTo(x + leaf * 0.25, h * 0.86);
    ctx.lineTo(x + leaf * 0.45, h);
    ctx.lineTo(x + leaf * 0.2, h);
    ctx.fill();
  }
  weather(ctx, size, h, 33, 0.45);
  return finish(c, { repeat: true });
}

/** Papyrus-bundle capitals: painted stems, coloured bands, gold ties. One tile = 8 m around. */
export function capitalTexture(size: number) {
  const { c, ctx } = canvas(size, size / 2);
  const h = size / 2;
  paintField(ctx, size, h, 41, hex("#8f6c45"), hex("#d0ad78"), { cells: 6 });
  const stem = size / 40;
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = i % 2 ? "#3d7a5c" : "#2f5f93";
    ctx.fillRect(i * stem + stem * 0.1, 0, stem * 0.8, h);
  }
  ctx.globalAlpha = 0.7;
  [0.15, 0.5, 0.85].forEach((y, i) => {
    ctx.fillStyle = i === 1 ? "#9a3b24" : "#c99a3c";
    ctx.fillRect(0, h * y, size, h * 0.06);
  });
  ctx.globalAlpha = 1;
  weather(ctx, size, h, 43, 0.5);
  return finish(c, { repeat: true });
}

/** Sun-fade and dirt over painted surfaces, so colour never reads as new. */
function weather(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number) {
  const f = fbmField(w, h, seed, 8, 4);
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) {
    const fade = Math.max(0, f[i] - 0.4) * amount * 2;
    // Pull towards bare sandstone where the paint has gone.
    img.data[i * 4] += (200 - img.data[i * 4]) * fade;
    img.data[i * 4 + 1] += (170 - img.data[i * 4 + 1]) * fade;
    img.data[i * 4 + 2] += (122 - img.data[i * 4 + 2]) * fade;
  }
  ctx.putImageData(img, 0, 0);
}

/** Sculpture stone: fine-grained, unmarked, tinted per material (granite, sandstone). */
export function sculptureTexture(size: number) {
  const { c, ctx } = canvas(size, size);
  paintField(ctx, size, size, 51, hex("#7b7068"), hex("#e2d6c8"), { cells: 7, stain: 0.3, grain: 34 });
  // Crystals: the speckle that makes granite read as granite.
  const rand = rng(52);
  for (let i = 0; i < size * size * 0.012; i++) {
    ctx.fillStyle = rand() < 0.5 ? "rgba(20,16,16,0.5)" : "rgba(255,240,235,0.35)";
    const s = 0.6 + rand() * 1.8;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
  return finish(c, { repeat: true });
}

/** Floor slabs: 2 m flags, worn, cracked, with sand blown into the joints. One tile = 4 m. */
export function floorTexture(size: number) {
  const { c, ctx } = canvas(size, size);
  paintField(ctx, size, size, 61, hex("#4d3a27"), hex("#8c7050"), { cells: 6, stain: 0.35 });
  const rand = rng(62);
  const slab = size / 2;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const t = rand() * 2 - 1;
      ctx.fillStyle = t > 0 ? `rgba(255,235,200,${t * 0.08})` : `rgba(20,12,6,${-t * 0.18})`;
      ctx.fillRect(x * slab, y * slab, slab, slab);
      ctx.fillStyle = "rgba(20,12,6,0.6)";
      ctx.fillRect(x * slab, y * slab, slab, size * 0.006);
      ctx.fillRect(x * slab, y * slab, size * 0.006, slab);
      // A crack wandering across some slabs.
      if (rand() < 0.6) {
        ctx.strokeStyle = "rgba(20,12,6,0.45)";
        ctx.lineWidth = Math.max(1, size * 0.002);
        ctx.beginPath();
        let px = x * slab + rand() * slab;
        let py = y * slab;
        ctx.moveTo(px, py);
        for (let k = 0; k < 9; k++) {
          px += (rand() - 0.5) * slab * 0.25;
          py += slab / 9;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
  }
  // Drifted sand, pale and soft, collecting along the joints.
  const drift = fbmField(size, size, 63, 5, 4);
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const k = Math.max(0, drift[i] - 0.58) * 2.2;
    img.data[i * 4] += (196 - img.data[i * 4]) * k;
    img.data[i * 4 + 1] += (160 - img.data[i * 4 + 1]) * k;
    img.data[i * 4 + 2] += (112 - img.data[i * 4 + 2]) * k;
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, { repeat: true });
}

/** Tomb ceiling: the night sky of Nut, gold five-armed stars on lapis. One tile = 4 m. */
export function starCeilingTexture(size: number) {
  const { c, ctx } = canvas(size, size);
  paintField(ctx, size, size, 71, hex("#0e1a42"), hex("#22377a"), { cells: 5, stain: 0.35, grain: 10 });
  const rand = rng(5);
  const step = size / 6;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = (col + (row % 2) * 0.5 + 0.25) * step;
      const y = (row + 0.5) * step;
      const r = step * 0.22;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * 0.3 - 0.15);
      ctx.strokeStyle = rand() < 0.2 ? "#a88634" : "#d9ae48";
      ctx.lineWidth = r * 0.28;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  weather(ctx, size, size, 72, 0.25);
  return finish(c, { repeat: true });
}

/* ------------------------------------------------------- props and sky */

/** Soft radial falloff: halos, the sun's glow. */
export function glowTexture() {
  const { c, ctx } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,0.55)");
  g.addColorStop(0.55, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finish(c, { srgb: false });
}

/** A date-palm frond: rib and drooping leaflets, alpha-cut. Base at the bottom. */
export function frondTexture() {
  const { c, ctx } = canvas(64, 256);
  const rand = rng(81);
  ctx.lineCap = "round";
  for (let y = 250; y > 8; y -= 4.5) {
    const t = 1 - y / 256;
    const len = 30 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + 4;
    for (const side of [-1, 1]) {
      const g = 70 + rand() * 40;
      ctx.strokeStyle = `rgb(${g * 0.55},${g},${g * 0.4})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(32, y);
      ctx.quadraticCurveTo(32 + side * len * 0.6, y - 6, 32 + side * len, y + 6 + len * 0.25);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgb(120,110,60)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 256);
  ctx.lineTo(32, 4);
  ctx.stroke();
  return finish(c);
}

/** The moon: grey maria on a pale disc with limb darkening. */
export function moonTexture() {
  const size = 256;
  const { c, ctx } = canvas(size, size);
  const f = fbmField(size, size, 91, 4, 5, 0.55);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / (size / 2);
      const dy = (y - size / 2) / (size / 2);
      const r = Math.hypot(dx, dy);
      const i = y * size + x;
      if (r > 1) {
        img.data.set([0, 0, 0, 0], i * 4);
        continue;
      }
      const limb = 0.72 + 0.28 * Math.sqrt(1 - r * r);
      const mare = f[i] > 0.56 ? 0.72 : 1;
      const v = 238 * limb * mare;
      img.data.set([v, v * 0.97, v * 0.9, 255 * Math.min(1, (1 - r) * 40)], i * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(c);
}

/**
 * Sky features as an equirectangular map: R = the Milky Way's glow, G = high
 * cirrus near the horizon, B = the dark dust lane along the galaxy's spine.
 */
export function skyTexture(w: number) {
  const h = w / 2;
  const { c, ctx } = canvas(w, h);
  const detail = fbmField(w, h, 101, 10, 5, 0.6);
  const lane = fbmField(w, h, 103, 14, 4, 0.55);
  const cloud = fbmField(w, h, 107, 6, 5, 0.6);
  // The galactic plane: a great circle rising from the right horizon, over the
  // temple and up through the moon's side of the hero sky.
  const n = new THREE.Vector3(0.405, 0.685, 0.2).normalize();
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const cy = Math.cos(lat);
    const sy = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w - 0.5) * Math.PI * 2;
      const dx = cy * Math.sin(lon);
      const dz = -cy * Math.cos(lon);
      const d = dx * n.x + sy * n.y + dz * n.z;
      const i = y * w + x;
      const band = Math.exp(-(d * d) / 0.018) * (0.45 + detail[i] * 0.9);
      const dust = Math.exp(-(d * d) / 0.0016) * Math.max(0, lane[i] - 0.35) * 2;
      // Cirrus: thin, stretched, only a little above the horizon.
      const alt = sy;
      const cirrus = Math.max(0, cloud[i] - 0.52) * 3 * Math.exp(-((alt - 0.12) ** 2) / 0.006);
      img.data.set([Math.min(255, band * 255), Math.min(255, cirrus * 255), Math.min(255, dust * 255), 255], i * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = finish(c, { srgb: false });
  tex.wrapS = THREE.RepeatWrapping;
  // No mipmaps: the longitude wrap would otherwise pick a tiny mip and draw a seam.
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** The feather of Ma'at: a tall plume, curled at the tip. Alpha-cut. */
export function featherTexture() {
  const { c, ctx } = canvas(128, 512);
  ctx.translate(64, 500);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-40, -120, -46, -330, -10, -470);
  ctx.quadraticCurveTo(14, -500, 30, -462);
  ctx.bezierCurveTo(40, -330, 34, -120, 0, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-40, 0, 40, 0);
  g.addColorStop(0, "#e9dfc3");
  g.addColorStop(0.5, "#fff8e6");
  g.addColorStop(1, "#d8cba6");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(120,96,60,0.35)";
  ctx.lineWidth = 1.5;
  for (let y = -30; y > -450; y -= 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(-30, y - 22);
    ctx.moveTo(0, y);
    ctx.lineTo(28, y - 22);
    ctx.stroke();
  }
  ctx.strokeStyle = "#c99a2e";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(2, -260, 6, -470);
  ctx.stroke();
  return finish(c);
}

/** A gate's name plate: its numeral in gold on dark stone. */
export function numeralTexture(numeral: string) {
  const { c, ctx } = canvas(256, 128);
  ctx.fillStyle = "#1d150d";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "rgba(212,167,58,0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = "#e2b84c";
  ctx.font = `600 76px ${fonts().display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(numeral, 128, 70);
  return finish(c);
}

/** The winged sun disc over every temple door. Alpha-cut gold on transparent. */
export function wingedSunTexture() {
  const { c, ctx } = canvas(1024, 192);
  ctx.translate(512, 96);
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const reach = 470 - layer * 70;
      const lift = 34 - layer * 14;
      ctx.moveTo(side * 70, -lift + layer * 18);
      ctx.quadraticCurveTo(side * reach * 0.6, -lift - 26 + layer * 22, side * reach, -lift + 10 + layer * 18);
      ctx.lineTo(side * (reach - 30), 6 + layer * 20);
      ctx.quadraticCurveTo(side * reach * 0.5, 12 + layer * 20, side * 70, 22 + layer * 12);
      ctx.closePath();
      ctx.fillStyle = layer === 1 ? "#2f5f93" : layer === 2 ? "#9a3b24" : "#d4a73a";
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 4, 62, 0, Math.PI * 2);
  ctx.fillStyle = "#e5ba4e";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#a87d22";
  ctx.stroke();
  return finish(c);
}
