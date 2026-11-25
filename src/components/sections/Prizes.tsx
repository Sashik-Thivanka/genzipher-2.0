import { site, type Prize } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Prize metals are content colours (like medals), not UI accents. */
const METAL: Record<Prize["metal"], { color: string; name: string }> = {
  gold: { color: "#d4a73a", name: "Gold" },
  electrum: { color: "#d8d0b4", name: "Electrum" },
  copper: { color: "#c07a4f", name: "Copper" },
};

const PLACE = { 1: "First place", 2: "Second place", 3: "Third place" } as const;

/** Podium heights: a stepped pyramid, Djoser style, first place on the summit. */
const STEP = { 1: "lg:min-h-[22rem]", 2: "lg:min-h-[18.5rem]", 3: "lg:min-h-[16rem]" } as const;

/** Chapter 5: the Hall of Ma'at. The scale balances; the treasury is shown. */
export function Prizes() {
  const c = site.prizes;
  // Podium order on wide screens: second, first, third.
  const podium = [c.items[1], c.items[0], c.items[2]];
  return (
    <Chapter id="prizes" index={5} className="flex min-h-[125svh] flex-col justify-center py-[16vh]">
      <div aria-hidden className="scrim scrim-bottom" />
      <div className="shell relative">
        <SectionHeading id="prizes" index={5} kicker={c.kicker} title={c.title} lead={c.lead} />

        {/* Kept to the left two-thirds on wide screens: the scale stands on the right. */}
        <ol className="mt-20 grid items-end gap-4 lg:max-w-[58rem] lg:grid-cols-3 lg:gap-4">
          {podium.map((p) => {
            const metal = METAL[p.metal];
            return (
              <li
                key={p.place}
                data-reveal
                className={`relative flex flex-col justify-end border border-gold/15 bg-night/70 px-6 pt-10 pb-7 max-lg:order-(--order) ${STEP[p.place]}`}
                style={{ "--order": p.place } as React.CSSProperties}
              >
                {/* The metal's band along the top edge of the step. */}
                <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: metal.color }} />
                <p className="label flex items-center justify-between text-sandstone">
                  <span>{PLACE[p.place]}</span>
                  <span style={{ color: metal.color }}>{metal.name}</span>
                </p>
                <h3 className="display mt-6 text-[clamp(1.375rem,1.8vw,1.75rem)] text-papyrus">{p.title}</h3>
                <p
                  className="mt-6 font-display text-[clamp(2.25rem,3.4vw,3.25rem)] leading-none font-semibold tabular"
                  style={{ color: metal.color }}
                >
                  <span className="text-[0.42em] tracking-[0.1em] align-[0.55em] text-papyrus/70">Rs </span>
                  {p.amount.toLocaleString("en-US")}
                </p>
                <p className="mt-3 text-sm text-papyrus/65">{p.note}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </Chapter>
  );
}
