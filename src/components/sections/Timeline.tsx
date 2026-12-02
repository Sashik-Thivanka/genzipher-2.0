import { site, type Phase } from "@/content/site";
import { GATE_LINE } from "@/lib/journey";
import { Chapter } from "@/components/ui/Chapter";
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
 * Chapter 2: the corridor of gates, as the design system's Timeline Items.
 * GateProgress sets each gate's status as the camera reaches it: upcoming
 * (a hollow node, quiet title), current (a gold-haloed node and a gold
 * date line) and done (a filled node). The path fills behind the camera; the
 * details pass the camera with their gate.
 */
export function Timeline() {
  const c = site.timeline;
  const phases: readonly Phase[] = c.phases;
  const datesPending = phases.every((p) => !p.date);
  return (
    <Chapter id="timeline" index={2} veil="left" className="py-[18vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 xl:col-span-6">
          <SectionHeading id="timeline" index={2} title={c.title} lead={c.lead} />
          {datesPending ? (
            <p data-depth className="label mt-6 text-secondary">
              {c.datesPending}
            </p>
          ) : null}

          <ol data-gates className="relative mt-20">
            {/* The rail through the gates; GateProgress fills it with scroll. */}
            <span aria-hidden className="absolute top-3 bottom-[8vh] left-[7px] w-[2px] bg-line">
              <span data-gate-fill className="absolute inset-0 origin-top bg-strong" />
            </span>

            {phases.map((p) => (
              <li key={p.numeral} data-gate className="group relative pb-[14vh] pl-10 last:pb-[4vh] sm:pl-12">
                {/* The node: hollow until the gate opens, haloed while it is the current gate, then filled. */}
                <span
                  aria-hidden
                  className="absolute top-[0.625rem] left-0 size-4 rounded-full border-[1.5px] border-strong bg-strong transition-[background-color,border-color,box-shadow] duration-500 group-[.is-closed]:border-line-bright group-[.is-closed]:bg-canvas group-[.is-current]:border-brand group-[.is-current]:bg-brand group-[.is-current]:shadow-[0_0_0_6px_rgb(205_163_111/0.35)]"
                />
                <div data-depth data-depth-enter={GATE_ENTER} data-depth-exit={GATE_EXIT}>
                  <p className="label text-secondary group-[.is-current]:text-intent">
                    <span>Gate {p.numeral}</span>
                    {p.date ? (
                      <>
                        <span aria-hidden> · </span>
                        <time dateTime={p.date}>{formatDate(p.date)}</time>
                      </>
                    ) : null}
                    <span aria-hidden> · </span>
                    <span>{p.mode}</span>
                    {p.meta ? (
                      <>
                        <span aria-hidden> · </span>
                        <span>{p.meta}</span>
                      </>
                    ) : null}
                  </p>
                  <h3 className="display mt-2 text-[clamp(1.875rem,2.6vw,2.25rem)] leading-10 tracking-[-0.01em] text-primary transition-colors duration-500 group-[.is-closed]:text-secondary">
                    {p.title}
                  </h3>
                  <p className="mt-2 max-w-[30rem] text-sm leading-[22px] text-secondary">{p.summary}</p>
                </div>
              </li>
            ))}
          </ol>

        </div>
      </div>
      <GateProgress />
    </Chapter>
  );
}
