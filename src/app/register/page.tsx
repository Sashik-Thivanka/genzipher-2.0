import Image from "next/image";
import Link from "next/link";
import { site } from "@/content/site";
import { SCRAMBLE_GLYPHS } from "@/lib/glyphs";
import RegistrationForm from "./RegistrationForm";
import "./registration.css";

export const metadata = { title: "Team registration · GenZipher 2.0" };

function StoneBands() {
  return (
    <div className="stones" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => {
        const row = Array.from({ length: 24 }, (_, k) => SCRAMBLE_GLYPHS[(i * 5 + k * 3) % SCRAMBLE_GLYPHS.length]);
        return (
          <div key={i} className={i % 2 ? "band rtl" : "band ltr"} style={{ top: (i * 100 / 9 + 2) + "%" }}>
            <div className="band-row" style={{ animationDuration: (28 + (i % 4) * 6) + "s", animationDelay: -4 * i + "s" }}>
              {row.concat(row).map((glyph, index) => <span key={index}>{glyph}</span>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function RegisterPage() {
  const open = site.registration.state === "open";
  return (
    <main className="registration">
      <StoneBands />
      <div className="wrap">
        <header className="title">
          <h1>
            <Link href="/" aria-label="GenZipher 2.0 home">
              <Image className="logo" src="/registration/genzipher-logo-new.png" alt="GENZIPHER 2.0" width={1533} height={274} sizes="(max-width: 760px) 92vw, 728px" priority />
            </Link>
            <span className="sr-only">Team registration</span>
          </h1>
          <p>{open ? "Register your team of 3 or 4. Your names shall be written in the Hall of Records." : site.registration.labels[site.registration.state]}</p>
        </header>
        {open && <RegistrationForm />}
        <footer>REGISTRATION · THE TRIAL OF THE GODS</footer>
      </div>
    </main>
  );
}
