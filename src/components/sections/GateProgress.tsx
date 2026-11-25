"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * Fills the gate path with scroll and opens each gate as it reaches the
 * reading line. Without motion every gate is drawn open (the CSS default).
 */
export function GateProgress() {
  const marker = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    const list = marker.current?.parentElement?.querySelector<HTMLElement>("[data-gates]");
    if (!list) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const fill = list.querySelector("[data-gate-fill]");
      gsap.fromTo(
        fill,
        { scaleY: 0 },
        { scaleY: 1, ease: "none", scrollTrigger: { trigger: list, start: "top 62%", end: "bottom 62%", scrub: 0.6 } },
      );
      const gates = list.querySelectorAll<HTMLElement>("[data-gate]");
      gates.forEach((gate) => {
        gate.classList.add("is-closed");
        ScrollTrigger.create({
          trigger: gate,
          start: "top 62%",
          onEnter: () => gate.classList.remove("is-closed"),
          onLeaveBack: () => gate.classList.add("is-closed"),
        });
      });
      return () => gates.forEach((gate) => gate.classList.remove("is-closed"));
    });
  });

  return <span ref={marker} hidden />;
}
