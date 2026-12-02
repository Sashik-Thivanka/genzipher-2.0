"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { GATE_LINE } from "@/lib/journey";

/**
 * Fills the gate path with scroll and opens each gate as it reaches the
 * reading line. The most recently opened gate is the current one. Without
 * motion every gate is drawn open (the CSS default).
 */
export function GateProgress() {
  const marker = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    const list = marker.current?.parentElement?.querySelector<HTMLElement>("[data-gates]");
    if (!list) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const fill = list.querySelector("[data-gate-fill]");
      // The reading line is shared with the 3D camera, which reaches gate N as phase N opens.
      const line = `${GATE_LINE * 100}%`;
      gsap.fromTo(
        fill,
        { scaleY: 0 },
        { scaleY: 1, ease: "none", scrollTrigger: { trigger: list, start: `top ${line}`, end: `bottom ${line}`, scrub: 0.6 } },
      );
      const gates = Array.from(list.querySelectorAll<HTMLElement>("[data-gate]"));
      // The current gate is the last one open; it carries the gold halo.
      const markCurrent = () => {
        const open = gates.filter((g) => !g.classList.contains("is-closed"));
        gates.forEach((g) => g.classList.toggle("is-current", g === open[open.length - 1]));
      };
      gates.forEach((gate) => {
        gate.classList.add("is-closed");
        ScrollTrigger.create({
          trigger: gate,
          start: `top ${line}`,
          onEnter: () => {
            gate.classList.remove("is-closed");
            markCurrent();
          },
          onLeaveBack: () => {
            gate.classList.add("is-closed");
            markCurrent();
          },
        });
      });
      return () => gates.forEach((gate) => gate.classList.remove("is-closed", "is-current"));
    });
  });

  return <span ref={marker} hidden />;
}
