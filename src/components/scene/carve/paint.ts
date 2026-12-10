import * as THREE from "three";
import { fonts } from "../textures";
import { GOLD_LEAF, INK, PIGMENT, STONE } from "./ink";
import type { CarvedLayout, CarveFont, CarveStyle, Face, Measure, PlacedRun } from "./layout";
import { X_HEIGHT } from "./legibility";
import { containBox } from "./logo";

/**
 * Paints a laid-out carving: an incised height map (a V-cut: deepest along
 * each stroke's middle, rising to the stone at its edges), a colour map
 * (weathered stone with dark ink left in the letters).
 */
export type Carving = {
  color: THREE.CanvasTexture;
  /** Bump map, one channel: white is the stone's face, darker is deeper. Null where relief is off (low tier). */
  height: THREE.CanvasTexture | null;
};

/** Metres of stone per tile of the photographed texture. */
const PHOTO_TILE = 2.2;
const MAX_CANVAS = 2048;
/**
 * The next milestone's gold leaf, in the run's ems: a bar before its text, centred on the x-height,
 * inlaid in a cut whose dark edge (`edge`) lets it read where gold and lit stone are equally bright.
 */
const LEAF = { w: 0.6, h: 0.12, edge: 0.035 };

/** The incised line framing every inscription, in metres: `inset` from the face's edge, `width` wide. */
export const INCISED_BORDER = { inset: 0.06, width: 0.03 } as const;
/** How dark the border's groove reads in the colour map: a shadowed cut, lighter than the letters' ink. */
const GROOVE_ALPHA = 0.4;
/** A gilded logo's dark edge, as a share of the logo's height: the cut it is inlaid in, which lets it read on the stone. */
const GILT_EDGE = 0.022;

/**
 * A logo for the carving. `gold`: inlaid gold leaf in a dark-edged cut (the title partner and the pair below
 * it); otherwise cut and inked like the letters. Either way only its shape counts: it is drawn as a silhouette.
 */
export type CarveLogo = { image: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number }; gold: boolean };

