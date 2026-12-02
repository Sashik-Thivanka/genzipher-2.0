"use client";

import { useEffect, useRef } from "react";
import { chapters } from "@/content/site";
import { gsap } from "@/lib/gsap";
import { journey, lastShot } from "@/lib/journey";
import { useActiveChapter } from "@/lib/useActiveChapter";

/**
 * The journey's progress down the right edge: a node per chapter on a
 * hairline, numbered like each chapter's fraction. The gold line fills with
 * the camera; the active chapter shows its number and name.
 * Desktop only: on small screens the header menu does this job.
 */
export function ChapterRail() {
  const active = useActiveChapter();
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const set = gsap.quickSetter(fill.current, "scaleY");
    const tick = () => {
      set(journey.target / Math.max(1, lastShot()));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <nav aria-label="Journey" className="fixed top-1/2 right-[max(1rem,calc(var(--shell-pad)*0.3))] z-30 hidden -translate-y-1/2 xl:block">
      <ol className="relative flex flex-col gap-4 pr-4">
        <span aria-hidden className="absolute top-1 bottom-1 right-[2px] w-px bg-line">
          <span ref={fill} className="absolute inset-0 origin-top scale-y-0 bg-accent" />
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
                  className={`label-micro [text-shadow:0_0_10px_rgb(var(--veil-rgb)),0_0_2px_rgb(var(--veil-rgb))] transition-[opacity,transform,color] duration-300 ease-glide ${
                    current
                      ? "translate-x-0 text-primary opacity-100"
                      : "translate-x-1 text-secondary opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                  }`}
                >
                  <span className="font-display text-[0.75rem] tracking-[0.1em] normal-case">{String(i).padStart(2, "0")}</span>{" "}
                  {c.label}
                </span>
                {/* Gold is the current phase: the active node, and the progress behind it. */}
                <span
                  aria-hidden
                  className={`block size-[5px] translate-x-[calc(1rem+0.5px)] rounded-full transition-colors duration-300 ${
                    current ? "bg-accent" : "bg-line-bright group-hover:bg-primary"
                  }`}
                />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
