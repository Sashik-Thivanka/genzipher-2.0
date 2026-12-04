import { site } from "@/content/site";
import { CarvedCopy } from "@/components/ui/CarvedCopy";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 5: the Hall of Ma'at. Anubis weighs the two rounds: each is
 * carved on a stela beside his shrine, and the camera stops at each
 * (data-waypoint) while the balance before him swings.
 */
export function Format() {
  const c = site.format;
  return (
    <Chapter id="format" index={5} veil="bottom" className="py-[18vh]">
      <div className="shell relative">
        <div data-chapter-anchor>
          <SectionHeading id="format" index={5} title={c.heading} />
        </div>
        <div className="mt-[60vh] grid gap-x-10 gap-y-[40vh] lg:grid-cols-2 lg:gap-y-0">
          {c.rounds.map((r, i) => (
            <article key={r.name} data-waypoint={i === 0 ? "round1" : "round2"} data-hold="0.8" className={i === 1 ? "lg:mt-[50vh]" : ""}>
              <CarvedCopy id={`round-${i}`} className="max-w-[34rem]">
                <h3 className="display text-[clamp(1.625rem,2.2vw,2rem)] leading-[1.2] text-primary">{r.name}</h3>
                <dl className="mt-5 flex flex-col gap-3">
                  {r.facts.map((f) => (
                    <div key={f.label}>
                      <dt className="label text-secondary">{f.label}</dt>
                      <dd className="mt-1 text-[0.9375rem] leading-[1.55] text-primary/90">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <h4 className="label mt-7 text-intent">{c.criteriaLabel}</h4>
                <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-[0.9375rem] leading-[1.55] text-secondary marker:text-secondary">
                  {r.criteria.map((k) => (
                    <li key={k.name}>
                      <strong className="font-semibold text-primary">{k.name}</strong> - {k.text}
                    </li>
                  ))}
                </ol>
              </CarvedCopy>
            </article>
          ))}
        </div>
      </div>
    </Chapter>
  );
}