/** The logo's silhouette in `color`, `w` × `h` px. */
function silhouette(logo: CarveLogo, w: number, h: number, color: string) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(logo.image, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export function fontCss(font: CarveFont, px: number) {
  const f = fonts();
  if (font === "display") return `400 ${px}px ${f.display}`;
  return `${font === "bold" ? 700 : 400} ${px}px ${f.body}`;
}

let shared: Measure | null = null;
/**
 * The one measure every carving is laid out with, and their shots are fitted to (path.setFitMeasure):
 * the page's real fonts. Load them first (loadTextureFonts).
 */
export const fontMeasure = () => (shared ??= canvasMeasure());

/** Measures with the page's real fonts (load them first: loadTextureFonts). */
export function canvasMeasure(): Measure {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const cache = new Map<string, number>();
  ctx.textRendering = "geometricPrecision";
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

/**
 * Paint the laid-out runs at `k` pixels a metre, in `style`'s colour (null: leave the style out). Each run is held
 * to the width it was measured at: at small sizes a browser may snap glyph advances to whole pixels, and a bold
 * label would run over the space after it ("Duration:January").
 */
export function writeRuns(ctx: CanvasRenderingContext2D, runs: readonly PlacedRun[], k: number, style: (s: CarveStyle) => string | null) {
  ctx.textBaseline = "alphabetic";
  ctx.textRendering = "geometricPrecision";
  for (const r of runs) {
    const fill = style(r.style);
    if (!fill) continue;
    ctx.font = fontCss(r.font, r.size * k);
    ctx.letterSpacing = `${r.tracking * k}px`;
    ctx.fillStyle = fill;
    ctx.fillText(r.text, (r.x + (r.lead ?? 0)) * k, r.y * k, r.width * k);
  }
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
  // A height map needs one channel: a fifth of the colour map's memory.
  if (!srgb) tex.format = THREE.RedFormat;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function* paintCarving(
  layout: CarvedLayout,
  face: Face,
  texelsPerM: number,
  base: CanvasImageSource | null,
  relief = true,
  logo: CarveLogo | null = null,
): Generator<void, Carving, void> {
  const k = Math.min(texelsPerM, MAX_CANVAS / face.w, MAX_CANVAS / face.h);
  const W = Math.max(1, Math.round(face.w * k));
  const H = Math.max(1, Math.round(face.h * k));

  const write = (ctx: CanvasRenderingContext2D, style: (s: CarveStyle) => string | null) => writeRuns(ctx, layout.runs, k, style);

  // The incised border, between the face's edge and its text (the pad always leaves room for it).
  const border = (ctx: CanvasRenderingContext2D) => {
    const { inset, width } = INCISED_BORDER;
    const at = (inset + width / 2) * k;
    ctx.lineWidth = width * k;
    ctx.strokeRect(at, at, W - 2 * at, H - 2 * at);
  };

  // The logo's place in pixels, keeping its proportions inside the room the layout left for it.
  const nw = logo?.image.naturalWidth || 1;
  const nh = logo?.image.naturalHeight || 1;
  const at = logo && layout.logo ? containBox(layout.logo, nw / nh) : null;
  const logoPx = at && { x: at.x * k, y: at.y * k, w: at.w * k, h: at.h * k };

  // The letters and the border, as a mask: both are cut, so both get the V in the height map. A carved
  // logo is cut too; a gilded one is inlaid flush.
  const mask = canvas(W, H);
  write(mask.ctx, () => "#000");
  mask.ctx.strokeStyle = "#000";
  border(mask.ctx);
  if (logo && logoPx && !logo.gold) mask.ctx.drawImage(silhouette(logo, logoPx.w, logoPx.h, "#000"), logoPx.x, logoPx.y);
  yield;

  // Height: the mask blurred gives a V across each stroke; outside the letters the stone stays flat.
  // A narrow blur keeps the letters' edges crisp. The low tier has no relief, so no height map.
  let height: HTMLCanvasElement | null = null;
  if (relief) {
    const hm = canvas(W, H);
    const hc = hm.ctx;
    hc.fillStyle = "#fff";
    hc.fillRect(0, 0, W, H);
    hc.filter = `blur(${Math.max(1, layout.bodySize * k * 0.03).toFixed(2)}px)`;
    hc.drawImage(mask.c, 0, 0);
    hc.filter = "none";
    const outside = canvas(W, H);
    outside.ctx.fillStyle = "#fff";
    outside.ctx.fillRect(0, 0, W, H);
    outside.ctx.globalCompositeOperation = "destination-out";
    outside.ctx.drawImage(mask.c, 0, 0);
    hc.drawImage(outside.c, 0, 0);
    height = hm.c;
    yield;
  }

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
  // The border's groove: a shadowed cut, under the letters' ink.
  cc.strokeStyle = INK;
  cc.globalAlpha = GROOVE_ALPHA;
  border(cc);
  cc.globalAlpha = 1;
  // Ink, style by style so each keeps its own alpha.
  for (const style of Object.keys(PIGMENT) as CarveStyle[]) {
    const p = PIGMENT[style];
    if (!layout.runs.some((r) => r.style === style)) continue;
    cc.globalAlpha = p.alpha;
    write(cc, (s) => (s === style ? p.color : null));
  }
  cc.globalAlpha = 1;
  // The logo: ink in its cut, or gold leaf inside a dark edge (the cut it is laid in).
  if (logo && logoPx) {
    if (logo.gold) {
      const edge = silhouette(logo, logoPx.w, logoPx.h, PIGMENT.next.color);
      const e = Math.max(1, GILT_EDGE * logoPx.h);
      for (let a = 0; a < 8; a++) cc.drawImage(edge, logoPx.x + Math.cos((a * Math.PI) / 4) * e, logoPx.y + Math.sin((a * Math.PI) / 4) * e);
      cc.drawImage(silhouette(logo, logoPx.w, logoPx.h, GOLD_LEAF), logoPx.x, logoPx.y);
    } else {
      cc.globalAlpha = PIGMENT.body.alpha;
      cc.drawImage(silhouette(logo, logoPx.w, logoPx.h, PIGMENT.body.color), logoPx.x, logoPx.y);
      cc.globalAlpha = 1;
    }
  }
  // Gold leaf inlaid before a marked run: never a letter, so not carved and never sand.
  for (const r of layout.runs) {
    if (!r.lead) continue;
    const [x, y, w, h, e] = [r.x, r.y - ((X_HEIGHT + LEAF.h) * r.size) / 2, LEAF.w * r.size, LEAF.h * r.size, LEAF.edge * r.size].map((v) => v * k);
    cc.fillStyle = PIGMENT.next.color;
    cc.fillRect(x - e, y - e, w + 2 * e, h + 2 * e);
    cc.fillStyle = GOLD_LEAF;
    cc.fillRect(x, y, w, h);
  }
  yield;

  return { color: texture(color.c, true), height: height && texture(height, false) };
}
