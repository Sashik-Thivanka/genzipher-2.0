"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "@/lib/gsap";
import { heightWatch, journey, measureJourney, reflowsChapters, scrollForTarget, updateJourney } from "@/lib/journey";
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
 * Reduced motion: no smooth scrolling and no depth; progress and light still
 * track native scroll.
 */
export function SmoothScroll() {
  useEffect(() => {
    const motion = !prefersReducedMotion();
    if (motion) {
      // Touch keeps native scrolling (syncTouch off): cheaper and familiar on phones.
      lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.1 });
      lenis.on("scroll", ScrollTrigger.update);
    }

    // One scroll viewport per transition. Keep a pause around the sponsor anchor.
    const temple = document.querySelector<HTMLElement>(".intro-temple");
    const intro = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut" } })
      .to(".intro-brand", { autoAlpha: 0, duration: 0.38 }, 0)
      .fromTo(".intro-sponsor", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.37 }, 0.38)
      .to(".intro-sponsor", { autoAlpha: 0, duration: 0.35 }, 1.1)
      .to(".intro-field", { autoAlpha: 0, duration: 0.55 }, 1.45)
      .fromTo(".intro-temple", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45 }, 1.55);
    let lastPosition = -1;
    const updateIntro = () => {
      const heroTop = journey.anchors[0];
      if (!heroTop) return;
      const position = Math.max(0, Math.min(2, (2 * window.scrollY) / heroTop));
      if (position === lastPosition) return;
      lastPosition = position;
      temple?.toggleAttribute("data-pinned", position < 2);
      intro.time(motion ? position : Math.round(position));
    };

    const tick = (time: number) => {
      lenis?.raf(time * 1000);
      updateJourney(window.scrollY);
      updateIntro();
      updateStage(window.scrollY, journey.target);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.addEventListener("refresh", measureJourney);
    ScrollTrigger.addEventListener("refresh", measureStage);

    // Resizing reflows the page, so the same scroll offset would land in another
    // chapter: hold the camera's progress from the first resize event and, once
    // the page has re-measured, scroll to where that progress now lies.
    let kept: number | null = null;
    let expire = 0;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let size = { w: window.innerWidth, h: window.innerHeight };
    const onResize = () => {
      const next = { w: window.innerWidth, h: window.innerHeight };
      const reflows = reflowsChapters(size, next, touch);
      size = next;
      if (!reflows) return;
      // The intro spans several scroll positions with the same camera shot.
      if (window.scrollY < journey.anchors[0]) return;
      kept ??= journey.target;
      window.clearTimeout(expire);
      // A resize that never brings a refresh is forgotten.
      expire = window.setTimeout(() => (kept = null), 1500);
    };
    const restore = () => {
      if (kept === null) return;
      // Measure the new layout here rather than trust the order refresh listeners run in.
      measureJourney();
      const y = scrollForTarget(kept, journey.knots);
      kept = null;
      if (lenis) {
        // Lenis clamps to the page height it last measured; let it see the new one first.
        lenis.resize();
        lenis.scrollTo(y, { immediate: true, force: true });
      } else window.scrollTo(0, y);
      updateJourney(y);
    };
    window.addEventListener("resize", onResize);
    ScrollTrigger.addEventListener("refresh", restore);
    measureJourney();
    initStage(motion);
    updateIntro();
    // Webfonts change section heights; re-measure once they're in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    // So does anything else that changes the page's height without a resize: re-measure once it settles.
    const seen = heightWatch(
      () => ScrollTrigger.refresh(),
      (fn) => {
        const t = window.setTimeout(fn, 200);
        return () => window.clearTimeout(t);
      },
    );
    const heights = new ResizeObserver(() => seen(document.documentElement.scrollHeight));
    heights.observe(document.body);

    return () => {
      intro.revert();
      temple?.removeAttribute("data-pinned");
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      ScrollTrigger.removeEventListener("refresh", measureJourney);
      ScrollTrigger.removeEventListener("refresh", measureStage);
      ScrollTrigger.removeEventListener("refresh", restore);
      window.removeEventListener("resize", onResize);
      heights.disconnect();
      window.clearTimeout(expire);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return null;
}
