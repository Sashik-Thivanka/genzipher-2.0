import { site, type Essential } from "@/content/site";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { Chapter } from "@/components/ui/Chapter";
import { DecodeText } from "@/components/ui/DecodeText";
import { RegisterCta, RegisterStatus } from "@/components/ui/RegisterCta";

/**
 * Chapter 7: sunrise over the pyramids. The closing call, with the facts a
 * team needs at the moment it decides.
 */
export function Finale() {
  const c = site.finale;
  const essentials: readonly Essential[] = c.essentials;
  return (
    <Chapter id="register" index={7} veil="center" className="flex min-h-svh items-center py-[18vh]">
      <div className="shell relative flex flex-col items-center text-center">
        <div data-depth>
          <DecodeText
            as="h2"
            id="register-title"
            text={c.title}
            trigger="view"
            className="display max-w-[18ch] text-[clamp(2.5rem,6.4vw,5.75rem)] text-papyrus"
          />
        </div>
        <p data-depth className="mt-7 max-w-[34rem] text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-papyrus/90">
          {c.lead}
        </p>

        <dl data-depth className="mt-12 grid w-full max-w-[60rem] grid-cols-2 gap-x-6 gap-y-7 text-left lg:grid-cols-4">
          {essentials.map((e) => (
            <div key={e.label} className="border-t border-gold/30 pt-4">
              <dt className="label text-sandstone">{e.label}</dt>
              <dd className={`mt-2 text-[0.9375rem] leading-snug ${e.value ? "text-papyrus" : "text-papyrus/70"}`}>
                {e.value ?? c.pending}
              </dd>
            </div>
          ))}
        </dl>

        <div data-depth className="mt-12 flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
            <RegisterCta />
            {/* A dark fill keeps the gold legible against the sunrise. */}
            <CartoucheLink href="#timeline" className="bg-[rgb(var(--veil-rgb)/0.72)]">
              See the gates again
            </CartoucheLink>
          </div>
          <RegisterStatus />
        </div>
      </div>
    </Chapter>
  );
}
