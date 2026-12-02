import { ChapterRail } from "@/components/layout/ChapterRail";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StageVeil } from "@/components/layout/StageVeil";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { SceneLayer } from "@/components/scene/SceneLayer";
import { Finale } from "@/components/sections/Finale";
import { Hero } from "@/components/sections/Hero";
import { Intro } from "@/components/sections/Intro";
import { Prizes } from "@/components/sections/Prizes";
import { Sponsors } from "@/components/sections/Sponsors";
import { Team } from "@/components/sections/Team";
import { Timeline } from "@/components/sections/Timeline";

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
      <main id="main" className="relative">
        <Hero />
        <Intro />
        <Timeline />
        <Prizes />
        <Sponsors />
        <Team />
        <Finale />
      </main>
      <SiteFooter />
    </>
  );
}
