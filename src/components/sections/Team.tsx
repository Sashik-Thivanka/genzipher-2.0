import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 7: through the east door at first light. The organisers, each with a cartouche. */
export function Team() {
  const c = site.team;
  return (
    <Chapter id="team" index={7} className="flex min-h-[110svh] items-center py-[16vh]">
      <div aria-hidden className="scrim scrim-left scrim-warm" />
      <div className="shell relative">
        <SectionHeading id="team" index={7} kicker={c.kicker} title={c.title} lead={c.lead} />

        <ul className="mt-16 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {c.members.map((m) => {
            const first = m.name.split(" ")[0];
            return (
              <li key={m.name} data-reveal className="flex flex-col border border-gold/15 bg-[rgb(30_16_9/0.62)] p-6">
                {/* The first name in a cartouche, like a royal name on a temple wall. */}
                <span className="relative mr-3 inline-flex h-12 items-center self-start rounded-full border border-gold/45 px-4">
                  <span aria-hidden className="font-glyph text-[1.35rem] leading-none tracking-[0.08em] text-gold/90">
                    {transliterate(first)}
                  </span>
                  <span aria-hidden className="absolute top-1/2 -right-2 h-[62%] w-[3px] -translate-y-1/2 rounded-full bg-gold/45" />
                </span>
                <h3 className="display mt-7 text-xl text-papyrus">{m.name}</h3>
                <p className="label mt-2 text-sandstone">{m.role}</p>
                {"email" in m && m.email ? (
                  <a
                    href={`mailto:${m.email}`}
                    className="mt-6 self-start border-b border-gold/30 pb-0.5 text-sm break-all text-papyrus/80 hover:border-gold hover:text-gold"
                  >
                    {m.email}
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}
