import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { DecodeText } from "@/components/ui/DecodeText";
import { RegisterCta } from "@/components/ui/RegisterCta";
import { Countdown } from "./Countdown";
import { HeroMotion } from "./HeroMotion";

const NAME_GLYPHS = Array.from(transliterate(site.event.wordmark));

/** Chapter 0: the night desert. Title, the offer in one line, and the action. */
export function Hero() {
  return (
    <section
      id="top"
      data-chapter={0}
      aria-labelledby="top-title"
      className="relative flex min-h-svh flex-col justify-end pt-(--header-h)"
    >
      <div aria-hidden className="scrim scrim-bottom" />
      <HeroMotion />

      <div className="shell relative grid grid-cols-12 items-end gap-x-6 pb-8 sm:pb-10">
        <div className="col-span-12 lg:col-span-10">
          <p data-intro className="label flex items-center gap-3 text-sandstone">
            <span>{site.event.presenter} presents</span>
            <span aria-hidden className="h-px w-10 bg-gold/50" />
          </p>

          <h1 data-intro id="top-title" className="display mt-5 text-[clamp(2.75rem,12.4vw,10.5rem)] whitespace-nowrap text-papyrus">
            <DecodeText text={site.event.wordmark} duration={1.8} delay={0.5} />
            <span className="ml-[0.12em] align-top text-[0.34em] text-gold">{site.event.edition}</span>
          </h1>

          <p data-intro className="mt-5 max-w-[34rem] text-[clamp(1.125rem,1.7vw,1.5rem)] leading-snug text-papyrus/85">
            {site.event.tagline}. A cipher hunt hides the theme; a build sprint answers it.
          </p>

          <div data-intro className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
            <RegisterCta />
            <CartoucheLink href="#hackathon">Begin the journey</CartoucheLink>
          </div>
          {site.registration.closesAt ? (
            <div data-intro className="mt-7">
              <Countdown to={site.registration.closesAt} label="Registration closes in" />
            </div>
          ) : null}
        </div>

        {/* GenZipher in the hieroglyph alphabet, set vertically like a temple column. */}
        <figure data-intro className="col-span-2 hidden justify-self-end lg:flex lg:flex-col lg:items-center">
          <span className="relative flex flex-col items-center gap-1.5 rounded-full border border-gold/45 px-3.5 py-5">
            {NAME_GLYPHS.map((g, i) => (
              <span key={i} aria-hidden className="font-glyph text-[1.7rem] leading-none text-gold/85">
                {g}
              </span>
            ))}
            <span aria-hidden className="absolute -bottom-2 left-1/2 h-[3px] w-[62%] -translate-x-1/2 rounded-full bg-gold/45" />
          </span>
          <figcaption className="label mt-5 text-[0.625rem] text-sandstone/80">
            <span className="sr-only">{site.event.wordmark} written in hieroglyphs: </span>
            {site.event.wordmark.toUpperCase().split("").join(" ")}
          </figcaption>
        </figure>
      </div>

      <div className="shell relative">
        <div
          data-intro
          className="flex flex-col gap-4 border-t border-gold/15 py-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {site.event.facts.map((f, i) => (
              <li key={f} className="label flex items-center gap-5 text-papyrus/75">
                {i > 0 ? (
                  <span aria-hidden className="font-glyph text-sm tracking-normal text-gold/70">
                    𓋹
                  </span>
                ) : null}
                {f}
              </li>
            ))}
          </ul>
          <a href="#hackathon" className="label hidden items-center gap-3 text-sandstone hover:text-gold sm:flex">
            Scroll to descend
            <span aria-hidden className="relative block h-8 w-px overflow-hidden bg-papyrus/20">
              <span className="absolute inset-x-0 top-0 h-3 animate-[descend_2.4s_var(--ease-glide)_infinite] bg-gold" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
