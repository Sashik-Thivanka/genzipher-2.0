import { site } from "@/content/site";
import { numeral } from "@/lib/glyphs";
import { CartoucheLink } from "@/components/ui/CartoucheLink";
import { Chapter } from "@/components/ui/Chapter";
import { DecodeText } from "@/components/ui/DecodeText";
import { RegisterCta } from "@/components/ui/RegisterCta";

/** Chapter 8: sunrise over the pyramids. The closing call to register. */
export function Finale() {
  const c = site.finale;
  return (
    <Chapter id="register" index={8} className="flex min-h-svh items-center py-[18vh]">
      <div aria-hidden className="scrim scrim-center scrim-warm" />
      <div className="shell relative flex flex-col items-center text-center">
        <p data-reveal className="label flex items-center gap-3 text-gold">
          <span aria-hidden className="font-glyph text-lg leading-none tracking-normal">
            {numeral(9)}
          </span>
          <span className="h-px w-8 bg-gold/50" aria-hidden />
          <span>{c.kicker}</span>
          <span className="h-px w-8 bg-gold/50" aria-hidden />
          <span aria-hidden className="font-glyph text-lg leading-none tracking-normal">
            𓇳
          </span>
        </p>
        <DecodeText
          as="h2"
          id="register-title"
          text={c.title}
          trigger="view"
          className="display mt-7 max-w-[18ch] text-[clamp(2.5rem,6.4vw,5.75rem)] text-papyrus"
        />
        <p data-reveal className="mt-7 max-w-[34rem] text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-relaxed text-papyrus/85">
          {c.lead}
        </p>
        <div data-reveal className="mt-11 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
          <RegisterCta />
          <CartoucheLink href="#timeline">See the gates again</CartoucheLink>
        </div>
      </div>
    </Chapter>
  );
}
