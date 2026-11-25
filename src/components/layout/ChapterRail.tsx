"use client";

import { useEffect, useRef } from "react";
import { chapters } from "@/content/site";
import { numeral } from "@/lib/glyphs";
import { gsap } from "@/lib/gsap";
import { journey } from "@/lib/journey";
import { useActiveChapter } from "@/lib/useActiveChapter";

/**
 * The journey's progress, counted in Egyptian numerals down the right edge.
 * The gold line fills with scroll; the active chapter shows its name.
 * Desktop only: on small screens the header menu does this job.
 */
export function ChapterRail() {
  const active = useActiveChapter();
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const set = gsap.quickSetter(fill.current, "scaleY");
    const tick = () => set(journey.target / Math.max(1, journey.count - 1));
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <nav aria-label="Journey" className="fixed top-1/2 right-[max(1rem,calc(var(--shell-pad)*0.35))] z-30 hidden -translate-y-1/2 xl:block">
      <ol className="relative flex flex-col gap-4">
        <span aria-hidden className="absolute top-2 bottom-2 right-[0.6rem] w-px bg-papyrus/12">
          <span ref={fill} className="absolute inset-0 origin-top scale-y-0 bg-gold/70" />
        </span>
        {chapters.map((c, i) => {
          const current = i === active;
          return (
            <li key={c.id} className="relative flex justify-end">
              <a
                href={`#${c.id}`}
                aria-current={current ? "step" : undefined}
                className="group flex items-center gap-3"
              >
                <span
                  className={`label transition-[opacity,transform,color] duration-300 ease-glide ${
                    current
                      ? "translate-x-0 text-gold opacity-100"
                      : "translate-x-1 text-papyrus/70 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                  }`}
                >
                  {c.label}
                </span>
                <span
                  aria-hidden
                  className={`relative grid size-5 place-items-center bg-night font-glyph text-[0.95rem] leading-none transition-colors duration-300 ${
                    current ? "text-gold" : "text-papyrus/35 group-hover:text-papyrus/80"
                  }`}
                >
                  {numeral(i + 1)}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
