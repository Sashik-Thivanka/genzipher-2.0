"use client";

import { useEffect, useRef, useState } from "react";
import { chapters, site } from "@/content/site";
import { useActiveChapter } from "@/lib/useActiveChapter";
import { scrollToTarget, setScrollLocked } from "@/components/providers/SmoothScroll";
import { LogoPicture } from "@/components/brand/LogoPicture";
import { ActionButton } from "@/components/ui/ActionButton";

/** The content team's menu, minus Home (the logo is the way home). */
const NAV = site.nav.filter((n) => n.href !== "#top");
/** The chapter a menu link points to. */
const idOf = (href: string) => href.slice(1);

/** The header logo's width on the page (its height is 18, 22 and 26 px; see the link below). */
const HEADER_LOGO_SIZES = "(min-width: 64rem) 155px, (min-width: 40rem) 131px, 107px";

/**
 * The header floats in the scene: no panel, the haze below it (.haze-top)
 * thins the text that rises underneath. Its logo is the hero's bronze logo,
 * small: it fades in once the hero (where the same logo stands large) has
 * scrolled away, and shows at once while the menu is open or the link has
 * the keyboard's focus. On phones the call to action joins it then too.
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
      frame = requestAnimationFrame(() => setPastHero((document.getElementById("top")?.getBoundingClientRect().top ?? 0) < -window.innerHeight * 0.55));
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
    <header data-site-header className={`fixed inset-x-0 top-0 z-40 transition-[background-color] duration-300 ${open ? "bg-canvas" : ""}`}>
      <div className="shell flex h-(--header-h) items-center justify-between gap-6">
        <a
          href="#top"
          aria-label={`${site.event.name}, back to top`}
          className={`block aspect-[2334/392] h-[18px] shrink-0 transition-opacity duration-300 focus-visible:opacity-100 sm:h-[22px] lg:h-[26px] ${
            pastHero || open ? "opacity-100" : "opacity-0"
          }`}
        >
          <LogoPicture alt="" kind="name" sizes={HEADER_LOGO_SIZES} priority={false} />
        </a>

        <nav aria-label="Sections" className="hidden lg:block">
          {/* Nav Link (design system): Label/MD, the active link marked by a small gold dot. */}
          <ul className="flex items-center gap-1">
            {NAV.map((c) => {
              const current = chapters[active]?.id === idOf(c.href);
              return (
                <li key={c.href}>
                  <a
                    href={c.href}
                    aria-current={current ? "true" : undefined}
                    className={`flex flex-col items-center gap-1.5 px-3 py-2 text-sm leading-5 font-medium transition-colors duration-150 hover:text-primary ${
                      current ? "text-primary" : "text-secondary"
                    }`}
                  >
                    {c.label}
                    <span aria-hidden className={`size-1 rounded-[2px] bg-brand transition-opacity duration-150 ${current ? "opacity-100" : "opacity-0"}`} />
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3 sm:gap-5">
          {/* A wrapper owns visibility: the cartouche's own inline-flex would beat `hidden`. */}
          <span className={pastHero && !open ? "hidden min-[360px]:block" : "hidden sm:block"}>
            <ActionButton size="sm" className="lg:px-5 lg:py-3 lg:text-sm" />
          </span>
          <button
            ref={menuButton}
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
            className="flex h-11 min-w-11 items-center justify-center gap-3 text-sm font-medium text-primary lg:hidden"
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
          className="fixed inset-x-0 top-(--header-h) bottom-0 overflow-y-auto bg-canvas lg:hidden"
        >
          <nav aria-label="Sections" className="shell flex min-h-full flex-col justify-between gap-12 py-10">
            <ul className="flex flex-col gap-1">
              {NAV.map((c, i) => (
                <li key={c.href}>
                  <a
                    href={c.href}
                    onClick={(e) => {
                      // Unlock scrolling first, then travel to the chapter.
                      e.preventDefault();
                      setOpen(false);
                      requestAnimationFrame(() => scrollToTarget(c.href));
                    }}
                    className="flex items-baseline gap-4 border-b border-hairline py-4 font-display text-[1.625rem] leading-9 text-primary active:text-intent"
                  >
                    <span className="label w-6 text-secondary">{String(i + 1).padStart(2, "0")}</span>
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="flex flex-col items-start gap-6">
              <ActionButton />
              <p className="label text-secondary">{site.event.presenter}</p>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
