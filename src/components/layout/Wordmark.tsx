import Image from "next/image";
import { site } from "@/content/site";

/**
 * Logo (design system): the pyramid with the wedjat eye, then the wordmark in
 * Cagliostro with a gold "2.0". `compact` hides the name on
 * phones, leaving the mark (the header does this to make room for its button).
 */
export function Wordmark({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <Image src="/brand/mark.svg" alt="" width={22} height={22} unoptimized className="shrink-0" />
      <span
        className={`flex items-baseline gap-1 font-display text-[1.05rem] leading-none text-primary ${
          compact ? "max-sm:sr-only" : ""
        }`}
      >
        {site.event.wordmark}
        <span className="text-intent">{site.event.edition}</span>
      </span>
    </span>
  );
}
