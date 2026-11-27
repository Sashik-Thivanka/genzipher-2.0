import { site } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 2: before the temple pylon. Who runs GenZipher, set on the right so the gate stays in view. */
export function AboutCssl() {
  const c = site.cssl;
  return (
    <Chapter id="cssl" index={2} veil="right" className="flex min-h-[110svh] items-center py-[16vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-6 lg:col-start-7 xl:col-span-6 xl:col-start-7 clear-rail">
          <SectionHeading id="cssl" index={2} title={c.title} lead={c.lead} />
          <p data-depth className="mt-5 leading-relaxed text-papyrus/75">
            {c.body}
          </p>
        </div>
      </div>
    </Chapter>
  );
}
