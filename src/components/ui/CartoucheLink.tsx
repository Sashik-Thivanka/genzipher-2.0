import type { ReactNode } from "react";

type Props = {
  href: string;
  children: ReactNode;
  /** "solid" is the primary action (gold); "line" is everything else. */
  variant?: "solid" | "line";
  size?: "md" | "sm";
  external?: boolean;
  className?: string;
  /** Extra text for screen readers, e.g. where an external link goes. */
  srSuffix?: string;
};

/**
 * Every action on the site is a cartouche: an oval with the tie bar at its
 * end, the frame Egyptians drew around royal names. Surfaces are cut stone
 * (square corners); only actions are rounded, so they always read as buttons.
 */
export function CartoucheLink({ href, children, variant = "line", size = "md", external, className = "", srSuffix }: Props) {
  const solid = variant === "solid";
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`group relative inline-flex items-center gap-3 rounded-full border font-display font-semibold tracking-[0.12em] uppercase transition-[background-color,color,transform] duration-150 ease-glide active:scale-[0.97] ${
        size === "md" ? "h-13 pl-7 pr-6 text-[0.8125rem]" : "h-10 pl-4 pr-3.5 text-[0.75rem]"
      } ${
        solid
          ? "border-gold bg-gold text-night hover:bg-papyrus hover:border-papyrus"
          : "border-gold/55 text-gold hover:bg-gold/12 hover:border-gold"
      } ${className}`}
    >
      <span>{children}</span>
      {srSuffix ? <span className="sr-only"> {srSuffix}</span> : null}
      {/* In-page links point on; links that leave the site point up and out. */}
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className={`size-3.5 transition-transform duration-150 ease-glide ${
          external ? "group-hover:translate-x-0.5 group-hover:-translate-y-0.5" : "group-hover:translate-x-0.5"
        }`}
      >
        <path
          d={external ? "M4 12 12 4M6 4h6v6" : "M2 8h11M9 4l4 4-4 4"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
      {/* The cartouche's tie bar, just past the oval's end. */}
      <span
        aria-hidden
        className={`absolute top-1/2 -right-2 h-[62%] w-[3px] -translate-y-1/2 rounded-full ${
          solid ? "bg-gold group-hover:bg-papyrus" : "bg-gold/55 group-hover:bg-gold"
        } transition-colors duration-150`}
      />
    </a>
  );
}
