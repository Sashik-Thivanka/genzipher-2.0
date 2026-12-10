import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

import { PARTNER_SHOTS } from "@/components/scene/layout";
import { partnerName } from "@/components/scene/carve/blocks";

const TIER_GRID = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-2 sm:grid-cols-4" } as const;
const NAME_SIZE = { 1: "text-[1.625rem]", 2: "text-[1.375rem]", 3: "text-base" } as const;

/**
 * Chapter 7: the partners' monument on the dawn terrace, one carved block per sponsor slot: the title
 * partner on top under a gilded capstone, two below, the categorical partners along the base. This list is
 * the blocks' copy, tier by tier; the waypoints after it stop the camera square to each block in turn,
 * climbing from the base course to the title.
 */
export function Partners() {
  const c = site.partners;
  const slots = c.slots.map((slot, i) => ({ slot, i }));
  return (
    <Chapter id="partners" index={7} veil="left" hold={0.8} className="flex min-h-[130svh] flex-col justify-center py-[16vh]">
      <div data-chapter-anchor className="shell relative">
        <div className="max-w-[40rem]">
          <SectionHeading id="partners" index={7} title={c.heading} />
          {/* On a phone the list keeps a band of the view where the shot stands the monument. */}
          <div className="mt-6 flex flex-col gap-6 max-sm:min-h-[42svh] sm:mt-12">
            {([1, 2, 3] as const).map((tier) => (
              <ul key={tier} className={`grid gap-x-4 gap-y-6 sm:gap-x-6 ${TIER_GRID[tier]}`}>
                {slots
                  .filter(({ slot }) => slot.tier === tier)
                  .map(({ slot, i }) => (
                    <li key={i}>
                      <CarvedCopy id={`partner-${i}`} className="flex flex-col items-start gap-2 border-t border-line pt-4">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a small one-colour SVG mark */}
                        <img src={slot.sponsor?.logo ?? c.placeholderLogo} alt="" className="size-10 opacity-80 invert" />
                        <p className="label text-secondary">{slot.label}</p>
                        <h3 className={`display leading-[1.25] text-primary ${NAME_SIZE[tier]}`}>
                          {slot.sponsor?.url ? <a href={slot.sponsor.url}>{partnerName(i)}</a> : partnerName(i)}
                        </h3>
                      </CarvedCopy>
                    </li>
                  ))}
              </ul>
            ))}
          </div>
          <p data-depth className="mt-4 max-w-[34rem] text-base leading-[1.6] text-secondary sm:mt-12">
            {c.preReveal}
          </p>
          {/* Fully in by the foot of a phone's view: the stop shows it under the monument and the text. */}
          <a
            data-depth
            data-depth-enter="0.95"
            href="#contact"
            className="label-micro mt-4 inline-flex sm:mt-8 rounded-full border border-strong px-8 py-5 text-primary transition-colors duration-150 hover:bg-primary hover:text-canvas"
          >
            {c.contactLabel}
          </a>
        </div>
      </div>
      {/* Scroll room for the camera to stop square to each block in turn, climbing to the title partner. */}
      <div aria-hidden className="mt-[30vh]">
        {PARTNER_SHOTS.map((i) => (
          <div key={i} data-waypoint={`partner${i}`} data-hold="0.4" className="h-[34vh]" />
        ))}
      </div>
    </Chapter>
  );
}
