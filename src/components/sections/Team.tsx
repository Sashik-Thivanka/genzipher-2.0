import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 6: through the east door at first light. The organisers, each with a cartouche. */
export function Team() {
  const c = site.team;
  return (
    <Chapter id="team" index={6} veil="left" className="flex min-h-[110svh] items-center py-[16vh]">
      <div className="shell relative">
        <SectionHeading id="team" index={6} title={c.title} lead={c.lead} />
        {!c.confirmed ? (
          <p data-depth className="mt-5 max-w-[36rem] text-[0.9375rem] text-sandstone">
            {c.provisional}
          </p>
        ) : null}

        <ul className="clear-rail mt-14 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {c.members.map((m, i) => {
            const first = m.name.split(" ")[0];
            return (
              <li
                key={m.name}
                data-depth
                data-depth-lag={i % 4}
                className="flex flex-col border border-gold/15 bg-[rgb(var(--veil-rgb)/0.66)] p-6"
              >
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
                    className="mt-6 self-start border-b border-gold/30 pb-0.5 text-sm text-papyrus/85 hover:border-gold hover:text-gold"
                  >
                    {/* Long addresses wrap at the @, never mid-word. */}
                    {m.email.split("@")[0]}
                    <wbr />@{m.email.split("@")[1]}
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
