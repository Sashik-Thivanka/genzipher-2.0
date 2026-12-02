import { site } from "@/content/site";
import { DecodeText } from "@/components/ui/DecodeText";
import { RegisterCta } from "@/components/ui/RegisterCta";
import { Countdown } from "./Countdown";
import { HeroMotion } from "./HeroMotion";

/**
 * Chapter 0: the night desert. The wordmark with its gold edition, one line
 * on what GenZipher is and who it is for, and the one call to action, over
 * the bottom veil and the composition's glows. As you descend, each group
 * recedes past the camera.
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

      {/* Composition glows: slate from above, bronze rising from below. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_40%_at_50%_44%,rgb(53_56_68/0.45),transparent_72%),radial-gradient(ellipse_70%_42%_at_50%_100%,rgb(147_115_79/0.4),transparent_76%)]"
      />

      <div className="shell relative pb-[14svh] sm:pb-[16svh]">
        {/* Three depth groups, so each leaves before it reaches the header: the title, the offer, the action. */}
        <div className="lg:pl-10">
          <div data-depth data-depth-exit="0.62">
            <h1
              data-intro
              id="top-title"
              className="display text-[clamp(2.75rem,9vw,8rem)] leading-[1] tracking-[-0.02em] whitespace-nowrap text-primary"
            >
              <DecodeText text={e.wordmark} duration={1.8} delay={0.5} />
              <span className="ml-[0.12em] text-[0.42em] text-intent">{e.edition}</span>
            </h1>
          </div>

          <div data-depth data-depth-exit="0.46">
            <p data-intro className="lead mt-6 max-w-[34rem] text-[clamp(1rem,1.5vw,1.3125rem)] leading-[1.55] text-primary/90 sm:mt-7">
              {e.tagline}. {e.pitch}
            </p>
            <p data-intro className="mt-3 max-w-[34rem] text-sm leading-[22px] text-secondary">
              {e.audience}
            </p>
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
    </section>
  );
}
