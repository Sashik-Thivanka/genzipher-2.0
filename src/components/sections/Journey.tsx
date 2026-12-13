import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { DoorCounter } from "./DoorCounter";
import { GateProgress } from "./GateProgress";

/**
 * Chapter 4: the corridor of six doors, one per milestone. Each door's slab
 * is carved with its milestone. This list is the slabs' copy: each item is
 * also the camera's waypoint before its door (data-gate), which holds it
 * there for over half a screen of scroll: the first half to read the door whole,
 * the second to watch it sink into the floor before walking through. Each
 * item takes the same height, whatever its copy's length, so the doors come
 * at an even pace.
 */
export function Journey() {
  const c = site.journey;
  return (
    <Chapter id="journey" index={4} className="py-[18vh]">
      <div className="shell relative grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-7 xl:col-span-6">
          {/* The chapter's shot frames its heading at the corridor's mouth; the doors are waypoints after it. */}
          <div data-chapter-anchor>
            <p data-depth className="label text-secondary">
              {c.preTitle}
            </p>
            <SectionHeading id="journey" index={4} title={c.heading} lead={c.subtext} className="mt-4" />
          </div>

          {/* No track of its own down the side: the chapter rail is the page's one progress mark. */}
          <ol data-gates className="relative mt-[60vh]">
            {c.milestones.map((m, i) => (
              <li key={m.title} data-gate data-hold="0.56" className="group relative min-h-[95vh] last:min-h-0 last:pb-[6vh]">
                <CarvedCopy id={`door-${i}`}>
                  {/* pre-line: a date may carry a line break of its own (site.ts), as its carving does. */}
                  <p className="label whitespace-pre-line text-secondary group-[.is-next]:text-intent">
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
