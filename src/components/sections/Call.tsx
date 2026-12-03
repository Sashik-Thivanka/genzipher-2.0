import { site } from "@/content/site";
import { ActionButton } from "@/components/ui/ActionButton";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 3: before the pylon, between its colossi, the call to enter. */
export function Call() {
  const c = site.call;
  return (
    <Chapter id="call" index={3} veil="center" className="flex min-h-[115svh] items-center py-[16vh]">
      <div className="shell relative flex flex-col items-center text-center">
        <SectionHeading id="call" index={3} title={c.heading} align="center" />
        <p data-depth className="lead mx-auto mt-6 max-w-[40rem]">
          {c.copy}
        </p>
        <div data-depth className="mt-10">
          <ActionButton variant="oval" label={c.button} />
        </div>
      </div>
    </Chapter>
  );
}
