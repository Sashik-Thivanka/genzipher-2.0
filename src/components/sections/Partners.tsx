import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Every logo sits on the same plate, set by WealthOS's logo guide and carried over to every sponsor:
 * white on black (its monochrome option, the one that suits the dark page), never on the scene's
 * colours, with clear space on every side as deep as the logo is tall (the guide asks for at least
 * its mark's size). The plates share one size, from the widest logo's proportions. They take no part
 * in the page's depth motion, which fades and blurs what it moves: the guide allows no transparency,
 * filter or effect on the logo.
 */
const sponsors = site.partners.sponsors;
const WIDEST = Math.max(...sponsors.map((s) => s.width / s.height));
/** The plate: the logo's box (WIDEST × 1) with one logo height of clear space on every side. */
export const PLATE = { aspect: (WIDEST + 2) / 3, logoWidth: WIDEST / (WIDEST + 2), logoHeight: 1 / 3 } as const;

/** Chapter 7: the partners' logos over the dawn terrace, out of the east door toward the pyramids. */
export function Partners() {
  const c = site.partners;
  return (
    <Chapter id="partners" index={7} veil="left" className="flex min-h-[110svh] flex-col justify-center py-[18vh]">
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="partners" index={7} title={c.heading} />
        <ul className="mt-10 grid max-w-[40rem] grid-cols-1 gap-6 sm:mt-14 sm:grid-cols-2 lg:max-w-[60rem] lg:grid-cols-3">
          {sponsors.map((s) => {
            // eslint-disable-next-line @next/next/no-img-element -- a sponsor's own SVG, served as supplied
            const logo = <img src={s.logo} alt={s.name} width={s.width} height={s.height} className="h-full w-full object-contain" />;
            return (
              <li key={s.name} className="flex items-center justify-center bg-black" style={{ aspectRatio: PLATE.aspect }}>
                <span className="flex" style={{ width: `${PLATE.logoWidth * 100}%`, height: `${PLATE.logoHeight * 100}%` }}>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex h-full w-full">
                      {logo}
                    </a>
                  ) : (
                    logo
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}
