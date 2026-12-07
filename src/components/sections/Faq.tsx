import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 8: questions answered over the dawn desert, every answer open; the veil deepens against the sunrise. */
export function Faq() {
  const c = site.faq;
  return (
    <Chapter id="faq" index={8} veil="left" deep className="py-[18vh]">
      <div data-chapter-anchor className="shell relative">
        <div className="max-w-[44rem]">
          <SectionHeading id="faq" index={8} title={c.heading} />
          <dl className="mt-14 flex flex-col gap-10">
            {c.items.map((item, i) => (
              <div key={item.q} data-depth data-depth-lag={i % 2} className="border-t border-line pt-5">
                <dt className="font-display text-[1.375rem] leading-[1.3] text-primary">{item.q}</dt>
                <dd className="mt-3 text-base leading-[1.6] text-secondary">{item.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Chapter>
  );
}
