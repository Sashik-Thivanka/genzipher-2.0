import { site, type Essential } from "@/content/site";
import { Chapter } from "@/components/ui/Chapter";
import { RegisterCta, RegisterStatus } from "@/components/ui/RegisterCta";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * Chapter 6: sunrise over the pyramids, as the design system's statement
 * (Hero C): the title, the facts a team needs at the moment it decides, then
 * the call to action.
 */
export function Finale() {
  const c = site.finale;
  const essentials: readonly Essential[] = c.essentials;
  return (
    <Chapter id="register" index={6} veil="center" className="flex min-h-svh items-center py-[18vh]">
      {/* The shot frames the whole call: statement, facts and button. */}
      <div data-chapter-anchor className="shell relative flex justify-center">
        <div className="flex w-full max-w-[52rem] flex-col items-center text-center">
          <SectionHeading id="register" index={6} title={c.title} lead={c.lead} align="center" exit={0.12} />

          <dl data-depth className="mt-12 grid w-full grid-cols-2 gap-x-6 gap-y-7 text-left lg:grid-cols-4">
            {essentials.map((e) => (
              <div key={e.label} className="border-t border-line pt-4">
                <dt className="label text-secondary">{e.label}</dt>
                <dd className={`mt-2 text-[0.9375rem] leading-snug ${e.value ? "text-primary" : "text-secondary"}`}>{e.value ?? c.pending}</dd>
              </div>
            ))}
          </dl>

          <div data-depth className="mt-12 flex flex-col items-center gap-4">
            <RegisterCta />
            {/* Over the sun's reflection the status line needs its own shade. */}
            <RegisterStatus className="text-primary [text-shadow:0_0_14px_rgb(var(--veil-rgb)),0_0_4px_rgb(var(--veil-rgb))]" />
          </div>
        </div>
      </div>
    </Chapter>
  );
}
