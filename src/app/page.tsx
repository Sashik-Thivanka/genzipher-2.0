import { ChapterRail } from "@/components/layout/ChapterRail";
import { Preloader } from "@/components/layout/Preloader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StageVeil } from "@/components/layout/StageVeil";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { SceneLayer } from "@/components/scene/SceneLayer";
import { About, ChapterInfo } from "@/components/sections/About";
import { Call } from "@/components/sections/Call";
import { Contact } from "@/components/sections/Contact";
import { Faq } from "@/components/sections/Faq";
import { Format } from "@/components/sections/Format";
import { Hero, SponsorIntro } from "@/components/sections/Hero";
import { Journey } from "@/components/sections/Journey";
import { Partners } from "@/components/sections/Partners";
import { Prizes } from "@/components/sections/Prizes";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="fixed top-3 left-3 z-50 -translate-y-20 rounded-xs bg-primary px-5 py-3 text-sm font-medium text-canvas focus:translate-y-0"
      >
        Skip to content
      </a>
      <SmoothScroll />
      <SceneLayer />
      <StageVeil />
      <SiteHeader />
      <ChapterRail />
      <main id="main" className="relative overflow-x-clip">
        <SponsorIntro />
        <Hero />
        <About />
        <ChapterInfo />
        <Call />
        <Journey />
        <Format />
        <Prizes />
        <Partners />
        <Faq />
        <Contact />
      </main>
      <SiteFooter />
      <Preloader />
    </>
  );
}
