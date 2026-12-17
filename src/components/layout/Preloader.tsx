"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/gsap";
import { fillTarget, lastStepTime, loadedFraction, markLoaded, markPreloaderGone, subscribeLoading, timeToLeave } from "@/lib/loading";
import { createSandLogo, type SandLogo } from "./sand";

const FADE_MS = 400;

type Phase = "loading" | "leaving" | "gone";

/** Unmount the canvas and its listeners together when the splash finishes. */
export function Preloader() {
  const [phase, setPhase] = useState<Phase>("loading");
  return phase === "gone" ? null : <ParticleSplash phase={phase} setPhase={setPhase} />;
}

function ParticleSplash({ phase, setPhase }: {
  phase: Phase;
  setPhase: React.Dispatch<React.SetStateAction<Phase>>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sand = useRef<SandLogo | null>(null);

  // What has loaded, and when to let go.
  useEffect(() => {
    if (phase !== "loading") return;
    void document.fonts.ready.then(() => markLoaded("fonts"));
    const update = () => {
      const now = performance.now();
      sand.current?.setTarget(fillTarget(loadedFraction(), now - lastStepTime()));
      if (timeToLeave(now)) setPhase((p) => (p === "loading" ? "leaving" : p));
    };
    const off = subscribeLoading(update);
    update();
    // The creep, and the caps, move on with time alone.
    const id = window.setInterval(update, 100);
    return () => {
      off();
      window.clearInterval(id);
    };
  }, [phase, setPhase]);

  // Sample the settled image directly. The fixed box supplies only its viewport coordinates.
  useEffect(() => {
    const cv = canvas.current;
    const el = box.current;
    const img = document.querySelector<HTMLImageElement>("#splash-lockup img");
    if (!cv || !el || !img || !el.getClientRects().length) return;
    const still = prefersReducedMotion();
    let alive = true;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const start = () => {
      if (!alive || sand.current || !img.naturalWidth || root.current?.dataset.phase !== "loading") return;
      try {
        sand.current = createSandLogo(cv, el, img, {
          still,
          flying: coarse ? 300 : 600,
          grains: coarse ? 4500 : 9000,
        });
        sand.current.setTarget(fillTarget(loadedFraction(), performance.now() - lastStepTime()));
        root.current?.setAttribute("data-sand", "");
      } catch {
        // A failed canvas falls back to the static image.
      }
    };
    if (img.complete) start();
    else void img.decode().then(start, () => undefined);
    img.addEventListener("load", start);
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => sand.current?.resize());
    };
    window.addEventListener("resize", resize);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      img.removeEventListener("load", start);
      window.removeEventListener("resize", resize);
      sand.current?.dispose();
      sand.current = null;
    };
  }, []);

  // Release the page as the grains settle into the splash image.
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
    const exit = splashLogoUnder(box.current) ? "stay" : "blow";
    engine.leave(
      exit,
      () => el.setAttribute("data-revealing", exit),
      () => setPhase("gone"),
    );
    // Scrolling during the crossfade would separate the fixed canvas from the logo.
    const finish = () => setPhase("gone");
    if (exit === "stay") window.addEventListener("scroll", finish, { once: true });
    return () => window.removeEventListener("scroll", finish);
  }, [phase, setPhase]);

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
        <div ref={box} className="hero-logo-box" />
      </div>
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}

/** Whether the settled splash logo lies exactly under the preloader's (the page is at its top), so it can stay. */
function splashLogoUnder(box: HTMLElement | null): boolean {
  const hero = document.querySelector("#splash-lockup img")?.getBoundingClientRect();
  const own = box?.getBoundingClientRect();
  if (!hero || !own || Math.abs(hero.height - own.height) >= 2) return false;
  return Math.abs(hero.left - own.left) < 2 && Math.abs(hero.top - own.top) < 2 && Math.abs(hero.width - own.width) < 2;
}
