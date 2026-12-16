import { site } from "@/content/site";
import { LogoPicture } from "@/components/brand/LogoPicture";

/** The settled splash scrolls into the title sponsor before the temple opens. */
export function SponsorIntro() {
  const sponsor = site.titleSponsor;
  const plateWidth = sponsor.width + 2 * sponsor.height;
  return (
    <>
      <div className="preloader-veil relative h-svh">
        <div className="hero-logo-slot">
          <div id="splash-lockup" className="hero-logo-box">
            <LogoPicture alt={site.hero.title} />
          </div>
        </div>
        <a href="#title-sponsor" aria-label={site.titleSponsorLabel + " " + sponsor.name}
          className="absolute inset-x-0 bottom-[max(1rem,3svh)] mx-auto flex w-fit justify-center px-5 py-3 text-honour">
          <span aria-hidden className="scroll-cue-line" />
        </a>
      </div>
      <section id="title-sponsor" aria-labelledby="sponsor-heading"
        className="preloader-veil grid min-h-svh place-content-center justify-items-center gap-5 px-4 py-10">
        <h2 id="sponsor-heading" className="text-center font-display text-2xl leading-tight text-honour sm:text-3xl">
          {site.titleSponsorLabel}
        </h2>
        <div className="grid w-[min(88vw,36rem,90svh)] max-w-full place-items-center"
          style={{ aspectRatio: plateWidth / (3 * sponsor.height) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- supplied full-color sponsor artwork */}
          <img src={sponsor.logo} alt={sponsor.name} width={sponsor.width} height={sponsor.height}
            className="block h-auto" style={{ width: (100 * sponsor.width / plateWidth) + "%" }} />
        </div>
      </section>
    </>
  );
}

/**
 * Chapter 0: the night desert and the bronze logo, nothing else but a cue to scroll. The logo
 * stands in the slot the preloader fills with sand (`.hero-logo-slot`), so the preloader's logo
 * stays on as this one. As you descend, both recede past the camera.
 */
export function Hero() {
  return (
    <section id="top" data-chapter={0} aria-labelledby="top-title" className="relative h-svh">
      <div className="hero-logo-slot">
        <h1 id="top-title" data-depth data-depth-exit="0.6" className="hero-logo-box">
          <LogoPicture alt={site.hero.title} />
        </h1>
      </div>

      {/* Under the temple: scrolling is the way in. A link to About, for keyboards and taps. */}
      <div data-scroll-cue className="absolute inset-x-0 bottom-[max(1rem,3svh)] flex justify-center">
        <a
          href="#about"
          aria-label={site.hero.scrollCue}
          data-depth
          data-depth-exit="0.7"
          className="flex flex-col items-center gap-2 rounded-full px-4 py-3 text-honour transition-colors hover:text-primary focus-visible:text-primary"
        >
          <span aria-hidden className="scroll-cue-line" />
          <svg aria-hidden width="14" height="8" viewBox="0 0 14 8" fill="none" className="text-current">
            <path d="M1 1.5 7 6.5 13 1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </section>
  );
}
