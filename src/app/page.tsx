import { ChapterRail } from "@/components/layout/ChapterRail";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StageVeil } from "@/components/layout/StageVeil";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { SceneLayer } from "@/components/scene/SceneLayer";
import { AboutCssl } from "@/components/sections/AboutCssl";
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
        className="label fixed top-3 left-3 z-50 -translate-y-20 bg-gold px-4 py-3 text-night focus:translate-y-0"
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
        <AboutCssl />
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
