"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/gsap";
import { fillTarget, lastStepTime, loadedFraction, markLoaded, markPreloaderGone, subscribeLoading, timeToLeave } from "@/lib/loading";
import { LOGO_NAME_SHARE, LogoPicture } from "@/components/brand/LogoPicture";
import { createSandLogo, type SandLogo } from "./sand";

const FADE_MS = 400;

type Phase = "loading" | "leaving" | "gone";

/**
 * The screen the page opens on: a plain umber field with the bronze logo where the hero sets it
 * (`.hero-logo-slot`), an empty mould at first, filling with sand streaming in from every side
 * as the world loads (lib/loading: the photos, the stone, the statues, the first live frame and
 * then every model behind the hero). When all is in, the sand settles into the bronze and the
 * field fades off the live temple, drawn beneath it all along: the logo stays on as the hero's.
 * If the page opened scrolled down, away from the hero, the logo blows away as sand instead.
 * Reduced motion: the sand appears in place, with no grains in flight.
 * Without JS it never shows (globals.css: .js .preloader).
 */
export function Preloader() {
  const still = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("loading");
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sand = useRef<SandLogo | null>(null);

  // What has loaded, and when to let go.
  useEffect(() => {
    void document.fonts.ready.then(() => markLoaded("fonts"));
    const update = () => {
      const now = performance.now();
      sand.current?.setTarget(fillTarget(loadedFraction(), now - lastStepTime()));
      if (timeToLeave(now)) setPhase((p) => (p === "loading" ? "leaving" : p));
    };
    const off = subscribeLoading(update);
    update();
    // The creep, and the caps, move on with time alone.
    const id = window.setInterval(update, 200);
    return () => {
      off();
      window.clearInterval(id);
    };
  }, []);

  // The sand, once the logo has decoded (until then the empty mould shows on its own).
  useEffect(() => {
    const cv = canvas.current;
    const el = box.current;
    const img = logo.current;
    if (!cv || !el || !img) return;
    let alive = true;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const start = () => {
      if (!alive || sand.current || !img.naturalWidth) return;
      try {
        sand.current = createSandLogo(cv, el, img, {
          still,
          flying: coarse ? 300 : 600,
          grains: coarse ? 4500 : 9000,
          nameShare: LOGO_NAME_SHARE,
        });
        sand.current.setTarget(fillTarget(loadedFraction(), performance.now() - lastStepTime()));
        root.current?.setAttribute("data-sand", "");
      } catch {
        // No 2D canvas: the mould stays, and the preloader fades when it leaves.
      }
    };
    if (img.complete) start();
    else void img.decode().then(start, () => undefined);
    img.addEventListener("load", start);
    const resize = () => sand.current?.resize();
    window.addEventListener("resize", resize);
    return () => {
      alive = false;
      img.removeEventListener("load", start);
      window.removeEventListener("resize", resize);
      sand.current?.dispose();
      sand.current = null;
    };
  }, [still]);

  // Leaving: the page's held work starts, and the logo becomes the hero's (or blows away).
  useEffect(() => {
    if (phase !== "leaving") return;
    markPreloaderGone();
    const el = root.current;
    // Not shown at all (the head script judged it too late, or the CSS cap hid it) → straight to gone.
    const hidden = !el || el.getClientRects().length === 0 || getComputedStyle(el).visibility === "hidden";
    const engine = sand.current;
    if (hidden || !engine) {
      const t = window.setTimeout(() => setPhase("gone"), hidden ? 0 : FADE_MS);
      return () => window.clearTimeout(t);
    }
    engine.leave(
      heroLogoUnder(box.current) ? "stay" : "blow",
      () => el?.setAttribute("data-revealing", ""),
      () => setPhase("gone"),
    );
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div
      ref={root}
      aria-hidden
      className="preloader fixed inset-0 z-[60]"
      data-phase={phase}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      <div className="preloader-veil absolute inset-0" />
      <div className="hero-logo-slot">
        <div ref={box} className="hero-logo-box">
          <LogoPicture alt="" imgRef={logo} className="preloader-mould" />
        </div>
      </div>
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}

/** Whether the hero's logo lies exactly under the preloader's (the page is at its top), so it can stay. */
function heroLogoUnder(box: HTMLElement | null): boolean {
  const hero = document.querySelector("#splash-lockup img")?.getBoundingClientRect();
  const own = box?.getBoundingClientRect();
  if (!hero || !own) return false;
  return Math.abs(hero.left - own.left) < 2 && Math.abs(hero.top - own.top) < 2 && Math.abs(hero.width - own.width) < 2;
}
