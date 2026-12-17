/**
 * The bronze logo, pre-encoded per width (AVIF, with WebP for older browsers), in two cuts of the
 * same artwork: the full lockup, its "Powered by Wealth OS" line under the name, and the name
 * alone, for where the logo is set too small for that line to read (the header and the footer).
 */
const CUTS = {
  lockup: { file: "genzipher-logo", widths: [480, 800, 1200, 1600], fallback: 800, w: 2334, h: 597 },
  name: { file: "genzipher-name", widths: [320, 480, 640], fallback: 480, w: 2334, h: 392 },
} as const;
export type LogoKind = keyof typeof CUTS;

const srcSet = (kind: LogoKind, ext: string) => CUTS[kind].widths.map((w) => `/brand/${CUTS[kind].file}-${w}.${ext} ${w}w`).join(", ");
/** The logo's width on the page: `--hero-logo-w` in globals.css, which the hero and the preloader share. */
const LOGO_SIZES = "(orientation: portrait) min(90vw, 64rem), min(72vw, 64rem, 130vh)";
/** The temple uses the full lockup. The header and footer use the name alone. */
export function LogoPicture({
  alt,
  className = "",
  kind = "lockup",
  sizes = LOGO_SIZES,
  priority = true,
}: {
  alt: string;
  className?: string;
  kind?: LogoKind;
  sizes?: string;
  priority?: boolean;
}) {
  const cut = CUTS[kind];
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(kind, "avif")} sizes={sizes} />
      {/* Already encoded per width and format, so it skips next/image's on-request optimizer. */}
      <img
        src={`/brand/${cut.file}-${cut.fallback}.webp`}
        srcSet={srcSet(kind, "webp")}
        sizes={sizes}
        width={cut.w}
        height={cut.h}
        alt={alt}
        fetchPriority={priority ? "high" : "auto"}
        draggable={false}
        className={`block h-full w-full select-none ${className}`}
      />
    </picture>
  );
}
