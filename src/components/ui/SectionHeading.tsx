import type { ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import { DecodeText } from "./DecodeText";
import { Fraction } from "./Fraction";

/** Chapters after the hero; the fraction counts them (01 / 09). */
export const CHAPTER_COUNT = 9;

type Props = {
  id: ChapterId;
  index: number;
  /** `*word*` marks the Cabin Italic accent word (see DecodeText). */
  title: string;
  lead?: ReactNode;
  className?: string;
  align?: "start" | "center";
  /** Where its blocks start to recede (see lib/stage); a tall last chapter keeps its title longer. */
  exit?: number;
};

/**
 * Chapter opener in the design system's voice: the section fraction, a large
 * Cagliostro title decoding out of hieroglyphs with one Cabin Italic accent
 * word, then a light lead.
 */
export function SectionHeading({ id, index, title, lead, className = "", align = "start", exit }: Props) {
  const center = align === "center";
  return (
    <header className={`${center ? "flex flex-col items-center text-center" : ""} ${className}`}>
      <div data-depth data-depth-exit={exit} className={center ? "flex flex-col items-center" : ""}>
        <Fraction current={index} total={CHAPTER_COUNT} />
        <DecodeText
          as="h2"
          id={`${id}-title`}
          text={title}
          trigger="view"
          className="display mt-5 max-w-[15ch] text-[clamp(2.25rem,4.4vw,4rem)] leading-[1.06] text-primary [@media(max-height:820px)]:text-[clamp(2.125rem,3.7vw,3.25rem)]"
        />
      </div>
      {lead ? (
        <p data-depth data-depth-exit={exit} className={`lead mt-6 max-w-[36rem] ${center ? "mx-auto" : ""}`}>
          {lead}
        </p>
      ) : null}
    </header>
  );
}
