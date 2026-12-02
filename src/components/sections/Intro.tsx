import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

const ROMAN = ["I", "II", "III", "IV"];

/**
 * Chapter 1: the avenue of sphinxes. What GenZipher is, in three moves, set
 * like the design system's principles: a strong hairline, a gold Cagliostro
 * numeral, a short head and one line of text.
 */
export function Intro() {
  const c = site.intro;
  return (
    <Chapter id="hackathon" index={1} veil="left" className="flex min-h-[115svh] items-center py-[16vh]">
      <div className="shell relative">
        <div className="max-w-[44rem]">
          <SectionHeading id="hackathon" index={1} title={c.title} lead={c.lead} />
        </div>

        <ul className="mt-16 grid gap-x-8 gap-y-10 sm:grid-cols-3 lg:max-w-[58rem]">
          {c.pillars.map((p, i) => (
            <li key={p.title} data-depth data-depth-lag={i} className="border-t border-strong pt-5">
              <span aria-hidden className="font-display text-4xl leading-[44px] text-intent">
                {ROMAN[i]}
              </span>
              <h3 className="display mt-3 text-[1.625rem] leading-9 tracking-normal text-primary">{p.title}</h3>
              <p className="mt-2 text-base leading-[24px] text-secondary">{p.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </Chapter>
  );
}
