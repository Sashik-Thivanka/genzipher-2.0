import type { ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import { numeral } from "@/lib/glyphs";
import { DecodeText } from "./DecodeText";

type Props = {
  id: ChapterId;
  index: number;
  title: string;
  lead?: ReactNode;
  className?: string;
};

/**
 * Chapter opener: the title decoding out of hieroglyphs, with the chapter's
 * Egyptian numeral beside it (hanging in the margin on wide screens, set
 * into the first line on phones), then a lead paragraph.
 */
export function SectionHeading({ id, index, title, lead, className = "" }: Props) {
  return (
    <header className={className}>
      <div data-depth className="relative">
        <span
          aria-hidden
          className="absolute top-[0.05em] left-0 font-glyph text-[2.25rem] leading-none text-gold lg:-left-[4.25rem] lg:top-[0.12em] lg:text-[3.25rem]"
        >
          {numeral(index)}
        </span>
        <DecodeText
          as="h2"
          id={`${id}-title`}
          text={title}
          trigger="view"
          className="display max-w-[16ch] indent-[2.75rem] text-[clamp(2.25rem,5.4vw,4.75rem)] text-papyrus lg:indent-0"
        />
      </div>
      {lead ? (
        <p data-depth className="mt-7 max-w-[36rem] text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-papyrus/80">
          {lead}
        </p>
      ) : null}
    </header>
  );
}
