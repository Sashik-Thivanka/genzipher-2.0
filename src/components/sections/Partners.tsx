import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 7: outside the east door at dawn, four broken tablets half-buried in
 * the sand, one per partner category. This list is their copy; on a phone the
 * shot stands the tablets in the list's band, between the heading and the text.
 */
export function Partners() {
  const c = site.partners;
  return (
    <Chapter id="partners" index={7} veil="left" hold={0.8} className="flex min-h-[130svh] items-center py-[16vh]">
      <div data-chapter-anchor className="shell relative">
        <div className="max-w-[40rem]">
          <SectionHeading id="partners" index={7} title={c.heading} />
          {/* On a phone the list keeps a band of the view where the shot stands the carved tablets. */}
          <ul className="mt-6 grid grid-cols-2 content-start gap-x-4 gap-y-6 max-sm:min-h-[42svh] sm:mt-12 sm:gap-x-6">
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
          <p data-depth className="mt-4 max-w-[34rem] text-base leading-[1.6] text-secondary sm:mt-12">
            {c.preReveal}
          </p>
          {/* Fully in by the foot of a phone's view: the stop shows it under the tablets and the text. */}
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
    </Chapter>
  );
}
