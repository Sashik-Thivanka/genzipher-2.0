import { site } from "@/content/site";
import { ActionButton } from "@/components/ui/ActionButton";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 3: before the pylon, between its colossi, the call to enter. Its copy sits over the gate's
 * busy, torchlit carvings, so it alone has a soft gradient behind it (no edge: not a card) and
 * brighter body text.
 */
export function Call() {
  const c = site.call;
  return (
    <Chapter id="call" index={3} className="flex min-h-[115svh] items-center py-[16vh]">
      <div className="shell relative flex flex-col items-center text-center">
        {/* First, so the text paints over it; it rises and recedes with the text. */}
        <div aria-hidden data-depth data-call-backdrop className="call-backdrop" />
        <SectionHeading id="call" index={3} title={c.heading} align="center" />
        <p data-depth className="lead mx-auto mt-6 max-w-[40rem] font-medium text-[var(--gz-text-on-slate)]">
          {c.copy}
        </p>
        <div data-depth className="mt-10">
          <ActionButton variant="oval" label={c.button} />
        </div>
      </div>
    </Chapter>
  );
}
