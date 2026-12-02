import { site, type SponsorTier } from "@/content/site";
import { Cta } from "@/components/ui/Cta";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 4: across the hall toward the east door. Patrons, and the places still open. */
export function Sponsors() {
  const c = site.sponsors;
  // Widen from the literal content type: tiers gain sponsors as they sign.
  const tiers: readonly SponsorTier[] = c.tiers;
  const mailto = `mailto:${c.cta.email}?subject=${encodeURIComponent(c.cta.subject)}`;
  return (
    <Chapter id="sponsors" index={4} veil="right" className="flex min-h-[110svh] items-center py-[16vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div data-chapter-anchor className="clear-rail col-span-12 lg:col-span-7 lg:col-start-6 xl:col-span-6 xl:col-start-7">
          <SectionHeading id="sponsors" index={4} title={c.title} lead={c.lead} />

          <ul className="mt-10 border-b border-line">
            {tiers.map((tier, i) => (
              <li key={tier.name} data-depth data-depth-lag={i} className="flex flex-col gap-2 border-t border-line py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
                <h3 className="text-2xl leading-8 font-semibold text-primary">{tier.name}</h3>
                <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                  {tier.sponsors.map((s) =>
                    s.url ? (
                      <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="text-base text-primary hover:text-honour">
                        {s.name}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span key={s.name} className="text-base text-primary">
                        {s.name}
                      </span>
                    ),
                  )}
                  {tier.openSlots > 0 ? (
                    <span className="label text-secondary">
                      {tier.openSlots === 1 ? "1 place open" : `${tier.openSlots} places open`}
                    </span>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>

          <div data-depth className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Cta href={mailto}>{c.cta.label}</Cta>
            <a href={mailto} className="text-sm text-secondary underline decoration-line-bright underline-offset-4 hover:text-primary hover:decoration-strong">
              {c.cta.email}
            </a>
          </div>
        </div>
      </div>
    </Chapter>
  );
}
