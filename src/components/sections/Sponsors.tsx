import { site, type SponsorTier } from "@/content/site";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 5: past the scale, toward the east door. Patrons, and the places still open. */
export function Sponsors() {
  const c = site.sponsors;
  // Widen from the literal content type: tiers gain sponsors as they sign.
  const tiers: readonly SponsorTier[] = c.tiers;
  const mailto = `mailto:${c.cta.email}?subject=${encodeURIComponent(c.cta.subject)}`;
  return (
    <Chapter id="sponsors" index={5} veil="right" className="flex min-h-[110svh] items-center py-[16vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 lg:col-start-6 xl:col-span-6 xl:col-start-7 clear-rail">
          <SectionHeading id="sponsors" index={5} title={c.title} lead={c.lead} />

          <ul className="mt-12">
            {tiers.map((tier, i) => (
              <li
                key={tier.name}
                data-depth
                data-depth-lag={i}
                className="flex flex-col gap-2 border-t border-gold/20 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
              >
                <h3 className="font-display text-xl text-papyrus">{tier.name}</h3>
                <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                  {tier.sponsors.map((s) =>
                    s.url ? (
                      <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="font-display text-papyrus hover:text-gold">
                        {s.name}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span key={s.name} className="font-display text-papyrus">
                        {s.name}
                      </span>
                    ),
                  )}
                  {tier.openSlots > 0 ? (
                    <span className="label text-sandstone">
                      {tier.openSlots === 1 ? "1 place open" : `${tier.openSlots} places open`}
                    </span>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>

          <div data-depth className="mt-10 flex flex-col items-start gap-4 border-t border-gold/20 pt-8">
            <CartoucheLink href={mailto}>{c.cta.label}</CartoucheLink>
            <p className="text-sm text-papyrus/75">
              {c.packages}{" "}
              <a href={mailto} className="text-papyrus underline decoration-gold/50 hover:text-gold hover:decoration-gold">
                {c.cta.email}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </Chapter>
  );
}
