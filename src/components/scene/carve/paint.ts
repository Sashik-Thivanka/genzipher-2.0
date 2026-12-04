import * as THREE from "three";
import { rng } from "@/lib/random";
import { fonts } from "../textures";
import type { CarvedLayout, CarveFont, CarveStyle, Face, Measure } from "./layout";

/**
 * Paints a laid-out carving: an incised height map (a V-cut: deepest along
 * each stroke's middle, rising to the stone at its edges), a colour map
 * (weathered stone with pigment left in the letters), and grains sampled
 * from the letters for the sand they crumble into.
 */
export type Carving = {
  color: THREE.CanvasTexture;
  /** Bump map: white is the stone's face, darker is deeper. */
  height: THREE.CanvasTexture;
  /** xy pairs in face metres from the top-left corner, each on a letter. */
  grains: Float32Array;
};

/**
 * Pigment left in the letters: dark ochre for copy, gilt for emphasis and the
 * next milestone. Gilt on pale stone has little contrast of its own, so gilded
 * letters keep a dark rim, the shadowed wall of the cut, round a bright fill.
 */
const PIGMENT: Record<CarveStyle, { color: string; alpha: number; rim?: string }> = {
  heading: { color: "#3e2410", alpha: 0.94 },
  body: { color: "#36210f", alpha: 0.92 },
  bold: { color: "#c3902c", alpha: 1, rim: "#3a1f0a" },
  label: { color: "#4a2e18", alpha: 0.9 },
  next: { color: "#c3902c", alpha: 1, rim: "#3a1f0a" },
};
/** A gilded letter's rim, as a share of its size. */
const RIM = 0.07;
/** The stone's own colour, under the photograph's grain. */
const STONE = "#e2cda6";
/** Metres of stone per tile of the photographed texture. */
const PHOTO_TILE = 2.2;
const MAX_CANVAS = 2048;

export function fontCss(font: CarveFont, px: number) {
  const f = fonts();
  if (font === "display") return `400 ${px}px ${f.display}`;
  return `${font === "bold" ? 700 : 400} ${px}px ${f.body}`;
}

/** Measures with the page's real fonts (load them first: loadTextureFonts). */
export function canvasMeasure(): Measure {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const cache = new Map<string, number>();
  return (text, font, size) => {
    const key = `${font}|${text}`;
    let w = cache.get(key);
    if (w === undefined) {
      ctx.font = fontCss(font, 100);
      w = ctx.measureText(text).width / 100;
      cache.set(key, w);
    }
    return w * size;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}

function texture(c: HTMLCanvasElement, srgb: boolean) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function* paintCarving(
  layout: CarvedLayout,
  face: Face,
  texelsPerM: number,
  base: CanvasImageSource | null,
  grainCount: number,
): Generator<void, Carving, void> {
  const k = Math.min(texelsPerM, MAX_CANVAS / face.w, MAX_CANVAS / face.h);
  const W = Math.max(1, Math.round(face.w * k));
  const H = Math.max(1, Math.round(face.h * k));

  const write = (ctx: CanvasRenderingContext2D, style: (s: CarveStyle) => string | null, rim?: (s: CarveStyle) => string | null) => {
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
    for (const r of layout.runs) {
      const fill = style(r.style);
      if (!fill) continue;
      ctx.font = fontCss(r.font, r.size * k);
      ctx.letterSpacing = `${r.tracking * k}px`;
      const edge = rim?.(r.style);
      if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = r.size * k * RIM;
        ctx.strokeText(r.text, r.x * k, r.y * k);
      }
      ctx.fillStyle = fill;
      ctx.fillText(r.text, r.x * k, r.y * k);
    }
  };

  // The letters, as a mask.
  const mask = canvas(W, H);
  write(mask.ctx, () => "#000");
  yield;

  // Height: the mask blurred gives a V across each stroke; outside the letters the stone stays flat.
  const height = canvas(W, H);
  const hc = height.ctx;
  hc.fillStyle = "#fff";
  hc.fillRect(0, 0, W, H);
  hc.filter = `blur(${Math.max(1, layout.bodySize * k * 0.06).toFixed(2)}px)`;
  hc.drawImage(mask.c, 0, 0);
  hc.filter = "none";
  const outside = canvas(W, H);
  outside.ctx.fillStyle = "#fff";
  outside.ctx.fillRect(0, 0, W, H);
  outside.ctx.globalCompositeOperation = "destination-out";
  outside.ctx.drawImage(mask.c, 0, 0);
  hc.drawImage(outside.c, 0, 0);
  yield;

  // Colour: stone, the photograph's grain, then pigment in the letters.
  const color = canvas(W, H);
  const cc = color.ctx;
  cc.fillStyle = STONE;
  cc.fillRect(0, 0, W, H);
  if (base) {
    const tile = PHOTO_TILE * k;
    cc.globalCompositeOperation = "multiply";
    for (let y = 0; y < H; y += tile) for (let x = 0; x < W; x += tile) cc.drawImage(base, x, y, tile, tile);
    cc.globalCompositeOperation = "source-over";
  }
  // Pigment, style by style so each keeps its own alpha.
  for (const style of Object.keys(PIGMENT) as CarveStyle[]) {
    const p = PIGMENT[style];
    if (!layout.runs.some((r) => r.style === style)) continue;
    cc.globalAlpha = p.alpha;
    write(cc, (s) => (s === style ? p.color : null), (s) => (s === style ? (p.rim ?? null) : null));
  }
  cc.globalAlpha = 1;
  yield;

  // Grains: random points on the letters, read from a quarter-size copy of the mask.
  const grains = new Float32Array(grainCount * 2);
  if (grainCount > 0) {
    const sw = Math.max(1, Math.round(W / 4));
    const sh = Math.max(1, Math.round(H / 4));
    const small = canvas(sw, sh);
    small.ctx.drawImage(mask.c, 0, 0, sw, sh);
    const alpha = small.ctx.getImageData(0, 0, sw, sh).data;
    const on: number[] = [];
    for (let i = 0; i < sw * sh; i++) if (alpha[i * 4 + 3] > 96) on.push(i);
    const rand = rng(W * 7919 + H);
    for (let g = 0; g < grainCount; g++) {
      const i = on.length ? on[Math.floor(rand() * on.length)] : Math.floor(rand() * sw * sh);
      grains[g * 2] = (((i % sw) + rand()) / sw) * face.w;
      grains[g * 2 + 1] = ((Math.floor(i / sw) + rand()) / sh) * face.h;
    }
  }

  return { color: texture(color.c, true), height: texture(height.c, false), grains };
}
