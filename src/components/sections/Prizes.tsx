import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Podium order on wide screens: second, first, third. The list itself stays in rank order. */
const PODIUM = { 1: "sm:order-2", 2: "sm:order-1", 3: "sm:order-3" } as const;
const TIER = { gold: "var(--gz-tier-gold)", electrum: "var(--gz-tier-silver)", copper: "var(--gz-tier-bronze)" } as const;

/**
 * Chapter 6: the prize chamber. Three pillars rise from the floor, a trophy
 * on each, the prize carved down its shaft. This is the pillars' copy.
 */
export function Prizes() {
  const c = site.prizes;
  return (
    <Chapter id="prizes" index={6} veil="center" hold={1} className="flex min-h-[150svh] flex-col py-[12vh]">
      {/* The anchor (centred when the camera arrives) is the heading with room above it, so the heading sits low, under the pillars' carvings. */}
      <div className="shell relative">
        <div data-chapter-anchor className="pt-[50vh]">
          {/* The lead sits over the pale central pillar: primary text, like the heading, holds there. */}
          <SectionHeading id="prizes" index={6} title={c.heading} lead={<span className="text-primary">{c.subheading}</span>} align="center" />
        </div>
        <ol aria-label="Prizes" className="mx-auto mt-14 grid max-w-[52rem] gap-6 sm:grid-cols-[1fr_1.15fr_1fr] sm:items-end">
          {c.items.map((p) => (
            <li key={p.place} className={PODIUM[p.place]}>
              {/* The tier rule belongs to the copy: it fades with it while the pillar carries the prize. */}
              <CarvedCopy id={`pillar-${p.place}`} className="flex flex-col items-center gap-2 border-t-2 pt-5 text-center" style={{ borderColor: TIER[p.metal] }}>
                <p className="label text-secondary">{p.placement}</p>
                <h3 className="display text-[1.5rem] leading-[1.2] text-primary">{p.title}</h3>
                <p className="text-[0.9375rem] leading-[1.5] text-primary/90">{p.prize}</p>
              </CarvedCopy>
            </li>
          ))}
        </ol>
      </div>
      {/* Scroll room for the camera to stop square to each pillar in turn while its shaft is read. */}
      <div aria-hidden className="mt-[40vh]">
        {c.items.map((p) => (
          <div key={p.place} data-waypoint={`pillar${p.place}`} data-hold="0.6" className="h-[45vh]" />
        ))}
      </div>
      {/* After the pillars, so it never lies across a carving. */}
      <p data-depth className="shell mx-auto max-w-[40rem] text-center text-sm leading-[1.6] text-secondary">
        {c.footnote}
      </p>
    </Chapter>
  );
}
