"use client";

import { useRef, type ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import { EASE, gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

type Props = {
  id: ChapterId;
  /** Page order; also the camera shot this section composes. */
  index: number;
  children: ReactNode;
  className?: string;
};

/**
 * A chapter of the journey: one section and one camera shot. Children marked
 * `data-reveal` rise in as they enter the viewport, in reading order. Content
 * is fully visible without JS or with reduced motion.
 */
export function Chapter({ id, index, children, className = "" }: Props) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current);
        if (!items.length) return;
        gsap.set(items, { autoAlpha: 0, y: 28 });
        ScrollTrigger.batch(items, {
          start: "top 88%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.08, overwrite: true }),
        });
      });
    },
    { scope: ref },
  );

  return (
    <section ref={ref} id={id} data-chapter={index} aria-labelledby={`${id}-title`} className={`relative ${className}`}>
      {children}
    </section>
  );
}
