import * as THREE from "three";
import { rng } from "@/lib/random";

/**
 * Every texture in the temple is painted at runtime on a canvas: no image
 * downloads, and the hieroglyphs are real Unicode signs from the page's own
 * Noto font. Each painter is deterministic (seeded), so walls look the same
 * on every visit.
 */

const WALL_GLYPHS = Array.from(
  "𓀀𓀭𓁐𓂀𓂋𓂧𓃀𓃭𓄿𓅓𓅱𓆑𓆓𓆣𓇋𓇌𓇳𓈖𓉐𓉔𓊃𓊪𓋴𓋹𓌀𓍯𓍿𓎛𓎡𓎼𓏏𓏺𓐍𓊽𓆄𓄣𓇼𓂝𓌳𓍶",
);
const DEITIES = Array.from("𓁟𓁦𓃣𓁛𓁚𓆄𓋹𓁨𓊽𓆣");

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
  return { c, ctx: c.getContext("2d")! };
}

function finish(c: HTMLCanvasElement, opts: { repeat?: boolean; srgb?: boolean } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Speckle and grain so flat colour reads as stone. */
function stoneGrain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, amount: number) {
  for (let i = 0; i < amount; i++) {
    const s = rand() * 2.4 + 0.6;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,236,200,${rand() * 0.08})` : `rgba(40,24,10,${rand() * 0.12})`;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

/** One incised sign: a dark cut with a light lip below-right, like chisel work under a low light. */
function carve(ctx: CanvasRenderingContext2D, glyph: string, x: number, y: number, depth: number) {
  ctx.fillStyle = "rgba(255,232,190,0.30)";
  ctx.fillText(glyph, x + depth, y + depth);
  ctx.fillStyle = "rgba(48,28,12,0.62)";
  ctx.fillText(glyph, x, y);
}

/**
 * Sandstone wall carved with registers of hieroglyph columns. Used as both
 * colour and bump map (dark cuts read as depth). One tile = 8 m.
 */
export function reliefTexture(size: number, variant: "wall" | "frieze" = "wall") {
  const { c, ctx } = canvas(size, size);
  const rand = rng(variant === "wall" ? 7 : 11);
  const s = size / 1024;

  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, "#b89463");
  base.addColorStop(1, "#a7814f");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  stoneGrain(ctx, size, size, rand, 9000 * s * s);

  // Masonry courses: faint horizontal joints every metre.
  ctx.fillStyle = "rgba(60,38,18,0.22)";
  for (let y = 0; y < size; y += 128 * s) ctx.fillRect(0, y, size, 2 * s);

  const font = fonts().glyph;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const registers = variant === "frieze" ? 2 : 4;
  const band = size / registers;
  for (let r = 0; r < registers; r++) {
    const top = r * band;
    // Register lines: a cut and its lit lip.
    ctx.fillStyle = "rgba(48,28,12,0.55)";
    ctx.fillRect(0, top + 6 * s, size, 3 * s);
    ctx.fillStyle = "rgba(255,232,190,0.25)";
    ctx.fillRect(0, top + 9 * s, size, 2 * s);

    if (variant === "frieze" && r === 0) {
      // A procession of gods, large.
      ctx.font = `${190 * s}px ${font}`;
      const n = 4;
      for (let i = 0; i < n; i++) {
        const g = DEITIES[(rand() * DEITIES.length) | 0];
        carve(ctx, g, (i + 0.5) * (size / n), top + band * 0.55, 3 * s);
      }
      continue;
    }

    // Columns of signs, read top to bottom, divided by thin cut lines.
    const colW = 64 * s;
    const glyphSize = 44 * s;
    ctx.font = `${glyphSize}px ${font}`;
    for (let x = colW / 2; x < size; x += colW) {
      ctx.fillStyle = "rgba(48,28,12,0.22)";
      ctx.fillRect(x + colW / 2 - s, top + 14 * s, 1.5 * s, band - 18 * s);
      for (let y = top + 44 * s; y < top + band - 20 * s; y += glyphSize * 1.15) {
        if (rand() < 0.08) continue;
        carve(ctx, WALL_GLYPHS[(rand() * WALL_GLYPHS.length) | 0], x, y, 1.6 * s);
      }
    }
  }
  return finish(c, { repeat: true });
}

/** Tomb ceiling: the night sky of Nut, gold five-armed stars on lapis. One tile = 4 m. */
export function starCeilingTexture(size: number) {
  const { c, ctx } = canvas(size, size);
  const rand = rng(5);
  ctx.fillStyle = "#17285a";
  ctx.fillRect(0, 0, size, size);
  stoneGrain(ctx, size, size, rand, 2500 * (size / 512) ** 2);
  const step = size / 6;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = (col + (row % 2) * 0.5 + 0.25) * step;
      const y = (row + 0.5) * step;
      const r = step * 0.22;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * 0.3 - 0.15);
      ctx.strokeStyle = "#d9ae48";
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
  return finish(c, { repeat: true });
}

/** Floor slabs: dark worn stone with joints. One tile = 4 m. */
export function floorTexture(size: number) {
  const { c, ctx } = canvas(size, size);
  const rand = rng(3);
  ctx.fillStyle = "#3a2c1e";
  ctx.fillRect(0, 0, size, size);
  const slab = size / 2;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const l = 0.9 + rand() * 0.2;
      ctx.fillStyle = `rgba(${Math.round(70 * l)},${Math.round(54 * l)},${Math.round(36 * l)},0.55)`;
      ctx.fillRect(x * slab + 3, y * slab + 3, slab - 6, slab - 6);
    }
  }
  stoneGrain(ctx, size, size, rand, 4000 * (size / 512) ** 2);
  return finish(c, { repeat: true });
}

/** Soft radial falloff: flames, halos, the sun's glow. */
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

/** The feather of Ma'at: a tall plume, curled at the tip. Alpha-cut. */
export function featherTexture() {
  const { c, ctx } = canvas(128, 512);
  ctx.translate(64, 500);
  // Vane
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
  // Barbs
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
  // Rachis in gold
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
  ctx.fillStyle = "#d4a73a";
  // Wings: tapered layers of feathers either side of the disc.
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
      ctx.globalAlpha = 1 - layer * 0.22;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Uraei and disc
  ctx.beginPath();
  ctx.arc(0, 4, 62, 0, Math.PI * 2);
  ctx.fillStyle = "#e5ba4e";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#a87d22";
  ctx.stroke();
  return finish(c);
}
