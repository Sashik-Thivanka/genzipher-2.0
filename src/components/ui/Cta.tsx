import type { ReactNode } from "react";

type Props = {
  href: string;
  children: ReactNode;
  /**
   * Design system CTA. "plaque" is the small inverted rectangle for the main
   * action (nav and hero); "oval" is the hairline ellipse with micro caps that
   * sits under statement type. Both invert on hover.
   */
  variant?: "plaque" | "oval";
  size?: "md" | "sm";
  external?: boolean;
  className?: string;
  /** Extra text for screen readers, e.g. where an external link goes. */
  srSuffix?: string;
};

export function Cta({ href, children, variant = "oval", size = "md", external, className = "", srSuffix }: Props) {
  const plaque = variant === "plaque";
  const shape = plaque
    ? `rounded-xs bg-primary font-medium text-canvas hover:bg-accent hover:text-on-accent ${
        size === "md" ? "px-5 py-3 text-sm leading-5" : "px-3.5 py-2 text-[0.8125rem] leading-5"
      }`
    : `label-micro rounded-full border border-strong text-primary hover:bg-primary hover:text-canvas ${
        size === "md" ? "px-8 py-5" : "px-6 py-3.5"
      }`;
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors duration-150 ease-glide ${shape} ${className}`}
    >
      <span>{children}</span>
      {srSuffix ? <span className="sr-only"> {srSuffix}</span> : null}
      {/* Links that leave the site say so with a small up-and-out arrow. */}
      {external ? (
        <svg aria-hidden viewBox="0 0 16 16" className="size-3 shrink-0">
          <path d="M4 12 12 4M6 4h6v6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ) : null}
    </a>
  );
}
