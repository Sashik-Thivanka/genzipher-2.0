import { site, type SponsorTier } from "@/content/site";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

const COLS = { 1: "grid-cols-1", 3: "grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4" } as Record<number, string>;

/** Chapter 6: past the scale, toward the east door. Patrons, or the slots waiting for them. */
export function Sponsors() {
  const c = site.sponsors;
  // Widen from the literal content type: tiers gain sponsors as they sign.
  const tiers: readonly SponsorTier[] = c.tiers;
  return (
    <Chapter id="sponsors" index={6} className="flex min-h-[115svh] items-center py-[16vh]">
      <div aria-hidden className="scrim scrim-right" />
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 lg:col-start-6 xl:col-span-6 xl:col-start-7">
          <SectionHeading id="sponsors" index={6} kicker={c.kicker} title={c.title} lead={c.lead} />

          <div className="mt-14 flex flex-col gap-10">
            {tiers.map((tier) => {
              const slots = tier.sponsors.length ? tier.sponsors.length : tier.openSlots;
              return (
                <section key={tier.name} data-reveal aria-label={tier.name}>
                  <h3 className="label text-gold">{tier.name}</h3>
                  <ul className={`mt-4 grid gap-3 ${COLS[slots] ?? "grid-cols-2 sm:grid-cols-3"}`}>
                    {tier.sponsors.length
                      ? tier.sponsors.map((s) => (
                          <li key={s.name} className="grid aspect-[5/2] place-items-center border border-gold/20 bg-night/60 p-4">
                            {s.url ? (
                              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-display text-papyrus">
                                {s.name}
                              </a>
                            ) : (
                              <span className="font-display text-papyrus">{s.name}</span>
                            )}
                          </li>
                        ))
                      : Array.from({ length: slots }, (_, i) => (
                          <li
                            key={i}
                            className={`grid place-items-center border border-dashed border-gold/25 bg-night/45 p-3 ${
                              slots === 1 ? "aspect-[5/1]" : "aspect-[5/2]"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 text-sandstone/75">
                              <span aria-hidden className="font-glyph text-xl leading-none text-gold/45">
                                𓍷
                              </span>
                              <span className="label hidden text-[0.625rem] sm:inline">Open slot</span>
                              <span className="sr-only sm:hidden">Open slot</span>
                            </span>
                          </li>
                        ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <div data-reveal className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
            <CartoucheLink href={c.cta.href}>{c.cta.label}</CartoucheLink>
            <p className="text-sm text-papyrus/65">Packages for title, gold and partner patrons.</p>
          </div>
        </div>
      </div>
    </Chapter>
  );
}
