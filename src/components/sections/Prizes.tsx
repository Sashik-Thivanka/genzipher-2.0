import Image from "next/image";
import { site, type Prize } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Prize Card tiers (design system): the tier colour sets the rule, the medal ring and the place label. */
const TIER: Record<Prize["metal"], { file: string; colour: string; name: string }> = {
  gold: { file: "trophy-gold", colour: "var(--gz-tier-gold)", name: "Gold" },
  electrum: { file: "trophy-silver", colour: "var(--gz-tier-silver)", name: "Electrum" },
  copper: { file: "trophy-bronze", colour: "var(--gz-tier-bronze)", name: "Copper" },
};

const PLACE = { 1: "1st place", 2: "2nd place", 3: "3rd place" } as const;

/**
 * Chapter 3: the Hall of Ma'at, where Anubis stands in the light of the
 * oculus. The treasury as the design system's Prize Cards. The first-place
 * card carries Glow/Gold: gold is honour, so it stays rare.
 */
export function Prizes() {
  const c = site.prizes;
  return (
    <Chapter id="prizes" index={3} veil="bottom" className="flex min-h-[115svh] flex-col justify-center py-[16vh]">
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="prizes" index={3} title={c.title} lead={c.lead} />
        {!c.confirmed ? (
          <p data-depth className="label mt-6 max-w-[36rem] text-secondary">
            {c.provisional}
          </p>
        ) : null}

        {/* Wide screens: kept left, Anubis stands to the right. Phones: one swipeable row. */}
        <ol
          tabIndex={0}
          aria-label="Prizes"
          className="-mx-(--shell-pad) mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-(--shell-pad) pb-2 [scrollbar-width:none] sm:mx-0 sm:mt-14 sm:grid sm:grid-cols-3 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:max-w-[38rem] xl:max-w-[42rem]"
        >
          {c.items.map((p, i) => {
            const tier = TIER[p.metal];
            const first = p.place === 1;
            return (
              <li
                key={p.place}
                data-depth
                data-depth-lag={i}
                data-depth-exit="0.62"
                className="flex w-[74vw] shrink-0 snap-center flex-col items-center gap-3 rounded-lg border bg-[rgb(var(--veil-rgb)/0.86)] px-5 py-8 text-center sm:w-auto [@media(max-height:820px)]:gap-2 [@media(max-height:820px)]:py-6"
                style={{ borderColor: tier.colour, boxShadow: first ? "var(--gz-glow-gold)" : undefined }}
              >
                <span className="grid size-16 place-items-center rounded-full border [@media(max-height:820px)]:size-12" style={{ borderColor: tier.colour }}>
                  <Image src={`/brand/${tier.file}.svg`} alt="" width={28} height={28} unoptimized />
                </span>
                <p className={`label ${first ? "text-honour" : "text-secondary"}`}>
                  {PLACE[p.place]}
                  <span className="sr-only">, {tier.name}</span>
                </p>
                <h3 className="text-2xl leading-8 font-semibold text-primary">{p.title}</h3>
                <p className="display tabular text-[1.875rem] leading-[38px] tracking-normal text-primary">
                  <span className="text-[0.45em] text-secondary">Rs </span>
                  {p.amount.toLocaleString("en-US")}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </Chapter>
  );
}
