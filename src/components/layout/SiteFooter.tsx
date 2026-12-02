import { site } from "@/content/site";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  const year = 2026;
  return (
    <footer className="relative border-t border-line bg-canvas">
      <div className="shell grid gap-12 py-16 md:grid-cols-[2fr_1fr] md:gap-8">
        <div className="flex flex-col gap-5">
          <Wordmark />
          <p className="max-w-[28rem] text-sm leading-[22px] text-secondary">
            {site.event.tagline}. Organised by the {site.event.presenter}. CSSL, the Computer Society of Sri Lanka, is the
            professional body for IT professionals in Sri Lanka.
          </p>
          <p className="text-sm text-secondary">
            Sponsorship and questions:{" "}
            <a
              href={`mailto:${site.sponsors.cta.email}`}
              className="text-primary underline decoration-line-bright hover:decoration-strong"
            >
              {site.sponsors.cta.email}
            </a>
          </p>
          <a
            href={site.contact.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-secondary underline decoration-line-bright hover:text-primary hover:decoration-strong"
          >
            {site.contact.address}
            <span className="sr-only"> (opens Google Maps)</span>
          </a>
        </div>

        <div>
          <h2 className="label text-secondary">Follow</h2>
          <ul className="mt-5 flex flex-col gap-3">
            {site.contact.socials.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:text-honour">
                  {s.name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="shell flex flex-col gap-2 border-t border-hairline py-6 text-xs text-secondary sm:flex-row sm:justify-between">
        <p>
          © {year} {site.event.presenter}
        </p>
        <p>This site uses no trackers or third-party scripts. Its temple is drawn in code.</p>
      </div>
    </footer>
  );
}
