"use client";

import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { gsap } from "@/lib/gsap";
import { doorCounter, journey } from "@/lib/journey";

/**
 * Below lg the doors fill the frame and the chapter rail is hidden, so a counter at the foot of the
 * screen says which door of six the camera stands before, while the corridor is on screen. It wears
 * the depth system's halo; not data-depth itself, which fades a block by its place on the page, and
 * a fixed counter has none. Hidden with reduced motion, where the camera cuts between chapters.
 */
export function DoorCounter() {
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    let last: number | null = null;
    const tick = () => {
      const next = doorCounter(window.scrollY, journey.doors, window.innerHeight);
      if (next === last) return;
      last = next;
      setN(next);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <p
      aria-hidden
      className={`label pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 text-center text-secondary [text-shadow:0_1px_2px_rgb(14_9_6/0.55),0_0_1.1em_rgb(14_9_6/0.4)] transition-opacity duration-300 ease-glide motion-reduce:hidden lg:hidden ${
        n === null ? "opacity-0" : "opacity-100"
      }`}
    >
      Door {n ?? 1} / {site.journey.milestones.length}
    </p>
  );
}
