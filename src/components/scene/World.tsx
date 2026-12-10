"use client";

import { Canvas } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { exposeForReview } from "@/lib/debug";
import { markLoaded } from "@/lib/loading";
import { QUALITY, type Quality } from "@/lib/quality";
import { Atmosphere } from "./Atmosphere";
import { installAtmosphere } from "./air";
import { disposeImageSets, type ImageSets, loadImageSets } from "./images";
import { Anubis } from "./Anubis";
import { Beams } from "./Beams";
import { Monument } from "./Monument";
import { CameraRig } from "./CameraRig";
import { CARVE_BYTES, type CarveTier } from "./carve/texels";
import { Desert } from "./Desert";
import { Doors } from "./Doors";
import { Dust } from "./Dust";
import { FrameDriver } from "./FrameDriver";
import { createMaterials, disposeMaterials, type Materials } from "./materials";
import { buildAnubis, buildSphinx, disposeGeometries, type Statues } from "./statues";
import { Pillars } from "./Pillars";
import { type ArtifactParts, buildArtifacts, disposeArtifacts } from "./artifacts";
import { Sky } from "./Sky";
import { RADIAL_HIGH, Temple } from "./Temple";
import { Tablets } from "./Tablets";
import { loadTextureFonts } from "./textures";
import { fontMeasure } from "./carve/paint";
import { setFitMeasure } from "./path";
import { Torches } from "./Torches";
import { VisitorLamp } from "./VisitorLamp";
import { RoundStelae } from "./RoundStelae";
import { SHOT, SHOTS } from "./layout";
import { BehindContext, Reveal } from "./Behind";
import { createBehindQueue } from "./queue";
import { frame } from "./staged";
import { rig } from "./rig";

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
 * client (see SceneLayer). The opening view (sky, desert, temple, avenue,
 * torches) builds first; everything else builds after its first frame,
 * nearest the visitor first (see queue.ts), still under the preloader,
 * which waits for it all (lib/loading).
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
        // Checking each program's compile log on first use is a blocking round trip to the GPU
        // process (it waits for everything queued before it): development only.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        // The world is static: shadows re-render only when the key light moves (see Atmosphere).
        gl.shadowMap.autoUpdate = false;
        // For review scripts (draw calls, triangles): development, or production with ?debug.
        if (exposeForReview(process.env.NODE_ENV, window.location.search))
          Object.assign(window, {
            __gzRenderer: gl,
            __gzScene: scene,
            __gzCamera: camera,
          });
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

/** Parts built after the reveal, with the camera progress of the first stop that needs each. */
const BEHIND = [
  { key: "doors", at: SHOT.journey },
  { key: "beams", at: SHOT.journey },
  { key: "anubis", at: SHOT.hallEntry },
  { key: "rounds", at: SHOT.hallEntry },
  { key: "pillars", at: SHOT.chamber },
  { key: "monument", at: SHOT.eastDoor },
] as const;
type BehindKey = (typeof BEHIND)[number]["key"];

