"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { QUALITY, type Quality } from "@/lib/quality";
import { Atmosphere } from "./Atmosphere";
import { Beams } from "./Beams";
import { CameraRig } from "./CameraRig";
import { Desert } from "./Desert";
import { Dust } from "./Dust";
import { FrameDriver } from "./FrameDriver";
import { createMaterials, disposeMaterials, type Materials } from "./materials";
import { Scale } from "./Scale";
import { Sky } from "./Sky";
import { Temple } from "./Temple";
import { loadTextureFonts } from "./textures";
import { Torches } from "./Torches";
import { SHOTS } from "./layout";

type Props = {
  tier: Quality["tier"];
  still: boolean;
  instant: boolean;
  onReady: () => void;
  onLost: () => void;
};

/**
 * The live world: one fixed canvas behind the page. Loaded only on the
 * client, after the page is interactive (see SceneLayer).
 */
export default function World({ tier, still, instant, onReady, onLost }: Props) {
  const quality = QUALITY[tier];
  const first = SHOTS[0];
  return (
    <Canvas
      frameloop="never"
      dpr={1}
      shadows={quality.shadows ? "percentage" : false}
      gl={{
        antialias: quality.antialias && typeof window !== "undefined" && window.devicePixelRatio < 1.5,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      camera={{ fov: first.fov, near: 0.3, far: 2600, position: [...first.p] }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor("#050c1f");
        // The world is static: shadows re-render only when the key light moves (see Atmosphere).
        gl.shadowMap.autoUpdate = false;
        // Development only: lets perf scripts read draw calls and triangles.
        if (process.env.NODE_ENV !== "production") Object.assign(window, { __gzRenderer: gl, __gzScene: scene });
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onLost();
        });
      }}
    >
      <Contents quality={quality} still={still} instant={instant} onReady={onReady} />
    </Canvas>
  );
}

function Contents({ quality, still, instant, onReady }: Omit<Props, "tier" | "onLost"> & { quality: Quality }) {
  const [materials, setMaterials] = useState<Materials | null>(null);

  // Textures paint hieroglyphs from the page's font, so wait for it first.
  useEffect(() => {
    let alive = true;
    let made: Materials | null = null;
    loadTextureFonts()
      .then(() => createMaterials(quality))
      .then((m) => {
        performance.mark("gz:textures-ready");
        made = m;
        if (alive) setMaterials(m);
        else disposeMaterials(m);
      });
    return () => {
      alive = false;
      if (made) disposeMaterials(made);
    };
  }, [quality]);

  if (!materials) return null;
  const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio, quality.maxDpr);
  return (
    <>
      <CameraRig still={still} instant={instant} />
      <Atmosphere shadows={quality.shadows} />
      <Sky stars={quality.stars} dpr={dpr} glow={materials.glow} sky={materials.sky} moon={materials.moon} />
      <Desert materials={materials} segments={quality.duneSegments} />
      <Temple materials={materials} radial={quality.tier === "high" ? 18 : 12} />
      <Scale materials={materials} />
      <Torches materials={materials} lights={quality.torchLights} />
      <Beams />
      {still ? null : <Dust count={quality.particles} dpr={dpr} />}
      <FrameDriver quality={quality} onFirstFrame={onReady} />
    </>
  );
}
