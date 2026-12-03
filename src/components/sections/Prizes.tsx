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
    <Chapter id="prizes" index={6} veil="center" hold={1} className="flex min-h-[150svh] flex-col justify-center py-[16vh]">
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="prizes" index={6} title={c.heading} lead={c.subheading} align="center" />
        <ol aria-label="Prizes" className="mx-auto mt-14 grid max-w-[52rem] gap-6 sm:grid-cols-[1fr_1.15fr_1fr] sm:items-end">
          {c.items.map((p) => (
            <li key={p.place} className={`border-t-2 pt-5 ${PODIUM[p.place]}`} style={{ borderColor: TIER[p.metal] }}>
              <CarvedCopy id={`pillar-${p.place}`} className="flex flex-col items-center gap-2 text-center">
                <p className="label text-secondary">{p.placement}</p>
                <h3 className="display text-[1.5rem] leading-[1.2] text-primary">{p.title}</h3>
                <p className="text-[0.9375rem] leading-[1.5] text-primary/90">{p.prize}</p>
              </CarvedCopy>
            </li>
          ))}
        </ol>
        <p data-depth className="mx-auto mt-12 max-w-[40rem] text-center text-sm leading-[1.6] text-secondary">
          {c.footnote}
        </p>
      </div>
      {/* Scroll room for the camera to stop square to each pillar in turn while its shaft is read. */}
      <div aria-hidden className="mt-[20vh]">
        {c.items.map((p) => (
          <div key={p.place} data-waypoint={`pillar${p.place}`} data-hold="0.6" className="h-[45vh]" />
        ))}
      </div>
    </Chapter>
  );
}
