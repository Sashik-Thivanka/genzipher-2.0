import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { DoorCounter } from "./DoorCounter";
import { GateProgress } from "./GateProgress";

/**
 * Chapter 4: the corridor of six doors, one per milestone. Each door's slab
 * is carved with its milestone and crumbles to sand as the camera walks
 * through. This list is the slabs' copy: each item is also the camera's
 * waypoint before its door (data-gate) and holds it there while read. Each
 * item takes the same height, whatever its copy's length, so the doors come
 * at an even pace.
 */
export function Journey() {
  const c = site.journey;
  return (
    <Chapter id="journey" index={4} veil="left" className="py-[18vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 xl:col-span-6">
          {/* The chapter's shot frames its heading at the corridor's mouth; the doors are waypoints after it. */}
          <div data-chapter-anchor>
            <p data-depth className="label text-secondary">
              {c.preTitle}
            </p>
            <SectionHeading id="journey" index={4} title={c.heading} lead={c.subtext} className="mt-4" />
          </div>

          <ol data-gates className="relative mt-[60vh]">
            <span aria-hidden data-gate-mark className="absolute top-3 bottom-[8vh] left-[7px] w-[2px] bg-line">
              <span data-gate-fill className="absolute inset-0 origin-top bg-strong" />
            </span>
            {c.milestones.map((m, i) => (
              <li key={m.title} data-gate data-hold="0.35" className="group relative min-h-[85vh] pl-10 last:min-h-0 last:pb-[6vh] sm:pl-12">
                <span
                  aria-hidden
                  data-gate-mark
                  className="absolute top-[0.625rem] left-0 size-4 rounded-full border-[1.5px] border-strong bg-canvas transition-[background-color,border-color,box-shadow] duration-500 group-[.is-next]:border-brand group-[.is-next]:bg-brand group-[.is-next]:shadow-[0_0_0_6px_rgb(205_163_111/0.35)]"
                />
                <CarvedCopy id={`door-${i}`}>
                  <p className="label text-secondary group-[.is-next]:text-intent">
                    <time dateTime={m.at}>{m.when}</time>
                  </p>
                  <h3 className="display mt-2 text-[clamp(1.75rem,2.4vw,2.125rem)] leading-[1.15] text-primary">{m.title}</h3>
                  <p data-measure className="mt-3 max-w-[32rem] text-[0.9375rem] leading-[1.6] text-secondary">
                    {"heading" in m && m.heading ? <strong className="font-semibold text-primary">{m.heading} </strong> : null}
                    {m.copy}
                  </p>
                </CarvedCopy>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <GateProgress />
      <DoorCounter />
    </Chapter>
  );
}
