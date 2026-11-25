import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 1: the avenue of obelisks. What GenZipher is, in three moves. */
export function Intro() {
  const c = site.intro;
  return (
    <Chapter id="hackathon" index={1} className="flex min-h-[115svh] items-center py-[16vh]">
      <div aria-hidden className="scrim scrim-left" />
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 xl:col-span-6">
          <SectionHeading id="hackathon" index={1} kicker={c.kicker} title={c.title} lead={c.lead} />
          <p data-reveal className="mt-5 max-w-[36rem] leading-relaxed text-papyrus/70">
            {c.body}
          </p>
        </div>

        <ul className="col-span-12 mt-16 grid gap-x-10 gap-y-10 sm:grid-cols-3 lg:col-span-10 xl:col-span-9">
          {c.pillars.map((p) => (
            <li key={p.title} data-reveal className="border-t border-gold/25 pt-6">
              <span aria-hidden className="font-glyph text-4xl leading-none text-gold">
                {p.glyph}
              </span>
              <h3 className="display mt-5 text-2xl text-papyrus">{p.title}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-papyrus/70">{p.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </Chapter>
  );
}
