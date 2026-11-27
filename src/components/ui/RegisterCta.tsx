import { site } from "@/content/site";
import { CartoucheLink } from "./CartoucheLink";

type Props = {
  variant?: "solid" | "line";
  size?: "md" | "sm";
  className?: string;
};

/** Registration only counts as open once it has a form to point at. */
function currentStatus() {
  const r = site.registration;
  return r.status === "open" && r.url === "" ? "soon" : r.status;
}

/**
 * The registration call to action. Its label and target follow
 * `site.registration`: the form when open, Instagram while registration is
 * not open yet and after it has closed. The label always says what the
 * button does; RegisterStatus says why.
 */
export function RegisterCta({ variant = "solid", size = "md", className }: Props) {
  const r = site.registration;
  const status = currentStatus();
  return (
    <CartoucheLink
      href={status === "open" ? r.url : r.notifyUrl}
      external
      variant={variant}
      size={size}
      className={className}
      srSuffix={`(${r.destinations[status]})`}
    >
      {r.labels[status]}
    </CartoucheLink>
  );
}

/** The visible line beside a call to action: where registration stands and what happens next. */
export function RegisterStatus({ className = "" }: { className?: string }) {
  return <p className={`text-sm leading-snug text-papyrus/75 ${className}`}>{site.registration.statuses[currentStatus()]}</p>;
}
