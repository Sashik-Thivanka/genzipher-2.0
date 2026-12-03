import { site } from "@/content/site";
import { Cta } from "./Cta";

type Props = {
  variant?: "plaque" | "oval";
  size?: "md" | "sm";
  /** The button's text once registration is open (each place has its own). */
  label?: string;
  className?: string;
};

const PLAQUE = { md: "px-5 py-3 text-sm leading-5", sm: "px-3.5 py-2 text-[0.8125rem] leading-5" };
const OVAL = { md: "px-8 py-5", sm: "px-6 py-3.5" };

/**
 * The page's main action. While registration is not open it is not a link:
 * the state's label ("Coming Soon") in the button's shape, quieter, with a
 * note for screen readers on when it opens. Once open it links to the form.
 */
export function ActionButton({ variant = "plaque", size = "md", label, className = "" }: Props) {
  const r = site.registration;
  if (r.state === "open" && r.url) {
    return (
      <Cta href={r.url} external variant={variant} size={size} className={className} srSuffix="(opens the registration form)">
        {label ?? r.labels.open}
      </Cta>
    );
  }
  const shape =
    variant === "plaque"
      ? `rounded-xs border border-strong font-medium text-primary ${PLAQUE[size]}`
      : `label-micro rounded-full border border-line-bright text-primary ${OVAL[size]}`;
  return (
    <span
      aria-disabled="true"
      className={`inline-flex cursor-default items-center justify-center gap-2 whitespace-nowrap select-none ${shape} ${className}`}
    >
      {r.labels[r.state]}
      {r.state === "soon" ? <span className="sr-only">, {r.note}</span> : null}
    </span>
  );
}
