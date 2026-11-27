import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { DecodeText } from "@/components/ui/DecodeText";
import { RegisterCta, RegisterStatus } from "@/components/ui/RegisterCta";
import { Countdown } from "./Countdown";
import { HeroMotion } from "./HeroMotion";

const NAME_GLYPHS = Array.from(transliterate(site.event.wordmark));

/**
 * Chapter 0: the night desert. Title, the offer, who it is for, and the
 * action. As you descend, the title recedes past the camera (data-depth).
 */
export function Hero() {
  const e = site.event;
  return (
    <section
      id="top"
      data-chapter={0}
      data-veil="bottom"
      aria-labelledby="top-title"
      className="relative flex min-h-svh flex-col justify-end pt-(--header-h)"
    >
      <HeroMotion />

      <div className="shell clear-rail relative grid grid-cols-12 items-end gap-x-6 pb-8 sm:pb-10">
        {/*
          Three depth groups, so each leaves before it reaches the header:
          the giant title first, then the offer, then the actions.
        */}
        <div className="col-span-12 lg:col-span-10">
          <div data-depth data-depth-exit="0.62">
            <h1 data-intro id="top-title" className="display text-[clamp(2.75rem,12.4vw,10.5rem)] whitespace-nowrap text-papyrus">
              <DecodeText text={e.wordmark} duration={1.8} delay={0.5} />
              <span className="ml-[0.12em] align-top text-[0.34em] text-gold">{e.edition}</span>
            </h1>
          </div>

          <div data-depth data-depth-exit="0.46">
            <p data-intro className="mt-5 max-w-[34rem] text-[clamp(1.125rem,1.7vw,1.5rem)] leading-snug text-papyrus/90">
              {e.tagline}. {e.pitch}
            </p>
            <p data-intro className="mt-3 max-w-[34rem] text-[0.9375rem] leading-relaxed text-sandstone">
              {e.audience}
            </p>
          </div>

          <div data-depth data-depth-exit="0.4">
            <div data-intro className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <RegisterCta />
              <CartoucheLink href="#hackathon">Begin the journey</CartoucheLink>
            </div>
            <div data-intro className="mt-4">
              {site.registration.closesAt ? (
                <Countdown
                  to={site.registration.closesAt}
                  label="Registration closes in"
                  closed={site.registration.statuses.closed}
                />
              ) : (
                <RegisterStatus />
              )}
            </div>
          </div>
        </div>

        {/* GenZipher in the hieroglyph alphabet, set vertically like a temple column. */}
        <div data-depth data-depth-exit="0.62" className="col-span-2 hidden justify-self-end lg:block">
          <figure data-intro className="flex flex-col items-center">
            <span className="relative flex flex-col items-center gap-1.5 rounded-full border border-gold/45 px-3.5 py-5">
              {NAME_GLYPHS.map((g, i) => (
                <span key={i} aria-hidden className="font-glyph text-[1.7rem] leading-none text-gold/85">
                  {g}
                </span>
              ))}
              <span aria-hidden className="absolute -bottom-2 left-1/2 h-[3px] w-[62%] -translate-x-1/2 rounded-full bg-gold/45" />
            </span>
            <figcaption className="sr-only">{e.wordmark} written in hieroglyphs</figcaption>
          </figure>
        </div>
      </div>

      <div className="shell clear-rail relative">
        <div data-depth data-depth-exit="0.2">
          <div
            data-intro
            className="flex flex-col gap-4 border-t border-gold/15 py-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5">
              {e.facts.map((f, i) => (
                <li key={f} className="label flex items-center gap-5 text-papyrus/80">
                  {i > 0 ? (
                    <span aria-hidden className="font-glyph text-sm tracking-normal text-gold/70 max-sm:hidden">
                      𓋹
                    </span>
                  ) : null}
                  {f}
                </li>
              ))}
            </ul>
            {/* A cue, not a link: "Begin the journey" already goes there. */}
            <p aria-hidden className="label hidden items-center gap-3 text-sandstone sm:flex">
              Scroll to descend
              <span className="relative block h-8 w-px overflow-hidden bg-papyrus/20">
                <span className="absolute inset-x-0 top-0 h-3 animate-[descend_2.4s_var(--ease-glide)_infinite] bg-gold" />
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
