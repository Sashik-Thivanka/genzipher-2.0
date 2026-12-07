"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/gsap";
import { fitInk, type InkMetrics } from "@/lib/ink";
import { transliterate } from "@/lib/glyphs";
import { loadedFraction, markLoaded, markPreloaderGone, PRELOADER_CAP_MS, signsShown, subscribeLoading } from "@/lib/loading";

const WORD = "GENZIPHER";
/** One sign per letter, so each sign decodes into exactly its own letter. */
const CELLS = Array.from(WORD, (letter) => ({ letter, sign: transliterate(letter) }));
const CRUMBLE_MS = 900;
const FADE_MS = 300;
const GRAINS = 3000;

type Phase = "loading" | "leaving" | "gone";
type Fit = { scale: number; dy: number };

/** A glyph's ink and font metrics at `px`, by canvas. */
function measure(ctx: CanvasRenderingContext2D, text: string, family: string, px: number): InkMetrics {
  ctx.font = `${px}px ${family}`;
  const m = ctx.measureText(text);
  return {
    fontAscent: m.fontBoundingBoxAscent ?? px * 0.8,
    fontDescent: m.fontBoundingBoxDescent ?? px * 0.2,
    inkAscent: m.actualBoundingBoxAscent,
    inkDescent: m.actualBoundingBoxDescent,
    inkWidth: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
  };
}

/**
 * Line the cartouche up by its ink: every letter centred in its cell, and
 * every sign centred, as tall as the capitals and no wider than its cell
 * (hieroglyphs range from low and wide to tall through the baseline).
 */
function fitCells(el: HTMLElement): { sign: Fit; letter: Fit }[] {
  const ctx = document.createElement("canvas").getContext("2d");
  const cells = Array.from(el.querySelectorAll<HTMLElement>("[data-cell]"));
  if (!ctx || !cells.length) return [];
  const px = parseFloat(getComputedStyle(el).fontSize);
  const letterFamily = getComputedStyle(cells[0].querySelector("[data-letter]")!).fontFamily;
  const signFamily = getComputedStyle(cells[0].querySelector("[data-sign]")!).fontFamily;
  const cap = measure(ctx, "H", letterFamily, px);
  const maxWidth = cells[0].getBoundingClientRect().width * 0.92;
  return CELLS.map(({ letter, sign }) => ({
    sign: fitInk(measure(ctx, sign, signFamily, px), { maxWidth, targetHeight: (cap.inkAscent + cap.inkDescent) * 1.1 }),
    letter: fitInk(measure(ctx, letter, letterFamily, px), { maxWidth }),
  }));
}

const placed = (f: Fit | undefined): CSSProperties | undefined => (f ? { transform: `translateY(${f.dy}px) scale(${f.scale})` } : undefined);

/**
 * The cartouche the page opens on: GENZIPHER spelled in hieroglyphs, each
 * sign turning into its Latin letter as another share of the world loads.
 * When everything is in (or after PRELOADER_CAP_MS, whichever is first) the
 * cartouche crumbles to sand and falls out of view while the umber layer
 * fades off the hero, which has been rendered beneath it all along.
 * Without JS it never shows (globals.css: .js .preloader).
 */
