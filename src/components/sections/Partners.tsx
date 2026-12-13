import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 7: the partners' logos over the dawn terrace, out of the east door toward the pyramids. A
 * sponsor not yet revealed shows the placeholder mark and "To be revealed" in its place.
 */
export function Partners() {
  const c = site.partners;
  return (
    <Chapter id="partners" index={7} veil="left" className="flex min-h-[110svh] flex-col justify-center py-[18vh]">
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="partners" index={7} title={c.heading} />
        <ul className="mt-10 grid max-w-[40rem] grid-cols-2 gap-6 sm:mt-14 sm:gap-10">
          {c.sponsors.map((s, i) => (
            <li key={i} data-depth data-depth-lag={i} className="flex flex-col items-center justify-center gap-4 border-t border-line pt-8">
              {s ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex h-24 w-full items-center justify-center sm:h-28">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a sponsor's own logo file, served as is */}
                  <img src={s.logo} alt={s.name} className="max-h-full max-w-full object-contain" />
                </a>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small one-colour SVG mark */}
                  <img src={c.placeholderLogo} alt="" className="size-16 opacity-80 invert sm:size-20" />
                  <p className="label text-secondary">{c.pending}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Chapter>
  );
}
