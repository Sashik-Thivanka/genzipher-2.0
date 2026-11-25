import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 2: before the temple pylon. Who runs GenZipher, set on the right so the gate stays in view. */
export function AboutCssl() {
  const c = site.cssl;
  return (
    <Chapter id="cssl" index={2} className="flex min-h-[110svh] items-center py-[16vh]">
      <div aria-hidden className="scrim scrim-right" />
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-6 lg:col-start-7 xl:col-span-5 xl:col-start-8">
          <SectionHeading id="cssl" index={2} kicker={c.kicker} title={c.title} lead={c.lead} />
          <p data-reveal className="mt-5 leading-relaxed text-papyrus/70">
            {c.body}
          </p>
          <dl className="mt-12 grid gap-px">
            {c.marks.map((m) => (
              <div
                key={m.label}
                data-reveal
                className="flex flex-col gap-1 border-t border-gold/20 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
              >
                <dt className="label text-sandstone">{m.label}</dt>
                <dd className="font-display text-lg text-papyrus">{m.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Chapter>
  );
}
