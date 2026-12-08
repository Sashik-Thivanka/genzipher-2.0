import { site } from "@/content/site";
import { transliterate } from "@/lib/glyphs";
import { Chapter } from "@/components/ui/Chapter";
import { SectionHeading } from "@/components/ui/SectionHeading";

const link = "text-sm text-secondary underline decoration-line-bright underline-offset-4 hover:text-primary hover:decoration-strong";

/** Chapter 9: the organisers, at sunrise over the pyramids. */
export function Contact() {
  const c = site.contact;
  return (
    <Chapter id="contact" index={9} veil="left" deep className="flex min-h-[110svh] items-end pt-[30vh] pb-[12vh]">
      <div data-chapter-anchor className="shell relative w-full">
        <SectionHeading id="contact" index={9} title={c.heading} />
        <ul className="clear-rail mt-12 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {c.people.map((p, i) => {
            const [local, domain] = "email" in p && p.email ? p.email.split("@") : [];
            return (
              <li key={p.name} data-depth data-depth-lag={i} className="flex flex-col rounded-lg border border-line bg-[rgb(var(--veil-rgb)/0.72)] p-6">
                {/* The first name in a cartouche, like a royal name on a temple wall. */}
                <span className="inline-flex h-12 items-center self-start rounded-full border border-line-bright px-4">
                  <span aria-hidden className="font-glyph text-[1.35rem] leading-none tracking-[0.08em] text-primary">
                    {transliterate(p.name.split(" ")[0])}
                  </span>
                </span>
                <h3 className="mt-6 text-2xl leading-8 font-semibold text-primary">{p.name}</h3>
                <p className="label mt-2 text-secondary">{p.role}</p>
                {local || ("phone" in p && p.phone) ? (
                  <div className="mt-5 flex flex-col items-start gap-2">
                    {local ? (
                      <a href={`mailto:${p.email}`} className={link}>
                        {local}
                        <wbr />@{domain}
                      </a>
                    ) : null}
                    {"phone" in p && p.phone ? (
                      <a href={`tel:${p.phone.replace(/\s/g, "")}`} className={link}>
                        {p.phone}
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}
