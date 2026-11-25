import { site } from "@/content/site";

/** Eye of Horus mark + wordmark. Cinzel sets the lowercase as small capitals. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <span aria-hidden className="font-glyph text-[1.6rem] leading-none text-gold">
        𓂀
      </span>
      <span className="font-display text-[1.0625rem] font-semibold tracking-[0.06em] text-papyrus">
        {site.event.wordmark}
        <span className="ml-1.5 text-gold">{site.event.edition}</span>
      </span>
    </span>
  );
}
