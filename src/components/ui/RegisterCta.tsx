import { site } from "@/content/site";
import { CartoucheLink } from "./CartoucheLink";

type Props = {
  variant?: "solid" | "line";
  size?: "md" | "sm";
  className?: string;
};

/**
 * The registration call to action. Its label and target follow
 * `site.registration`: the form when open, a follow link while registration
 * is not open yet, and a plain notice once it has closed.
 */
export function RegisterCta({ variant = "solid", size = "md", className }: Props) {
  const r = site.registration;

  if (r.status === "closed") {
    return (
      <p className={`label inline-flex h-13 items-center text-sandstone ${className ?? ""}`}>Registration closed</p>
    );
  }

  const open = r.status === "open" && r.url !== "";
  return (
    <CartoucheLink
      href={open ? r.url : r.notifyUrl}
      external
      variant={variant}
      size={size}
      className={className}
      srSuffix={open ? "(opens the registration form)" : `(registration opens soon; follow us ${r.notifyLabel})`}
    >
      {open ? "Register your team" : "Get notified"}
    </CartoucheLink>
  );
}
