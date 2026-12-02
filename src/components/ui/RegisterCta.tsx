import { site } from "@/content/site";
import { Cta } from "./Cta";

type Props = {
  variant?: "plaque" | "oval";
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
export function RegisterCta({ variant = "plaque", size = "md", className }: Props) {
  const r = site.registration;
  const status = currentStatus();
  return (
    <Cta
      href={status === "open" ? r.url : r.notifyUrl}
      external
      variant={variant}
      size={size}
      className={className}
      srSuffix={`(${r.destinations[status]})`}
    >
      {r.labels[status]}
    </Cta>
  );
}

/** The visible line beside a call to action: where registration stands and what happens next. */
export function RegisterStatus({ className = "" }: { className?: string }) {
  return <p className={`text-sm leading-[22px] text-secondary ${className}`}>{site.registration.statuses[currentStatus()]}</p>;
}
