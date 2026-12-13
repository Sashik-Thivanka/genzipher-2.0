import { site } from "@/content/site";
import { LogoPicture } from "@/components/brand/LogoPicture";

/** The footer logo's width on the page (its height is 26 and 32 px; see below). */
const FOOTER_LOGO_SIZES = "(min-width: 40rem) 190px, 155px";

const link = "text-sm text-primary underline decoration-line-bright underline-offset-4 hover:text-honour hover:decoration-strong";

/**
 * The page's end: the bronze logo (the header's and the hero's), who runs
 * GenZipher, how to reach them, where to follow, and the wordmark set at the
 * width of the page as an outline, cut by its edge.
 * It rises over the chapter rail (z-30) as it scrolls in; the header stays on top.
 */
export function SiteFooter() {
  return (
    <footer className="relative z-[35] overflow-hidden border-t border-line bg-canvas">
      <div className="shell grid gap-12 pt-20 pb-16 md:grid-cols-12 md:gap-6">
        <div className="flex flex-col gap-5 md:col-span-5">
          <span className="block aspect-[2334/392] h-[26px] self-start sm:h-[32px]">
            <LogoPicture alt={site.event.name} kind="name" sizes={FOOTER_LOGO_SIZES} priority={false} />
          </span>
          <p className="max-w-[26rem] text-sm leading-[22px] text-secondary">{site.event.tagline}</p>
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

      {/* The sign-off: the wordmark across the page in outline, its foot cut by the page's edge. */}
      <p
        aria-hidden
        className="-mb-[0.2em] text-center font-display text-[20vw] leading-[0.9] tracking-[-0.03em] whitespace-nowrap text-transparent select-none [-webkit-text-stroke:1px_var(--color-rule)]"
      >
        {site.event.wordmark}
      </p>
    </footer>
  );
}
