import { chapters, site } from "@/content/site";
import { Wordmark } from "./Wordmark";

const QUICK = chapters.filter((c) => ["hackathon", "timeline", "prizes", "team"].includes(c.id));

export function SiteFooter() {
  const year = 2026;
  return (
    <footer className="relative border-t border-gold/12 bg-night/92">
      <div className="shell grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr] md:gap-8">
        <div className="flex flex-col gap-5">
          <Wordmark />
          <p className="max-w-[28rem] text-sm leading-relaxed text-sandstone">
            {site.event.tagline}. Organised by the {site.event.presenter}.
          </p>
          <p className="text-sm text-papyrus/80">
            Sponsorship and questions:{" "}
            <a
              href={`mailto:${site.sponsors.cta.email}`}
              className="underline decoration-gold/40 hover:text-gold hover:decoration-gold"
            >
              {site.sponsors.cta.email}
            </a>
          </p>
          <a
            href={site.contact.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-papyrus/80 underline decoration-gold/40 hover:text-gold hover:decoration-gold"
          >
            {site.contact.address}
            <span className="sr-only"> (opens Google Maps)</span>
          </a>
        </div>

        <nav aria-label="Footer">
          <h2 className="label text-gold">Explore</h2>
          <ul className="mt-5 flex flex-col gap-3">
            {QUICK.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="text-sm text-papyrus/80 hover:text-gold">
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="label text-gold">Follow</h2>
          <ul className="mt-5 flex flex-col gap-3">
            {site.contact.socials.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm text-papyrus/80 hover:text-gold">
                  {s.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="shell flex flex-col gap-2 border-t border-gold/8 py-6 text-xs text-sandstone/80 sm:flex-row sm:justify-between">
        <p>
          © {year} {site.event.presenter}
        </p>
        <p>This site uses no trackers or third-party scripts. Its temple is drawn in code.</p>
      </div>
    </footer>
  );
}
