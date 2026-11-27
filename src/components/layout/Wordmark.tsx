import { site } from "@/content/site";

/** Eye of Horus mark + wordmark. Cinzel sets the lowercase as small capitals. */
/** `compact` hides the name on phones, leaving the mark (the header does this to make room for its button). */
export function Wordmark({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <span aria-hidden className="font-glyph text-[1.6rem] leading-none text-gold">
        𓂀
      </span>
      <span className={`font-display text-[1.0625rem] font-semibold tracking-[0.06em] text-papyrus ${compact ? "max-sm:sr-only" : ""}`}>
        {site.event.wordmark}
        <span className="ml-1.5 text-gold">{site.event.edition}</span>
      </span>
    </span>
  );
}
