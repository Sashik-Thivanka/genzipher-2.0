"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/gsap";
import { type LoadStep, markLoaded, preloaderShowing } from "@/lib/loading";
import { anchorFor, journey, measureJourney, shotForChapter, subscribeActive } from "@/lib/journey";
import { detectTier, guessImageSize, type Tier } from "@/lib/quality";
import { scrollToTarget } from "@/components/providers/SmoothScroll";
import { startImageFetch } from "./prefetch";
import { rig } from "./rig";

// three.js is the heaviest part of the page: load it only on the client.
const World = dynamic(() => import("./World"), { ssr: false });

// Start the 3D chunk and the photos as soon as this module runs, at first paint, instead of after
// hydration and the tier check: they are the longest waits under the preloader. The tier is
// guessed from the device's hints; a wrong guess only means the right size downloads later.
if (typeof window !== "undefined") {
  import("./World").catch(() => {});
  startImageFetch(guessImageSize());
}

/** Without WebGL there is no world to wait for: the preloader lets go once the fonts are in. */
const SCENE_STEPS: readonly LoadStep[] = ["images", "textures", "statues", "frame", "world"];
const skipScene = () => SCENE_STEPS.forEach(markLoaded);
/** A lost GPU context rebuilds the world this many times before the page keeps its plain backdrop. */
const REBUILDS = 3;

/**
 * The fixed backdrop: the live world, drawn under the preloader and shown as
 * it leaves. Owns the quality decision, rebuilding the world if the GPU drops
 * it and, with reduced motion, the fade-through-dark cuts. Behind it all is
 * a plain night field, seen only without WebGL or while a lost world rebuilds.
 */
export function SceneLayer() {
  const still = useReducedMotion();
  const [tier, setTier] = useState<Tier | null>(null);
  const [ready, setReady] = useState(false);
  // Bumped to rebuild the world after the GPU drops its context.
  const [build, setBuild] = useState(0);
  // Under the preloader the world appears at once (the preloader's sand is the reveal); after it, it fades in.
  const [cut, setCut] = useState(false);
  // ?shot=N jumps straight to chapter N's composed shot (for review screenshots).
  const [shot] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("shot"),
  );

  useEffect(() => {
    if (shot !== null) {
      requestAnimationFrame(() => {
        measureJourney();
        scrollToTarget(anchorFor(Number(shot) || 0), { immediate: true });
      });
    }

    // The preloader covers the page while the world loads, so start at once,
    // a frame after hydration; without it, wait until the page is idle.
    const start = () => {
      performance.mark("gz:scene-start");
      const t = detectTier();
      // The page's depth-of-field blur keys off this (see globals.css).
      document.documentElement.dataset.tier = t;
      if (t === "off") skipScene();
      setTier(t);
    };
    if (preloaderShowing()) {
      const id = requestAnimationFrame(start);
      return () => cancelAnimationFrame(id);
    }
    // Safari has no requestIdleCallback; fall back to a short timeout.
    const idle = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
    if (idle) {
      const id = idle(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 400);
    return () => window.clearTimeout(id);
  }, [shot]);

  const live = tier !== null && tier !== "off";

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-night">
      {live ? (
        <div className={`absolute inset-0 ${cut ? "" : "transition-opacity duration-[1400ms]"} ${ready ? "opacity-100" : "opacity-0"}`}>
          <World
            key={build}
            tier={tier}
            still={still}
            instant={shot !== null}
            onReady={() => {
              setCut(preloaderShowing());
              setReady(true);
              // Lets automated checks wait for the first live frame, and time it.
              document.documentElement.dataset.scene = "ready";
              markLoaded("frame");
              performance.mark("gz:scene-ready");
            }}
            onLost={() => {
              setReady(false);
              setCut(false);
              document.documentElement.dataset.scene = "lost";
              // Build it again on a fresh context (the GPU process may need a moment to come back).
              if (build < REBUILDS) window.setTimeout(() => setBuild((b) => b + 1), 600);
              else skipScene();
            }}
          />
        </div>
      ) : null}
      {live && still ? <CutOverlay /> : null}
      {/* Vignette and a fixed film grain: static layers, no blend modes. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_90%_at_50%_45%,transparent_55%,rgb(12_9_8/0.6)_100%)]" />
      <div className="grain absolute inset-0 opacity-[0.06]" />
    </div>
  );
}

/**
 * Reduced motion: instead of flying between shots, the view dips to dark,
 * the camera cuts to the new chapter's shot, and the view returns.
 */
function CutOverlay() {
  const veil = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer = 0;
    rig.shot = shotForChapter(journey.active);
    const unsubscribe = subscribeActive(() => {
      const el = veil.current;
      if (!el) return;
      el.style.opacity = "1";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        rig.shot = shotForChapter(journey.active);
        timer = window.setTimeout(() => {
          el.style.opacity = "0";
        }, 120);
      }, 260);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);
  return <div ref={veil} className="cut-veil absolute inset-0 bg-night opacity-0" />;
}
