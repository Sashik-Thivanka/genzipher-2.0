import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** Chapter 5: through the east door at first light. The organisers, each with a cartouche. */
export function Team() {
  const c = site.team;
  return (
    <Chapter id="team" index={5} veil="left" className="flex min-h-[110svh] items-center pt-[34vh] pb-[16vh]">
      {/* The shot frames this block; the room above it is the walk through the east door. */}
      <div data-chapter-anchor className="shell relative">
        <SectionHeading id="team" index={5} title={c.title} lead={c.lead} />
        {!c.confirmed ? (
          <p data-depth className="label mt-6 max-w-[36rem] text-secondary">
            {c.provisional}
          </p>
        ) : null}

        <ul className="clear-rail mt-14 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {c.members.map((m, i) => {
            const first = m.name.split(" ")[0];
            const [local, domain] = "email" in m && m.email ? m.email.split("@") : [];
            return (
              <li
                key={m.name}
                data-depth
                data-depth-lag={i % 4}
                data-depth-exit="0.62"
                className="flex flex-col rounded-lg border border-line bg-[rgb(var(--veil-rgb)/0.72)] p-6"
              >
                {/* The first name in a cartouche, like a royal name on a temple wall. */}
                <span className="inline-flex h-12 items-center self-start rounded-full border border-line-bright px-4">
                  <span aria-hidden className="font-glyph text-[1.35rem] leading-none tracking-[0.08em] text-primary">
                    {transliterate(first)}
                  </span>
                </span>
                <h3 className="mt-7 text-2xl leading-8 font-semibold text-primary">{m.name}</h3>
                <p className="label mt-2 text-secondary">{m.role}</p>
                {local ? (
                  <a
                    href={`mailto:${local}@${domain}`}
                    className="mt-6 self-start text-sm text-secondary underline decoration-line-bright underline-offset-4 hover:text-primary hover:decoration-strong"
                  >
                    {/* Long addresses wrap at the @, never mid-word. */}
                    {local}
                    <wbr />@{domain}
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
