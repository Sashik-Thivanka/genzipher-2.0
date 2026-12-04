"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/gsap";
import { transliterate } from "@/lib/glyphs";
import { loadedFraction, markLoaded, markPreloaderGone, PRELOADER_CAP_MS, signsShown, subscribeLoading } from "@/lib/loading";

const WORD = "GENZIPHER";
/** One sign per letter, so each sign decodes into exactly its own letter. */
const CELLS = Array.from(WORD, (letter) => ({ letter, sign: transliterate(letter) }));
const CRUMBLE_MS = 900;
const FADE_MS = 300;
const GRAINS = 3000;

type Phase = "loading" | "leaving" | "gone";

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

  useEffect(() => {
    void document.fonts.ready.then(() => markLoaded("fonts"));
    let timer = 0;
    const finish = () => {
      window.clearTimeout(timer);
      setShown(CELLS.length);
      setPhase((p) => (p === "loading" ? "leaving" : p));
    };
    const update = () => {
      const f = loadedFraction();
      // Never backwards: a step landing after the cap must not re-hide letters.
      setShown((s) => Math.max(s, signsShown(f, CELLS.length)));
      if (f >= 1) finish();
    };
    const off = subscribeLoading(update);
    update();
    timer = window.setTimeout(finish, Math.max(0, PRELOADER_CAP_MS - performance.now()));
    return () => {
      off();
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
        className="relative flex items-center rounded-full border-2 border-honour/70 py-[0.45em] pr-[1.1em] pl-[0.9em] text-[clamp(1.5rem,6vw,3.25rem)] leading-none text-honour"
      >
        {CELLS.map(({ letter, sign }, i) => (
          <span key={i} data-cell className="grid w-[1.05em] place-items-center [grid-template-areas:'cell']">
            <span
              className="font-glyph transition-opacity duration-300 [grid-area:cell]"
              style={{ opacity: i < shown ? 0 : 1 }}
            >
              {sign}
            </span>
            <span
              data-letter
              className="font-display transition-opacity duration-300 [grid-area:cell]"
              style={{ opacity: i < shown ? 1 : 0 }}
            >
              {letter}
            </span>
          </span>
        ))}
        {/* The cartouche's tie: a bar across its right end. */}
        <span className="absolute top-[12%] -right-[0.18em] bottom-[12%] w-[2px] bg-honour/70" />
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
  // The drawing: ring, tie and letters where the page laid them out.
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  ctx.strokeStyle = ctx.fillStyle = style.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(box.left + 1, box.top + 1, box.width - 2, box.height - 2, box.height / 2);
  ctx.stroke();
  ctx.fillRect(box.right - 1 + parseFloat(style.fontSize) * 0.18 - 2, box.top + box.height * 0.12, 2, box.height * 0.76);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const letter of el.querySelectorAll<HTMLElement>("[data-letter]")) {
    const r = letter.getBoundingClientRect();
    const ls = getComputedStyle(letter);
    // Firefox leaves the `font` shorthand empty; build it from its parts.
    ctx.font = ls.font || `${ls.fontStyle} ${ls.fontWeight} ${ls.fontSize} ${ls.fontFamily}`;
    ctx.fillText(letter.textContent ?? "", r.left + r.width / 2, r.top + r.height / 2);
  }
  // Grains: random inked pixels, each keeping its colour.
  const x0 = Math.max(0, Math.floor(box.left - 4));
  const y0 = Math.max(0, Math.floor(box.top - 4));
  const w = Math.min(W - x0, Math.ceil(box.width + 8 + parseFloat(style.fontSize) * 0.2));
  const h = Math.min(H - y0, Math.ceil(box.height + 8));
  const data = ctx.getImageData(x0, y0, w, h).data;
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
  const tick = (now: number) => {
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (let g = 0; g < n; g++) {
      const s = Math.max(0, t - delay[g] * (CRUMBLE_MS / 1000));
      // Gravity strong enough that the last grains clear the screen in time.
      const y = py[g] + vy[g] * s + 0.5 * fall * 5.5 * s * s;
      const x = px[g] + vx[g] * s;
      // Each grain is gone by the end, however late it left.
      ctx.globalAlpha = Math.max(0, 1 - s / (CRUMBLE_MS / 1000 - delay[g] * (CRUMBLE_MS / 1000)));
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    if (now - start < CRUMBLE_MS) frame = requestAnimationFrame(tick);
    else done();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
