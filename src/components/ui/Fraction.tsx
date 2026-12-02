/** Two digits, the way the design system counts sections. */
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Line Art/Fraction: the section counter (04 / 07) with a hairline slash.
 * Sits above titles. Decorative: the heading carries the meaning.
 */
export function Fraction({ current, total, className = "" }: { current: number; total: number; className?: string }) {
  return (
    <span aria-hidden className={`relative block h-16 w-10 font-display text-[0.75rem] leading-4 tracking-[0.1em] text-primary ${className}`}>
      <span className="absolute top-0 left-0.5">{pad(current)}</span>
      <span className="absolute top-[7px] left-[15px] h-10 w-px rotate-[35deg] bg-line" />
      <span className="absolute top-11 left-5">{pad(total)}</span>
    </span>
  );
}