function Contents({ quality, still, instant, onReady }: Omit<Props, "tier" | "onLost"> & { quality: Quality }) {
  const [kit, setKit] = useState<{
    materials: Materials;
    sphinx: Statues["sphinx"];
  } | null>(null);
  // Everything behind the hero builds after the reveal, nearest the camera first.
  const [queue] = useState(() => createBehindQueue(() => rig.progress));
  // React may run this cleanup and the setup again on a live component (Strict Mode does): the queue comes back.
  useEffect(() => {
    queue.resume();
    return () => queue.cancel();
  }, [queue]);

  // Textures paint hieroglyphs from the page's font, so wait for it first. Then
  // sculpt the sphinx; both run within each frame's budget.
  useEffect(() => {
    let alive = true;
    let materials: Materials | null = null;
    let sphinx: Statues["sphinx"] | null = null;
    let images: ImageSets | null = null;
    // Photos download while the fonts load; painting waits for both.
    Promise.all([loadTextureFonts(), loadImageSets(quality.imageSize)])
      .then(([fonts, sets]) => {
        images = sets;
        // Reading shots are fitted to the carvings as the real fonts set them, before the first frame.
        if (fonts) setFitMeasure(fontMeasure());
        if (!alive) return null;
        performance.mark("gz:images-ready");
        markLoaded("images");
        return createMaterials(quality, sets);
      })
      .then((m) => {
        if (!m) return null;
        performance.mark("gz:textures-ready");
        markLoaded("textures");
        materials = m;
        return alive ? buildSphinx(quality.sculpt) : null;
      })
      .then((s) => {
        if (!s) return;
        performance.mark("gz:statues-ready");
        markLoaded("statues");
        sphinx = s;
        if (alive && materials) setKit({ materials, sphinx: s });
        else disposeGeometries(s);
      });
    return () => {
      alive = false;
      if (materials) disposeMaterials(materials);
      if (sphinx) disposeGeometries(sphinx);
      if (images) disposeImageSets(images);
    };
  }, [quality]);
  const materials = kit?.materials ?? null;
  // What every carving gets: the tier's memory for them, relief where bump maps are on, the canvas's
  // pixel ratio, and the stone photo's mean colour for the contrast check.
  const carve = useMemo<CarveTier | null>(
    () =>
      materials && {
        maxBytes: CARVE_BYTES[quality.tier],
        relief: quality.bump,
        dpr: Math.min(window.devicePixelRatio || 1, quality.maxDpr),
        photoMean: `#${materials.tabletPhoto.mean.getHexString()}`,
      },
    [materials, quality],
  );

  // Build the opening view one part per frame (each part creates its own geometry),
  // so mounting never holds the main thread for long. Rendering starts once it is in place.
  const [built, setBuilt] = useState(0);
  // One per entry in `opening` below.
  const OPENING = 7;
  useEffect(() => {
    if (built === OPENING) performance.mark("gz:parts-mounted");
    if (!materials || built >= OPENING) return;
    const id = requestAnimationFrame(() => setBuilt((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [materials, built]);

  // The behind parts, mounted one at a time by the queue; each job ends when its part shows.
  const [behind, setBehind] = useState<BehindKey[]>([]);
  const [anubis, setAnubis] = useState<Statues["anubis"] | null>(null);
  useEffect(() => () => void (anubis && disposeGeometries(anubis)), [anubis]);
  const [artifacts, setArtifacts] = useState<Record<1 | 2 | 3, ArtifactParts> | null>(null);
  useEffect(() => () => void (artifacts && disposeArtifacts(artifacts)), [artifacts]);
  const shown = useRef(new Map<BehindKey, () => void>());
  const onFirstFrame = () => {
    performance.mark("gz:opening-frame");
    onReady();
    if (queue.started) return;
    for (const part of BEHIND) {
      queue.add({
        ...part,
        run: async () => {
          if (part.key === "anubis") setAnubis(await buildAnubis(quality.sculpt));
          if (part.key === "pillars") setArtifacts(await buildArtifacts(quality.sculpt));
          await new Promise<void>((resolve) => {
            shown.current.set(part.key, resolve);
            setBehind((keys) => [...keys, part.key]);
          });
        },
      });
    }
    void queue
      .start()
      .then(() => queue.settled(frame))
      .then(() => {
        performance.mark("gz:behind-built");
        // The whole world is in: the preloader can let go.
        markLoaded("world");
      });
  };

  if (!kit || !materials || !carve) return null;
  const dpr = carve.dpr;
  const opening = [
    <Sky key="sky" stars={quality.stars} dpr={dpr} glow={materials.glow} sky={materials.sky} moon={materials.moon} />,
    <Desert key="desert" materials={materials} segments={quality.duneSegments} sphinx={kit.sphinx} />,
    <Temple key="temple" materials={materials} radial={quality.tier === "high" ? RADIAL_HIGH : 12} />,
    <Tablets key="tablets" materials={materials} carve={carve} />,
    // Every torch light is in the opening set: the light count must never change once shaders have compiled.
    <Torches key="torches" materials={materials} lights={quality.torchLights} />,
    <VisitorLamp key="lamp" />,
    still ? null : <Dust key="dust" count={quality.particles} dpr={dpr} />,
  ];
  const parts: Record<BehindKey, ReactNode> = {
    doors: <Doors materials={materials} carve={carve} still={still} />,
    beams: <Beams />,
    anubis: anubis ? <Anubis materials={materials} geo={anubis} /> : null,
    rounds: <RoundStelae materials={materials} carve={carve} />,
    pillars: artifacts ? (
      <Pillars
        artifacts={artifacts}
        materials={materials}
        carve={carve}
        grains={quality.pourGrains}
        still={still}
      />
    ) : null,
    monument: <Monument materials={materials} carve={carve} />,
  };
  return (
    <BehindContext.Provider value={queue}>
      <CameraRig still={still} instant={instant} />
      <Atmosphere shadows={quality.shadows} />
      {opening.slice(0, built)}
      {behind.map((key) => (
        <Reveal key={key} onReady={() => shown.current.get(key)?.()}>
          {parts[key]}
        </Reveal>
      ))}
      {built >= OPENING ? <FrameDriver quality={quality} onFirstFrame={onFirstFrame} /> : null}
    </BehindContext.Provider>
  );
}
