"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { journey, measureJourney, updateJourney } from "@/lib/journey";
import { initStage, measureStage, updateStage } from "@/lib/stage";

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
 * One clock for the whole page: GSAP's ticker drives Lenis, maps the scroll
 * offset to journey progress, then moves the page's text with the camera
 * (see lib/stage). The 3D scene renders from the same ticker, so scroll,
 * camera and text never drift apart.
 *
 * Reduced motion: no smooth scrolling and no depth; progress, light and the
 * veil still track native scroll.
 */
export function SmoothScroll() {
  useEffect(() => {
    const motion = !prefersReducedMotion();
    if (motion) {
      // Touch keeps native scrolling (syncTouch off): cheaper and familiar on phones.
      lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.1 });
      lenis.on("scroll", ScrollTrigger.update);
    }

    const tick = (time: number) => {
      lenis?.raf(time * 1000);
      updateJourney(window.scrollY);
      updateStage(window.scrollY, journey.target);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.addEventListener("refresh", measureJourney);
    ScrollTrigger.addEventListener("refresh", measureStage);
    measureJourney();
    initStage(motion);
    // Webfonts change section heights; re-measure once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      ScrollTrigger.removeEventListener("refresh", measureJourney);
      ScrollTrigger.removeEventListener("refresh", measureStage);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return null;
}
