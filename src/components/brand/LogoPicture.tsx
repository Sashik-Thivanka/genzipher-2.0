import type { Ref } from "react";

/** The bronze logo, pre-encoded at four widths (AVIF, with WebP for older browsers). */
const LOGO_WIDTHS = [480, 800, 1200, 1600];
const logoSet = (ext: string) => LOGO_WIDTHS.map((w) => `/brand/genzipher-logo-${w}.${ext} ${w}w`).join(", ");
/** The logo's width on the page: `--hero-logo-w` in globals.css, which the hero and the preloader share. */
const LOGO_SIZES = "(orientation: portrait) min(90vw, 64rem), min(72vw, 64rem)";
/** The trimmed logo's own proportions. */
export const LOGO_W = 1895;
export const LOGO_H = 319;

/**
 * The bronze GENZIPHER 2.0 logo, filling its box. The hero and the preloader set it in the same
 * slot (`.hero-logo-slot`), so the preloader's logo is the hero's when it lets go, and the
 * browser picks the same file for both. The header sets it small: it passes its own `sizes`
 * and lets the browser fetch it at normal priority.
 */
export function LogoPicture({
  alt,
  className = "",
  imgRef,
  sizes = LOGO_SIZES,
  priority = true,
}: {
  alt: string;
  className?: string;
  imgRef?: Ref<HTMLImageElement>;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <picture>
      <source type="image/avif" srcSet={logoSet("avif")} sizes={sizes} />
      {/* Already encoded per width and format, so it skips next/image's on-request optimizer. */}
      <img
        ref={imgRef}
        src="/brand/genzipher-logo-800.webp"
        srcSet={logoSet("webp")}
        sizes={sizes}
        width={LOGO_W}
        height={LOGO_H}
        alt={alt}
        fetchPriority={priority ? "high" : "auto"}
        draggable={false}
        className={`block h-full w-full select-none ${className}`}
      />
    </picture>
  );
}