export function Preloader() {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const cartouche = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // The cartouche shows once its glyphs are measured in their real faces, so it never jumps into line.
  const [fits, setFits] = useState<{ sign: Fit; letter: Fit }[] | null>(null);

  useLayoutEffect(() => {
    const el = cartouche.current;
    if (!el) return;
    let alive = true;
    const fit = () => alive && setFits(fitCells(el));
    const sign = el.querySelector<HTMLElement>("[data-sign]");
    const letter = el.querySelector<HTMLElement>("[data-letter]");
    // A face that fails to load must not keep the cartouche hidden: measure whatever is there.
    const load = (node: HTMLElement | null, text: string) =>
      node
        ? document.fonts.load(`${getComputedStyle(node).fontSize} ${getComputedStyle(node).fontFamily}`, text).catch(() => undefined)
        : Promise.resolve();
    // Both faces in (or a second gone by: measure what there is, and again as faces arrive).
    void Promise.race([
      Promise.all([load(sign, CELLS.map((c) => c.sign).join("")), load(letter, WORD)]),
      new Promise((r) => setTimeout(r, 1000)),
    ]).then(fit);
    document.fonts.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      alive = false;
      document.fonts.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, []);

  useEffect(() => {
    void document.fonts.ready.then(() => markLoaded("fonts"));
    let timer = 0;
    let tick = 0;
    const finish = () => {
      window.clearTimeout(timer);
      window.clearInterval(tick);
      setShown(CELLS.length);
      setPhase((p) => (p === "loading" ? "leaving" : p));
    };
    const update = () => {
      const f = loadedFraction();
      // Never backwards: a step landing after the cap must not re-hide letters.
      setShown((s) => Math.max(s, signsShown(f, CELLS.length, performance.now())));
      if (f >= 1) finish();
    };
    const off = subscribeLoading(update);
    update();
    // A slow step still moves the cartouche on, a sign at a time.
    tick = window.setInterval(update, 300);
    timer = window.setTimeout(finish, Math.max(0, PRELOADER_CAP_MS - performance.now()));
    return () => {
      off();
      window.clearInterval(tick);
      window.clearTimeout(timer);
    };
  }, []);

  // Leaving: the hero's entrance starts, and the cartouche goes (to sand, or a fade).
  useEffect(() => {
    if (phase !== "leaving") return;
    markPreloaderGone();
    // Not shown at all (no layout: the head script judged it too late) → straight to gone.
    const el = cartouche.current;
    const cv = canvas.current;
    const hidden = !el || el.getClientRects().length === 0;
    if (still || hidden || !cv) {
      const t = window.setTimeout(() => setPhase("gone"), still && !hidden ? FADE_MS : 0);
      return () => window.clearTimeout(t);
    }
    return crumble(el, cv, () => setPhase("gone"));
  }, [phase, still]);

  if (phase === "gone") return null;
  return (
    <div
      aria-hidden
      className="preloader fixed inset-0 z-[60] items-center justify-center"
      data-phase={phase}
      data-still={still || undefined}
      style={{ transitionDuration: `${still ? FADE_MS : CRUMBLE_MS}ms` }}
    >
      <div className="preloader-veil absolute inset-0 bg-night" />
      <div
        ref={cartouche}
        data-cartouche
        className="relative flex items-center rounded-full border-2 border-honour/70 px-[0.9em] py-[0.5em] text-[clamp(1.5rem,6vw,3.25rem)] leading-none text-honour opacity-0 transition-opacity duration-300 data-fitted:opacity-100"
        data-fitted={fits ? "" : undefined}
      >
        {CELLS.map(({ letter, sign }, i) => (
          <span key={i} data-cell className="grid h-[1em] w-[1.05em] place-items-center [grid-template-areas:'cell']">
            <span
              data-sign
              className="block font-glyph leading-none transition-opacity duration-300 [grid-area:cell] [-webkit-text-stroke:0.03em_currentColor]"
              style={{ opacity: i < shown ? 0 : 1, ...placed(fits?.[i].sign) }}
            >
              {sign}
            </span>
            <span
              data-letter
              className="block font-display leading-none transition-opacity duration-300 [grid-area:cell]"
              style={{ opacity: i < shown ? 1 : 0, ...placed(fits?.[i].letter) }}
            >
              {letter}
            </span>
          </span>
        ))}
        {/* The cartouche's tie: a bar against its right end, a little taller than the ring's curve. */}
        <span data-tie className="absolute top-[6%] -right-[4px] bottom-[6%] w-[2px] bg-honour/70" />
      </div>
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}

/**
 * Draw the cartouche (its ring and letters) to a canvas, hide the real one,
 * and let ~3 000 grains sampled from the drawing fall out of view. Returns a
 * cancel.
 */
function crumble(el: HTMLElement, cv: HTMLCanvasElement, done: () => void): () => void {
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  if (!ctx) {
    done();
    return () => {};
  }
  // The drawing (ring, tie and letters where the page laid them out) is made on a small CPU-side
  // canvas: its pixels are read back to place the grains, and reading back from the GPU-backed
  // canvas would stall the reveal's first frames. It is then copied onto the visible canvas.
  const box = el.getBoundingClientRect();
  const x0 = Math.max(0, Math.floor(box.left - 4));
  const y0 = Math.max(0, Math.floor(box.top - 4));
  const w = Math.max(1, Math.min(W - x0, Math.ceil(box.width + 16)));
  const h = Math.max(1, Math.min(H - y0, Math.ceil(box.height + 8)));
  const sample = document.createElement("canvas");
  sample.width = w;
  sample.height = h;
  const sctx = sample.getContext("2d", { willReadFrequently: true })!;
  sctx.translate(-x0, -y0);
  const style = getComputedStyle(el);
  ctx.fillStyle = sctx.strokeStyle = sctx.fillStyle = style.color;
  sctx.lineWidth = 2;
  sctx.beginPath();
  sctx.roundRect(box.left + 1, box.top + 1, box.width - 2, box.height - 2, box.height / 2);
  sctx.stroke();
  const tie = el.querySelector<HTMLElement>("[data-tie]")?.getBoundingClientRect();
  if (tie) sctx.fillRect(tie.left, tie.top, tie.width, tie.height);
  sctx.textAlign = "center";
  sctx.textBaseline = "alphabetic";
  for (const letter of el.querySelectorAll<HTMLElement>("[data-letter]")) {
    // The box as placed (fitCells moved it to centre the ink); its baseline sits (ascent − descent) / 2 below its centre.
    const r = letter.getBoundingClientRect();
    const ls = getComputedStyle(letter);
    // Firefox leaves the `font` shorthand empty; build it from its parts.
    sctx.font = ls.font || `${ls.fontStyle} ${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
    const m = sctx.measureText(letter.textContent ?? "");
    const base = r.top + r.height / 2 + ((m.fontBoundingBoxAscent ?? 0) - (m.fontBoundingBoxDescent ?? 0)) / 2;
    sctx.fillText(letter.textContent ?? "", r.left + r.width / 2, base);
  }
  ctx.drawImage(sample, x0, y0);
  // Grains: random inked pixels.
  const data = sctx.getImageData(0, 0, w, h).data;
  const inked: number[] = [];
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 80) inked.push(i);
  el.style.visibility = "hidden";
  const n = Math.min(GRAINS, inked.length);
  const px = new Float32Array(n);
  const py = new Float32Array(n);
  const vx = new Float32Array(n);
  const vy = new Float32Array(n);
  const delay = new Float32Array(n);
  for (let g = 0; g < n; g++) {
    const i = inked[Math.floor(Math.random() * inked.length)];
    px[g] = x0 + (i % w);
    py[g] = y0 + Math.floor(i / w);
    vx[g] = (Math.random() - 0.5) * 90;
    vy[g] = -Math.random() * 60;
    // Left to right, as the letters decoded, with a little scatter.
    delay[g] = ((px[g] - box.left) / box.width) * 0.35 + Math.random() * 0.12;
  }
  const fall = H - box.top + 40;
  const start = performance.now();
  let frame = 0;
  // Grains are drawn in a few alpha steps, one path each: far cheaper than one fill per grain.
  const ALPHA_STEPS = 6;
  const paths = Array.from({ length: ALPHA_STEPS }, () => new Path2D());
  const tick = (now: number) => {
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (let k = 0; k < ALPHA_STEPS; k++) paths[k] = new Path2D();
    for (let g = 0; g < n; g++) {
      const s = Math.max(0, t - delay[g] * (CRUMBLE_MS / 1000));
      // Gravity strong enough that the last grains clear the screen in time.
      const y = py[g] + vy[g] * s + 0.5 * fall * 5.5 * s * s;
      const x = px[g] + vx[g] * s;
      // Each grain is gone by the end, however late it left.
      const alpha = Math.max(0, 1 - s / (CRUMBLE_MS / 1000 - delay[g] * (CRUMBLE_MS / 1000)));
      if (alpha <= 0) continue;
      paths[Math.min(ALPHA_STEPS - 1, Math.floor(alpha * ALPHA_STEPS))].rect(x, y, 1.6, 1.6);
    }
    for (let k = 0; k < ALPHA_STEPS; k++) {
      ctx.globalAlpha = (k + 0.5) / ALPHA_STEPS;
      ctx.fill(paths[k]);
    }
    ctx.globalAlpha = 1;
    if (now - start < CRUMBLE_MS) frame = requestAnimationFrame(tick);
    else done();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
