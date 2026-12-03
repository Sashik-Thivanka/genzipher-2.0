"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import { GATE_LINE } from "@/lib/journey";
import { nextMilestone } from "@/lib/milestones";

/**
 * The journey list's two live marks: the path fills with scroll, and the
 * next milestone by date (the one still to come) is set in gold. The date
 * check runs on the client, so a prerendered page never goes stale.
 */
export function GateProgress() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const list = marker.current?.parentElement?.querySelector<HTMLElement>("[data-gates]");
    if (!list) return;
    const next = nextMilestone(site.journey.milestones.map((m) => m.at), Date.now());
    const gates = Array.from(list.querySelectorAll<HTMLElement>("[data-gate]"));
    gates.forEach((g, i) => g.classList.toggle("is-next", i === next));
  }, []);

  useGSAP(() => {
    const list = marker.current?.parentElement?.querySelector<HTMLElement>("[data-gates]");
    if (!list) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const line = `${GATE_LINE * 100}%`;
      gsap.fromTo(
        list.querySelector("[data-gate-fill]"),
        { scaleY: 0 },
        { scaleY: 1, ease: "none", scrollTrigger: { trigger: list, start: `top ${line}`, end: `bottom ${line}`, scrub: 0.6 } },
      );
    });
  });

  return <span ref={marker} hidden />;
}
