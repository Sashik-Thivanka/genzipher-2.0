"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { markLoaded } from "@/lib/loading";
import { QUALITY, type Quality } from "@/lib/quality";
import { Atmosphere } from "./Atmosphere";
import { installAtmosphere } from "./air";
import { disposeImageSets, type ImageSets, loadImageSets } from "./images";
import { Anubis } from "./Anubis";
import { Beams } from "./Beams";
import { BrokenTablets } from "./BrokenTablets";
import { CameraRig } from "./CameraRig";
import { Desert } from "./Desert";
import { Doors } from "./Doors";
import { Dust } from "./Dust";
import { FrameDriver } from "./FrameDriver";
import { createMaterials, disposeMaterials, type Materials } from "./materials";
import { buildStatues, disposeStatues, type Statues } from "./statues";
import { Pillars } from "./Pillars";
import { SandGust } from "./SandGust";
import { Sky } from "./Sky";
import { Temple } from "./Temple";
import { Tablets } from "./Tablets";
import { loadTextureFonts } from "./textures";
import { Torches } from "./Torches";
import { VisitorLamp } from "./VisitorLamp";
import { Weighing } from "./Weighing";
import { SHOTS } from "./layout";

type Props = {
  tier: Quality["tier"];
  still: boolean;
  instant: boolean;
  onReady: () => void;
  onLost: () => void;
};

// Swap three's fog for the aerial-perspective atmosphere before anything compiles.
installAtmosphere();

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
        // MSAA on capable low-density screens, and always on phones: tile-based
        // phone GPUs resolve it almost for free, and their upscaled 1.25×
        // buffers otherwise stair-step every palm and horizon.
        antialias:
          typeof window !== "undefined" &&
          ((quality.antialias && window.devicePixelRatio < 1.5) || window.matchMedia("(pointer: coarse)").matches),
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      camera={{ fov: first.fov, near: 0.3, far: 2600, position: [...first.p] }}
      onCreated={({ gl, scene, camera }) => {
        gl.setClearColor("#050c1f");
        // The world is static: shadows re-render only when the key light moves (see Atmosphere).
        gl.shadowMap.autoUpdate = false;
        // Development only: lets perf scripts read draw calls and triangles.
        if (process.env.NODE_ENV !== "production") Object.assign(window, { __gzRenderer: gl, __gzScene: scene, __gzCamera: camera });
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
  const [kit, setKit] = useState<{ materials: Materials; statues: Statues } | null>(null);

  // Textures paint hieroglyphs from the page's font, so wait for it first. Then
  // sculpt the statues; both run a few milliseconds per frame.
  useEffect(() => {
    let alive = true;
    let materials: Materials | null = null;
    let statues: Statues | null = null;
    let images: ImageSets | null = null;
    // Photos download while the fonts load; painting waits for both.
    Promise.all([loadTextureFonts(), loadImageSets(quality.imageSize)])
      .then(([, sets]) => {
        images = sets;
        if (!alive) return null;
        performance.mark("gz:images-ready");
        markLoaded("images");
        return createMaterials(quality, sets);
      })
      .then((m) => {
        if (!m) return null;
        performance.mark("gz:textures-ready");
        markLoaded("carvings");
        materials = m;
        return alive ? buildStatues(quality.sculpt) : null;
      })
      .then((s) => {
        if (!s) return;
        performance.mark("gz:statues-ready");
        markLoaded("statues");
        statues = s;
        if (alive && materials) setKit({ materials, statues: s });
        else disposeStatues(s);
      });
    return () => {
      alive = false;
      if (materials) disposeMaterials(materials);
      if (statues) disposeStatues(statues);
      if (images) disposeImageSets(images);
    };
  }, [quality]);
  const materials = kit?.materials ?? null;

  // Build the world one part per frame (each part creates its own geometry),
  // so mounting never holds the main thread for long. Rendering starts once
  // everything is in place.
  const [built, setBuilt] = useState(0);
  // One per entry in `parts` below.
  const PARTS = 14;
  useEffect(() => {
    if (!materials || built >= PARTS) return;
    const id = requestAnimationFrame(() => setBuilt((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [materials, built]);

  if (!kit || !materials) return null;
  const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio, quality.maxDpr);
  const parts = [
    <Sky key="sky" stars={quality.stars} dpr={dpr} glow={materials.glow} sky={materials.sky} moon={materials.moon} />,
    <Desert key="desert" materials={materials} segments={quality.duneSegments} sphinx={kit.statues.sphinx} />,
    <Temple key="temple" materials={materials} radial={quality.tier === "high" ? 18 : 12} />,
    <Tablets key="tablets" materials={materials} maxTexelsPerM={quality.textureSize * 0.32} />,
    <Doors key="doors" materials={materials} maxTexelsPerM={quality.textureSize * 0.32} grains={quality.crumbleGrains} still={still} />,
    <Anubis key="anubis" materials={materials} geo={kit.statues.anubis} />,
    <Weighing key="weighing" materials={materials} maxTexelsPerM={quality.textureSize * 0.32} />,
    <BrokenTablets key="broken" materials={materials} maxTexelsPerM={quality.textureSize * 0.32} />,
    <Pillars key="pillars" materials={materials} maxTexelsPerM={quality.textureSize * 0.32} grains={Math.round(quality.crumbleGrains / 25)} still={still} />,
    <Torches key="torches" materials={materials} lights={quality.torchLights} />,
    <Beams key="beams" />,
    <VisitorLamp key="lamp" />,
    still ? null : <Dust key="dust" count={quality.particles} dpr={dpr} />,
    still ? null : <SandGust key="gust" dpr={dpr} />,
  ];
  return (
    <>
      <CameraRig still={still} instant={instant} />
      <Atmosphere shadows={quality.shadows} />
      {parts.slice(0, built)}
      {built >= PARTS ? <FrameDriver quality={quality} onFirstFrame={onReady} /> : null}
    </>
  );
}
