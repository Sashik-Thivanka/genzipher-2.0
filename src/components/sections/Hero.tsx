import type { CSSProperties } from "react";
import { site } from "@/content/site";
import { HERO_PHONE_CLEAR } from "@/components/scene/layout";
import { ActionButton } from "@/components/ui/ActionButton";
import { Countdown } from "./Countdown";
import { HeroMotion } from "./HeroMotion";

/** The bronze logo, pre-encoded at four widths (AVIF, with WebP for older browsers). */
const LOGO_WIDTHS = [480, 800, 1200, 1600];
const logoSet = (ext: string) => LOGO_WIDTHS.map((w) => `/brand/genzipher-logo-${w}.${ext} ${w}w`).join(", ");
/** Matches the logo's width classes below: 86vw, then 42vw from lg (clear of the temple), never past 50rem. */
const LOGO_SIZES = "(min-width: 1905px) 50rem, (min-width: 1024px) 42vw, 86vw";

/**
 * Chapter 0: the night desert. The presenter over the bronze logo, the
 * tagline and intro, the three highlights, the action (Coming Soon until
 * registration opens) and the countdown, straight on the scene. As you
 * descend, each group recedes past the camera.
 */
export function Hero() {
  const h = site.hero;
  const pack = h.delegatePack;
  return (
    <section
      id="top"
      data-chapter={0}
      aria-labelledby="top-title"
      // On a portrait phone the text starts under a clear band where the hero shot stands the temple.
      style={{ "--hero-clear": `${HERO_PHONE_CLEAR * 100}svh` } as CSSProperties}
      className="relative flex min-h-svh flex-col justify-end pt-[calc(var(--header-h)+4svh)] max-lg:portrait:pt-[calc(var(--header-h)+var(--hero-clear))]"
    >
      <HeroMotion />

      <div className="shell relative pb-[11svh] sm:pb-[12svh]">
        <div className="lg:pl-10">
          <div data-depth data-depth-exit="0.66">
            <p data-intro className="label flex items-center gap-3 text-secondary">
              <span aria-hidden className="h-px w-8 bg-strong" />
              {h.preTitle}
            </p>
            <h1 data-intro id="top-title" className="mt-5">
              <picture>
                <source type="image/avif" srcSet={logoSet("avif")} sizes={LOGO_SIZES} />
                {/* Already encoded per width and format, so it skips next/image's on-request optimizer. */}
                <img
                  src="/brand/genzipher-logo-800.webp"
                  srcSet={logoSet("webp")}
                  sizes={LOGO_SIZES}
                  width={1895}
                  height={319}
                  alt={h.title}
                  fetchPriority="high"
                  className="block h-auto w-[min(86vw,50rem)] select-none lg:w-[min(42vw,50rem)]"
                  draggable={false}
                />
              </picture>
            </h1>
          </div>

          <div data-depth data-depth-exit="0.5">
            <p data-intro className="mt-5 max-w-[34rem] font-display text-[clamp(1.25rem,1.7vw,1.625rem)] leading-[1.3] text-primary sm:mt-6">
              {h.tagline}
            </p>
            <p data-intro className="mt-3 max-w-[34rem] text-[0.9375rem] leading-[1.55] text-secondary sm:text-base">
              {h.intro}
            </p>
            <ul data-intro className="mt-6 grid max-w-[40rem] gap-x-6 gap-y-3 sm:grid-cols-3">
              {h.highlights.map((item) => (
                <li key={item} className="border-t border-line pt-3 text-sm leading-[20px] text-primary/90">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div data-depth data-depth-exit="0.42">
            <div data-intro className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
              <ActionButton label={h.primary} />
              {pack.live && pack.url ? (
                <a href={pack.url} className="label-micro rounded-full border border-strong px-6 py-3.5 text-primary hover:bg-primary hover:text-canvas">
                  {pack.label}
                </a>
              ) : (
                <span aria-disabled="true" className="label-micro inline-flex items-center gap-2 rounded-full border border-line px-6 py-3.5 text-secondary">
                  {pack.label}
                  <span aria-hidden className="text-line-bright">·</span>
                  <span>
                    <span className="sr-only">available </span>
                    {pack.note}
                  </span>
                </span>
              )}
            </div>
            <div data-intro className="mt-6">
              <Countdown />
            </div>
          </div>
        </div>
      </div>

      {/* Under the temple: scrolling is the way in. Decorative; the page reads without it. */}
      <div
        aria-hidden
        data-scroll-cue
        data-depth
        data-depth-exit="0.7"
        className="pointer-events-none absolute bottom-[3svh] left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 lg:flex"
      >
        <span className="label-micro text-secondary">{h.scrollCue}</span>
        <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-line" />
      </div>
    </section>
  );
}
