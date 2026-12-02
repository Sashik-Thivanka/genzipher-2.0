import { site } from "@/content/site";
import { RegisterCta } from "@/components/ui/RegisterCta";
import { Countdown } from "./Countdown";
import { HeroMotion } from "./HeroMotion";

/** The bronze logo, pre-encoded at four widths (AVIF, with WebP for older browsers). */
const LOGO_WIDTHS = [480, 800, 1200, 1600];
const logoSet = (ext: string) => LOGO_WIDTHS.map((w) => `/brand/genzipher-logo-${w}.${ext} ${w}w`).join(", ");
/** Matches the logo's width classes below: 86vw, then 46vw from lg (clear of the temple), never past 54rem. */
const LOGO_SIZES = "(min-width: 1878px) 54rem, (min-width: 1024px) 46vw, 86vw";

/**
 * Chapter 0: the night desert. The tagline over the bronze logo, the offer in
 * one line, who it is for and who runs it as two labelled facts, and the one
 * call to action, straight on the scene. A cue under the temple says
 * scrolling walks you in. As you descend, each group recedes past the camera.
 */
export function Hero() {
  const e = site.event;
  return (
    <section
      id="top"
      data-chapter={0}
      aria-labelledby="top-title"
      className="relative flex min-h-svh flex-col justify-end pt-(--header-h)"
    >
      <HeroMotion />

      <div className="shell relative pb-[13svh] sm:pb-[15svh]">
        {/* Three depth groups, so each leaves before it reaches the header: the title, the offer, the action. */}
        <div className="lg:pl-10">
          <div data-depth data-depth-exit="0.62">
            <p data-intro className="label flex items-center gap-3 text-secondary">
              <span aria-hidden className="h-px w-8 bg-strong" />
              {e.tagline}
            </p>
            <h1 data-intro id="top-title" className="mt-6">
              <picture>
                <source type="image/avif" srcSet={logoSet("avif")} sizes={LOGO_SIZES} />
                {/* Already encoded per width and format, so it skips next/image's on-request optimizer. */}
                <img
                  src="/brand/genzipher-logo-800.webp"
                  srcSet={logoSet("webp")}
                  sizes={LOGO_SIZES}
                  width={1895}
                  height={319}
                  alt={`${e.wordmark} ${e.edition}`}
                  fetchPriority="high"
                  className="block h-auto w-[min(86vw,54rem)] select-none lg:w-[min(46vw,54rem)]"
                  draggable={false}
                />
              </picture>
            </h1>
          </div>

          <div data-depth data-depth-exit="0.46">
            <p data-intro className="mt-6 max-w-[30rem] text-[clamp(1.125rem,1.55vw,1.4375rem)] leading-[1.45] text-primary sm:mt-7">
              {e.pitch}
            </p>
            <dl data-intro className="mt-7 grid max-w-[34rem] grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-x-6">
              {e.facts.map((f) => (
                <div key={f.label} className="border-t border-line pt-3">
                  <dt className="label text-secondary">{f.label}</dt>
                  <dd className="mt-1.5 text-sm leading-[20px] text-primary/90">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div data-depth data-depth-exit="0.4">
            <div data-intro className="mt-9">
              <RegisterCta />
            </div>
            {site.registration.closesAt ? (
              <div data-intro className="mt-4">
                <Countdown to={site.registration.closesAt} label="Registration closes in" closed={site.registration.statuses.closed} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Under the temple: scrolling is the way in. Decorative; the page reads without it. */}
      <div
        aria-hidden
        data-scroll-cue
        data-depth
        data-depth-exit="0.7"
        className="pointer-events-none absolute bottom-[5svh] left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 sm:flex"
      >
        <span className="label-micro text-secondary">{e.scrollCue}</span>
        <span className="scroll-cue relative block h-12 w-px overflow-hidden bg-line" />
      </div>
    </section>
  );
}
