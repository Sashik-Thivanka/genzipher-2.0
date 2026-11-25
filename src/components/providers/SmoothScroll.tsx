"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { measureJourney, updateJourney } from "@/lib/journey";

let lenis: Lenis | null = null;

/** Smoothly scroll to a selector or offset; falls back to native scrolling without Lenis. */
export function scrollToTarget(target: string | number, opts: { immediate?: boolean } = {}) {
  if (lenis) {
    lenis.scrollTo(target, { immediate: opts.immediate, duration: 1.6 });
    return;
  }
  const top =
    typeof target === "number"
      ? target
      : (document.querySelector<HTMLElement>(target)?.getBoundingClientRect().top ?? 0) + window.scrollY;
  window.scrollTo({ top, behavior: opts.immediate || prefersReducedMotion() ? "auto" : "smooth" });
}

/** Freeze page scrolling (e.g. under the mobile menu) and release it again. */
export function setScrollLocked(locked: boolean) {
  document.documentElement.style.overflow = locked ? "hidden" : "";
  if (locked) lenis?.stop();
  else lenis?.start();
}

/**
 * One clock for the whole page: GSAP's ticker drives Lenis, then maps the
 * scroll offset to journey progress. The 3D scene renders from the same
 * ticker, so scroll, camera and DOM animations never drift apart.
 *
 * Reduced motion: no smooth scrolling; progress still tracks native scroll.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (!prefersReducedMotion()) {
      // Touch keeps native scrolling (syncTouch off): cheaper and familiar on phones.
      lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.1 });
      lenis.on("scroll", ScrollTrigger.update);
    }

    const tick = (time: number) => {
      lenis?.raf(time * 1000);
      updateJourney(window.scrollY);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.addEventListener("refresh", measureJourney);
    measureJourney();
    // Webfonts change section heights; re-measure once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      ScrollTrigger.removeEventListener("refresh", measureJourney);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return null;
}
