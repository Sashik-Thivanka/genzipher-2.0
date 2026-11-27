import { site, type Phase } from "@/content/site";
import { GATE_LINE } from "@/lib/journey";
import { Chapter } from "@/components/ui/Chapter";
import { RegisterCta, RegisterStatus } from "@/components/ui/RegisterCta";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { GateProgress } from "./GateProgress";

/** "2026-12-20" → "20 Dec 2026"; anything else (a range label) passes through. */
function formatDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Where a gate's details settle and leave, as fractions of the viewport.
 * They are fully in just before the gate opens at GATE_LINE, and start to
 * leave as the camera walks through that gate, about when the next one opens.
 */
const GATE_ENTER = GATE_LINE + 0.04;
const GATE_EXIT = GATE_LINE - 0.06;

/**
 * Chapter 3: the corridor of gates. Each phase is a gate: its numeral lights
 * as the camera reaches the 3D gate, and its details pass the camera with it.
 * The path and its lit markers stay behind as the trail of gates passed.
 */
export function Timeline() {
  const c = site.timeline;
  const phases: readonly Phase[] = c.phases;
  const datesPending = phases.every((p) => !p.date);
  return (
    <Chapter id="timeline" index={3} veil="left" className="py-[18vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 xl:col-span-6">
          <SectionHeading id="timeline" index={3} title={c.title} lead={c.lead} />
          {datesPending ? (
            <p data-depth className="mt-5 text-[0.9375rem] text-sandstone">
              {c.datesPending}
            </p>
          ) : null}

          <ol data-gates className="relative mt-20">
            {/* The path through the gates; GateProgress fills it with scroll. */}
            <span aria-hidden className="absolute top-2 bottom-[8vh] left-[0.3125rem] w-px bg-papyrus/15">
              <span data-gate-fill className="absolute inset-0 origin-top bg-gold" />
            </span>

            {phases.map((p) => (
              <li key={p.numeral} data-gate className="group relative pb-[14vh] pl-10 last:pb-[4vh] sm:pl-14">
                {/* Gate marker on the path: a lit diamond once the gate is open. */}
                <span
                  aria-hidden
                  className="absolute top-[0.85rem] left-0 size-[0.6875rem] rotate-45 border border-gold bg-gold transition-colors duration-500 group-[.is-closed]:bg-night"
                />
                <div data-depth data-depth-enter={GATE_ENTER} data-depth-exit={GATE_EXIT}>
                  <p className="flex items-baseline gap-5">
                    <span
                      aria-hidden
                      className="font-display text-4xl leading-none font-semibold text-gold transition-opacity duration-500 group-[.is-closed]:opacity-40 sm:text-5xl"
                    >
                      {p.numeral}
                    </span>
                    <span className="label flex flex-wrap gap-x-3 gap-y-1 text-sandstone">
                      <span className="sr-only">Gate {p.numeral}:</span>
                      <span>{p.mode}</span>
                      {p.meta ? (
                        <>
                          <span aria-hidden className="text-gold/60">
                            ·
                          </span>
                          <span>{p.meta}</span>
                        </>
                      ) : null}
                    </span>
                  </p>
                  <h3 className="display mt-4 text-[clamp(1.5rem,2.6vw,2.25rem)] text-papyrus">{p.title}</h3>
                  {p.date ? (
                    <p className="label mt-3 text-sandstone">
                      <time dateTime={p.date}>{formatDate(p.date)}</time>
                    </p>
                  ) : null}
                  <p className="mt-4 max-w-[30rem] leading-relaxed text-papyrus/75">{p.summary}</p>
                </div>
              </li>
            ))}
          </ol>

          <div data-depth className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-gold/20 pt-8">
            <RegisterCta variant="line" />
            <RegisterStatus className="max-w-[22rem]" />
          </div>
        </div>
      </div>
      <GateProgress />
    </Chapter>
  );
}
