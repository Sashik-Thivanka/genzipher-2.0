"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { preloaderShowing } from "@/lib/loading";
import type { Quality } from "@/lib/quality";
import { patchAtmosphere } from "./air";
import { createGovernor, govern } from "./governor";
import { sceneTextures, uploadTextures } from "./upload";
import { rig } from "./rig";

type Props = {
  quality: Quality;
  onFirstFrame: () => void;
};

/**
 * Renders the scene from GSAP's ticker, right after Lenis has moved the page,
 * so the camera never lags a frame behind the text.
 *
 * - Warm-up before the first frame: shaders compile in parallel (off the main
 *   thread where the browser supports it), then textures upload within each
 *   frame's budget, so starting the world never freezes scrolling.
 * - Frame-time governor (governor.ts): when frames run long while moving,
 *   render fewer pixels (the scene is fill-bound); give them back when there's
 *   headroom, and all of them once the camera rests, so carvings read sharp.
 * - Low tier: once the camera has settled, ambient motion (flames, dust)
 *   renders at 30 fps.
 * - Reduced motion: nothing moves on its own, so render a few times a second
 *   to pick up cuts and resizes.
 * - Under the preloader, after the first frame: one frame in ten, so the rest
 *   of the world builds sooner.
 */
export function FrameDriver({ quality, onFirstFrame }: Props) {
  const advance = useThree((s) => s.advance);
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  // Held in a ref: a new callback from the parent must not re-run the warm-up below (and fire again).
  const onFirst = useRef(onFirstFrame);
  useEffect(() => {
    onFirst.current = onFirstFrame;
  });

  useEffect(() => {
    const base = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
    const governor = createGovernor();
    let ticks = 0;
    let first = true;
    let cancelled = false;
    let running = false;
    setDpr(base);

    const tick = (time: number, deltaMs: number) => {
      ticks++;
      if (!first) {
        // Under the preloader nobody sees the frames: draw a few (new parts still compile and
        // cast their shadows) and leave the rest of the frame to building the world.
        if (preloaderShowing() && ticks % 10 !== 0) return;
        if (rig.still && ticks % 12 !== 0) return;
        if (!rig.still && !rig.moving && quality.tier === "low" && ticks % 2 === 1) return;
      }

      advance(time);
      if (first) {
        first = false;
        onFirst.current();
      }

      if (rig.still) return;
      const scale = govern(governor, time, deltaMs, rig.moving);
      if (scale !== null) setDpr(base * scale);
    };

    (async () => {
      patchAtmosphere(scene);
      try {
        await gl.compileAsync(scene, camera);
      } catch {
        gl.compile(scene, camera);
      }
      performance.mark("gz:shaders-compiled");
      if (!(await uploadTextures(gl, sceneTextures(scene), () => cancelled))) return;
      performance.mark("gz:textures-uploaded");
      running = true;
      gsap.ticker.add(tick);
    })();

    return () => {
      cancelled = true;
      if (running) gsap.ticker.remove(tick);
    };
  }, [advance, setDpr, gl, scene, camera, quality]);

  return null;
}
