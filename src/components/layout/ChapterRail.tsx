"use client";

import { useEffect, useRef } from "react";
import { chapters } from "@/content/site";
import { gsap } from "@/lib/gsap";
import { journey, lastShot } from "@/lib/journey";
import { useActiveChapter } from "@/lib/useActiveChapter";

/**
 * The journey's progress down the right edge: a node per chapter on a
 * hairline. The gold line follows the camera and the active marker shows
 * the chapter name.
 * Desktop only: on small screens the header menu does this job.
 */
export function ChapterRail() {
  const active = useActiveChapter();
  const rail = useRef<HTMLElement>(null);
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const nav = rail.current;
    if (!nav) return;
    const set = gsap.quickSetter(fill.current, "scaleY");
    const tick = () => {
      // Chapter zero also covers the intro, so use the hero's measured position.
      const heroTop = journey.anchors[0];
      const atHero = heroTop > 0 && journey.scroll >= heroTop - 1;
      nav.classList.toggle("invisible", !atHero);
      if (!atHero) return;
      set(journey.target / Math.max(1, lastShot()));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <nav ref={rail} aria-label="Journey" className="chapter-rail invisible fixed top-1/2 z-30 hidden -translate-y-1/2 xl:block">
      <span aria-hidden className="rail-track">
        <span ref={fill} className="absolute inset-0 origin-top scale-y-0 bg-accent" />
      </span>
      <ol>
        {chapters.map((c, i) => {
          const current = i === active;
          return (
            <li key={c.id} className="relative flex justify-end">
              <a
                href={`#${c.id}`}
                aria-current={current ? "step" : undefined}
                className="rail-link flex items-center gap-2"
              >
                <span className="rail-label font-display uppercase">{c.label}</span>
                <span aria-hidden className="rail-marker" />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
