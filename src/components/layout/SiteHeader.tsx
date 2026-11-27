"use client";

import { useEffect, useRef, useState } from "react";
import { chapters, site } from "@/content/site";
import { useActiveChapter } from "@/lib/useActiveChapter";
import { scrollToTarget, setScrollLocked } from "@/components/providers/SmoothScroll";
import { RegisterCta } from "@/components/ui/RegisterCta";
import { Wordmark } from "./Wordmark";

/** Chapters worth a header link (the hero and finale have the logo and CTA). */
const NAV = chapters.filter((c) => ["hackathon", "timeline", "prizes", "sponsors", "team"].includes(c.id));

/**
 * The header floats in the scene: no panel, the haze below it (.haze-top)
 * thins the text that rises underneath. On phones the call to action joins
 * it once the hero's own button has scrolled away.
 */
export function SiteHeader() {
  const active = useActiveChapter();
  const [pastHero, setPastHero] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPastHero(window.scrollY > window.innerHeight * 0.55));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Menu open: lock scroll, move focus in, close on Escape, restore focus on close.
  useEffect(() => {
    if (!open) return;
    setScrollLocked(true);
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const button = menuButton.current;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      setScrollLocked(false);
      window.removeEventListener("keydown", onKey);
      button?.focus();
    };
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-[background-color] duration-300 ${open ? "bg-night" : ""}`}>
      <div className="shell flex h-(--header-h) items-center justify-between gap-6">
        <a href="#top" className="shrink-0" aria-label={`${site.event.name}, back to top`}>
          <Wordmark compact={pastHero && !open} />
        </a>

        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {NAV.map((c) => {
              const current = chapters[active]?.id === c.id;
              return (
                <li key={c.id}>
                  <a
                    href={`#${c.id}`}
                    aria-current={current ? "true" : undefined}
                    className={`label transition-colors duration-150 hover:text-gold ${current ? "text-gold" : "text-papyrus/70"}`}
                  >
                    {c.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3 sm:gap-5">
          {/* A wrapper owns visibility: the cartouche's own inline-flex would beat `hidden`. */}
          <span className={pastHero && !open ? "hidden min-[360px]:block" : "hidden sm:block"}>
            <RegisterCta size="sm" />
          </span>
          <button
            ref={menuButton}
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
            className="label flex h-11 min-w-11 items-center justify-center gap-3 text-papyrus lg:hidden"
          >
            <span className="max-sm:sr-only">{open ? "Close" : "Menu"}</span>
            <span aria-hidden className="relative block h-3 w-5">
              <span
                className={`absolute left-0 h-px w-full bg-current transition-transform duration-200 ${open ? "top-1.5 rotate-45" : "top-0.5"}`}
              />
              <span
                className={`absolute left-0 h-px w-full bg-current transition-transform duration-200 ${open ? "top-1.5 -rotate-45" : "top-2.5"}`}
              />
            </span>
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="site-menu"
          ref={panel}
          className="fixed inset-x-0 top-(--header-h) bottom-0 overflow-y-auto bg-night lg:hidden"
        >
          <nav aria-label="Sections" className="shell flex min-h-full flex-col justify-between gap-12 py-10">
            <ul className="flex flex-col gap-1">
              {chapters.slice(1).map((c, i) => (
                <li key={c.id}>
                  <a
                    href={`#${c.id}`}
                    onClick={(e) => {
                      // Unlock scrolling first, then travel to the chapter.
                      e.preventDefault();
                      setOpen(false);
                      requestAnimationFrame(() => scrollToTarget(`#${c.id}`));
                    }}
                    className="flex items-baseline gap-4 border-b border-gold/10 py-4 font-display text-2xl text-papyrus active:text-gold"
                  >
                    <span className="label w-6 text-gold">{String(i + 1).padStart(2, "0")}</span>
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="flex flex-col items-start gap-6">
              <RegisterCta />
              <p className="label text-sandstone">{site.event.presenter}</p>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
