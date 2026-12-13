import { site } from "@/content/site";
import { LogoPicture } from "@/components/brand/LogoPicture";

/** The sign-off logo's width on the page (see below). */
const FOOTER_LOGO_SIZES = "92vw";

const link = "text-sm text-primary underline decoration-line-bright underline-offset-4 hover:text-honour hover:decoration-strong";

/**
 * The page's end: the tagline, how to reach the organisers, where to follow, the
 * copyright, then the bronze logo across the page as the sign-off, its lower half
 * cut by the page's edge. It rises over the chapter rail (z-30) as it scrolls in;
 * the header stays on top.
 */
export function SiteFooter() {
  return (
    <footer className="relative z-[35] overflow-hidden border-t border-line bg-canvas">
      <div className="shell grid gap-12 pt-20 pb-16 md:grid-cols-12 md:gap-6">
        <div className="md:col-span-5">
          <p className="display max-w-[22rem] text-xl leading-[1.4] text-balance text-primary">{site.event.tagline}</p>
        </div>

        <div className="md:col-span-2 md:col-start-6">
          <h2 className="label text-secondary">Quick links</h2>
          <ul className="mt-5 flex flex-col gap-3">
            {site.footer.quickLinks.map((l) => (
              <li key={l.href + l.label}>
                <a href={l.href} className="text-sm text-primary hover:text-honour">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3 md:col-start-8">
          <h2 className="label text-secondary">Find us</h2>
          <ul className="mt-5 flex flex-col gap-3">
            <li>
              <a href={site.contact.mapUrl} target="_blank" rel="noopener noreferrer" className={`${link} block max-w-[22rem] leading-[22px] whitespace-pre-line`}>
                {site.contact.address}
                <span className="sr-only"> (opens Google Maps)</span>
              </a>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 md:col-start-11">
          <h2 className="label text-secondary">Follow</h2>
          <ul className="mt-5 flex flex-col gap-3">
            {site.contact.socials.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:text-honour">
                  <span className="block">{s.name}</span>
                  <span className="block text-xs text-secondary">{s.handle}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="shell flex flex-col gap-2 border-t border-hairline py-6 text-xs text-secondary sm:flex-row sm:justify-center">
        <p>{site.footer.copyright}</p>
      </div>

      {/*
        The sign-off: the hero's lockup nearly across the page, its lower half below the page's edge
        (the footer clips it), so the name's foot is cut and its sponsor line falls out of view.
        The margin is half the box's height: 92vw × 597 / 2334 / 2.
      */}
      <div className="mx-auto mt-6 -mb-[11.77vw] aspect-[2334/597] w-[92vw]">
        <LogoPicture alt={site.event.name} sizes={FOOTER_LOGO_SIZES} priority={false} />
      </div>
    </footer>
  );
}
