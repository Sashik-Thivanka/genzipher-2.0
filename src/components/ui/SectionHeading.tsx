import type { ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import { numeral } from "@/lib/glyphs";
import { DecodeText } from "./DecodeText";

type Props = {
  id: ChapterId;
  index: number;
  kicker: string;
  title: string;
  lead?: ReactNode;
  className?: string;
};

/**
 * Chapter opener: an Egyptian numeral and a small label, the title decoding
 * out of hieroglyphs, and a lead paragraph.
 */
export function SectionHeading({ id, index, kicker, title, lead, className = "" }: Props) {
  return (
    <header className={className}>
      <p data-reveal className="label flex items-center gap-3 text-gold">
        <span aria-hidden className="font-glyph text-lg leading-none tracking-normal">
          {numeral(index)}
        </span>
        <span className="h-px w-8 bg-gold/50" aria-hidden />
        <span>{kicker}</span>
      </p>
      <DecodeText
        as="h2"
        id={`${id}-title`}
        text={title}
        trigger="view"
        className="display mt-6 max-w-[16ch] text-[clamp(2.25rem,5.4vw,4.75rem)] text-papyrus"
      />
      {lead ? (
        <p data-reveal className="mt-7 max-w-[36rem] text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-papyrus/80">
          {lead}
        </p>
      ) : null}
    </header>
  );
}
