"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type * as THREE from "three";
import { gsap } from "@/lib/gsap";
import type { Quality } from "@/lib/quality";
import { rig } from "./rig";

const TEXTURE_SLOTS = ["map", "bumpMap", "alphaMap"] as const;

type Props = {
  quality: Quality;
  onFirstFrame: () => void;
};

/**
 * Renders the scene from GSAP's ticker, right after Lenis has moved the page,
 * so the camera never lags a frame behind the text.
 *
 * - Shaders compile before the first frame, not mid-scroll.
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

  useEffect(() => {
    const base = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
    let scale = 1;
    let acc = 0;
    let samples = 0;
    let lastChange = 0;
    let ticks = 0;
    let first = true;
    setDpr(base);

    const tick = (time: number, deltaMs: number) => {
      ticks++;
      if (!first) {
        if (rig.still && ticks % 12 !== 0) return;
        if (!rig.still && !rig.moving && quality.tier === "low" && ticks % 2 === 1) return;
      }

      if (first) {
        // Compile every shader and upload every texture up front (all objects
        // are still visible), so nothing stalls a frame mid-scroll the first
        // time the camera meets it.
        gl.compile(scene, camera);
        scene.traverse((obj) => {
          const mats = (obj as THREE.Mesh).material;
          for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
            for (const key of TEXTURE_SLOTS) {
              const tex = (m as unknown as Record<string, THREE.Texture | null>)[key];
              if (tex?.isTexture) gl.initTexture(tex);
            }
            const uniforms = (m as THREE.ShaderMaterial).uniforms ?? {};
            for (const u of Object.values(uniforms)) {
              if ((u.value as THREE.Texture | null)?.isTexture) gl.initTexture(u.value);
            }
          }
        });
      }
      advance(time);
      if (first) {
        first = false;
        onFirstFrame();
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

    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [advance, setDpr, gl, scene, camera, quality, onFirstFrame]);

  return null;
}
