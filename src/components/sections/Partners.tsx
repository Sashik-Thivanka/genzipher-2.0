import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 7: outside the east door at dawn, four broken tablets half-buried in
 * the sand, one per partner category. This list is their copy.
 */
export function Partners() {
  const c = site.partners;
  return (
    <Chapter id="partners" index={7} veil="left" hold={0.8} className="flex min-h-[130svh] items-center py-[16vh]">
      <div data-chapter-anchor className="shell relative">
        <div className="max-w-[40rem]">
          <SectionHeading id="partners" index={7} title={c.heading} />
          <ul className="mt-12 grid gap-6 sm:grid-cols-2">
            {c.categories.map((cat, i) => (
              <li key={cat.name}>
                <CarvedCopy id={`partner-${i}`} className="border-t border-line pt-4">
                  <h3 className="display text-[1.375rem] leading-[1.25] text-primary">{cat.name}</h3>
                  {cat.partners.length ? (
                    <ul className="mt-2 text-sm text-primary/90">
                      {cat.partners.map((p) => (
                        <li key={p.name}>{p.url ? <a href={p.url}>{p.name}</a> : p.name}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="label mt-2 text-secondary">{cat.reveal ?? c.pending}</p>
                  )}
                </CarvedCopy>
              </li>
            ))}
          </ul>
          <p data-depth className="mt-12 max-w-[34rem] text-base leading-[1.6] text-secondary">
            {c.preReveal}
          </p>
          <a
            data-depth
            href="#contact"
            className="label-micro mt-8 inline-flex rounded-full border border-strong px-8 py-5 text-primary transition-colors duration-150 hover:bg-primary hover:text-canvas"
          >
            {c.contactLabel}
          </a>
        </div>
      </div>
    </Chapter>
  );
}
