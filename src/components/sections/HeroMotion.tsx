"use client";

import { useRef } from "react";
import { EASE, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import { afterPreloader } from "@/lib/loading";

/**
 * The hero's entrance: one orchestrated sequence after the title starts
 * decoding, once the preloader lets go. Renders nothing; animates the
 * hero's `data-intro` elements. CSS keeps them hidden until this runs (see
 * .js-motion in globals.css).
 */
export function HeroMotion() {
  const marker = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    const hero = marker.current?.closest("section");
    if (!hero) return;
    const html = document.documentElement;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const items = hero.querySelectorAll("[data-intro]");
      // Take over from the CSS fallback in the same frame, so nothing flashes.
      // Opacity only: hidden visibility would take the links out of the tab order.
      gsap.set(items, { opacity: 0, y: 24 });
      html.classList.add("intro-ready");
      // The entrance plays as the preloader crumbles away, not unseen beneath it.
      return afterPreloader(() => {
        gsap.to(items, { opacity: 1, y: 0, duration: 1.3, ease: EASE, stagger: 0.1, delay: 0.25 });
      });
    });
    return () => html.classList.remove("intro-ready");
  });

  return <span ref={marker} hidden />;
}
