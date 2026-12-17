import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function Partners() {
  const { heading, sponsors } = site.partners;
  return (
    <Chapter id="partners" index={7} veil="left" className="flex min-h-[110svh] flex-col justify-center py-[18vh]">
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="partners" index={7} title={heading} align="center" />
        <ul className="mx-auto mt-8 grid max-w-[44rem] grid-cols-2 gap-3 sm:gap-5">
          {sponsors.map((sponsor) => {
            const title = sponsor.role === "Title Partner";
            const logo = (
              // eslint-disable-next-line @next/next/no-img-element -- supplied partner SVGs
              <img
                src={sponsor.logo}
                alt={sponsor.name}
                width={sponsor.width}
                height={sponsor.height}
                className="h-full w-full object-contain"
              />
            );
            return (
              <li
                key={sponsor.name}
                className={`flex flex-col items-center justify-center gap-3 rounded-md bg-[var(--gz-bg-surface)]/80 px-2 text-center sm:gap-4 ${
                  title ? "col-span-2 w-[76%] justify-self-center py-6 sm:py-8" : "py-5 sm:py-6"
                }`}
              >
                <h3 className="grid place-items-center font-display text-[clamp(0.875rem,2.6vw,1.25rem)] leading-tight text-honour max-[370px]:min-h-[2.5em]">
                  {sponsor.role}
                </h3>
                <div className={title ? "h-[clamp(3.5rem,14vw,6rem)] w-[76%]" : "h-[clamp(3rem,10vw,4.5rem)] w-[80%]"}>
                  {sponsor.url ? (
                    <a href={sponsor.url} target="_blank" rel="noopener noreferrer" className="block h-full">
                      {logo}
                    </a>
                  ) : (
                    logo
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}
