import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { StatValue } from "./StatValue";

/** Chapter 4: entering the Hall of Ma'at. The format in figures. */
export function Stats() {
  const c = site.stats;
  return (
    <Chapter id="numbers" index={4} className="flex min-h-[115svh] items-center py-[16vh]">
      <div aria-hidden className="scrim scrim-left" />
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <SectionHeading id="numbers" index={4} kicker={c.kicker} title={c.title} className="col-span-12 lg:col-span-6" />

        <dl className="col-span-12 mt-16 grid grid-cols-2 gap-x-6 lg:col-span-9 lg:grid-cols-3 lg:gap-x-10">
          {c.items.map((s) => (
            <div key={s.label} data-reveal className="flex flex-col border-t border-gold/25 pt-5 pb-10">
              <dt className="label order-2 mt-3 text-gold">{s.label}</dt>
              <dd className="order-1 font-display text-[clamp(2.25rem,4.6vw,4rem)] leading-none font-semibold text-papyrus">
                <StatValue
                  value={s.value}
                  prefix={"prefix" in s ? s.prefix : undefined}
                  suffix={"suffix" in s ? s.suffix : undefined}
                  display={"display" in s ? s.display : undefined}
                />
              </dd>
              <dd className="order-3 mt-2 text-sm leading-relaxed text-papyrus/65">{s.note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Chapter>
  );
}
