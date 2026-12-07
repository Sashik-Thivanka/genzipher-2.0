"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/quality";
import { patchAtmosphere } from "./air";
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
 * - Frame-time governor: when frames run long, render fewer pixels (the scene
 *   is fill-bound); give them back when there's headroom.
 * - Low tier: once the camera has settled, ambient motion (flames, dust)
 *   renders at 30 fps.
 * - Reduced motion: nothing moves on its own, so render a few times a second
 *   to pick up cuts and resizes.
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
    let scale = 1;
    let acc = 0;
    let samples = 0;
    let lastChange = 0;
    let ticks = 0;
    let first = true;
    let cancelled = false;
    let running = false;
    setDpr(base);

    const tick = (time: number, deltaMs: number) => {
      ticks++;
      if (!first) {
        if (rig.still && ticks % 12 !== 0) return;
        if (!rig.still && !rig.moving && quality.tier === "low" && ticks % 2 === 1) return;
      }

      advance(time);
      if (first) {
        first = false;
        onFirst.current();
      }

      if (!rig.moving || rig.still || deltaMs > 250) return;
      acc += deltaMs;
      samples++;
      if (samples < 40) return;
      const avg = acc / samples;
      acc = 0;
      samples = 0;
      if (time - lastChange < 2) return;
      if (avg > 24 && scale > 0.55) {
        scale = Math.max(0.55, scale * (avg > 40 ? 0.7 : 0.86));
      } else if (avg < 17.5 && scale < 1) {
        scale = Math.min(1, scale + 0.08);
      } else return;
      lastChange = time;
      setDpr(base * scale);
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
