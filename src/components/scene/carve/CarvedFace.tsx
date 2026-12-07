"use client";

import { type ThreeElements, useFrame, useThree } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import { DataTexture, NoColorSpace, SRGBColorSpace } from "three";
import { useReducedMotion } from "@/lib/gsap";
import { BehindContext } from "../Behind";
import { staged } from "../staged";
import { uploadTextures } from "../upload";
import { layoutClass } from "../layout";
import { pathPose } from "../path";
import { loadTextureFonts } from "../textures";
import { type CarvedLayout, type Face, layoutCarving, type Measure } from "./layout";
import { MIN_X_HEIGHT_PX, xHeightPx } from "./legibility";
import { canvasMeasure, type Carving, paintCarving } from "./paint";
import type { CarvedSurface } from "./surfaces";

type Props = {
  surface: CarvedSurface;
  /** A fresh material for this face (it gets the carving's maps). */
  createMaterial: () => THREE.MeshLambertMaterial;
  /** The photographed stone under the pigment. */
  base: CanvasImageSource | null;
  /** The tier's ceiling on texture resolution. */
  maxTexelsPerM: number;
  grainCount?: number;
  bumpScale?: number;
  /** Self-light from the carving's own colour, so the copy reads in moonlight and between torches. */
  glow?: number;
  /** Scales the glow by the camera's z each frame (0 → 1): a door's carving glows only once its lamps are lit. */
  glowAt?: (cameraZ: number) => number;
  /** Called with each new carving (null when it is taken down), e.g. to seed its sand. */
  onCarving?: (carving: Carving | null, face: Face) => void;
  /**
   * The stone the face is cut into, built for the current face size: its
   * material group 0 is the carved panel (UVs over [0,1]²), the rest wear
   * `material`. Without it the carving is a bare plane.
   */
  stone?: {
    build: (face: Face) => THREE.BufferGeometry;
    material: THREE.Material;
  };
} & Omit<ThreeElements["group"], "ref">;

let measure: Measure | null = null;
/** The panel's colour before its carving is painted (the carving's own stone, without the photo). */
const BARE = "#cdb48f";
/** Wait after the last resize before re-laying out. */
const DEBOUNCE_MS = 200;

const dispose = (c: Carving) => {
  c.color.dispose();
  c.height.dispose();
};

const placeholders: Partial<Record<"white" | "flat", THREE.Texture>> = {};
/** A one-pixel texture standing in for a map not painted yet: white colour, or a flat height. */
function placeholder(kind: "white" | "flat") {
  return (placeholders[kind] ??= (() => {
    const v = kind === "white" ? 255 : 128;
    const tex = new DataTexture(new Uint8Array([v, v, v, 255]), 1, 1);
    tex.colorSpace = kind === "white" ? SRGBColorSpace : NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  })());
}

/** Mark the DOM copy readable (shown over the veil) when the stone cannot be read at this viewport. */
function markLegible(id: string, legible: boolean | null) {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-carved="${id}"]`)) {
    if (legible === null) delete el.dataset.legible;
    else el.dataset.legible = String(legible);
  }
}

/**
 * A carved face: lays the surface's copy out for the current layout class,
 * paints it in per-frame stages, and shows it as a plane just proud of the
 * stone. Re-lays out only when the layout class changes (debounced); swaps
 * the new textures in when they are ready and disposes the old.
 */
export function CarvedFace({
  surface,
  createMaterial,
  base,
  maxTexelsPerM,
  grainCount = 0,
  bumpScale = 4,
  glow = 0.34,
  glowAt,
  onCarving,
  stone,
  ...group
}: Props) {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const queue = useContext(BehindContext);
  const dpr = useThree((s) => s.viewport.dpr);
  const cls = layoutClass(size.width / size.height);
  const material = useMemo(() => createMaterial(), [createMaterial]);
  const [carved, setCarved] = useState<{
    carving: Carving;
    face: Face;
    layout: CarvedLayout;
  } | null>(null);
  // The stone follows the layout class at once; its panel shows bare stone until the carving is painted.
  const face = surface.faces[cls];
  const build = stone?.build;
  const geometry = useMemo(() => build?.(face) ?? null, [build, face]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  const current = useRef<Carving | null>(null);
  const viewport = useRef({ w: size.width, h: size.height, dpr });
  const onCarvingRef = useRef(onCarving);
  useEffect(() => {
    viewport.current = { w: size.width, h: size.height, dpr };
    onCarvingRef.current = onCarving;
  });

  // Lay out and paint for this layout class: a job in the world's build queue, nearest stop first.
  useEffect(() => {
    let alive = true;
    const paint = async () => {
      if (!(await loadTextureFonts())) {
        document.documentElement.dataset.carving = "off";
        return;
      }
      if (!alive) return;
      const face = surface.faces[cls];
      measure ??= canvasMeasure();
      const layout = layoutCarving(surface.blocks(), face, measure, surface.opts);
      // Enough texels that letters are never minified at the reading shot, within the tier's ceiling.
      const { w, h, dpr: ratio } = viewport.current;
      const pose = pathPose(surface.read(), { w, h });
      const perM = xHeightPx(surface, 1, pose, h).px;
      const texelsPerM = Math.min(maxTexelsPerM, Math.max(64, perM * Math.min(ratio, 1.5) * 1.1));
      const carving = await staged(paintCarving(layout, face, texelsPerM, base, grainCount));
      // Upload before it shows, within the frame budget, so the swap never stalls a frame.
      if (!alive || !(await uploadTextures(gl, [carving.color, carving.height], () => !alive))) return dispose(carving);
      if (current.current) dispose(current.current);
      current.current = carving;
      setCarved({ carving, face, layout });
      onCarvingRef.current?.(carving, face);
    };
    const timer = setTimeout(
      () =>
        queue
          ? queue.add({
              key: `carving:${surface.id}`,
              at: surface.read(),
              run: paint,
            })
          : void paint(),
      current.current ? DEBOUNCE_MS : 0,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [cls, surface, base, grainCount, maxTexelsPerM, gl, queue]);

  useEffect(
    () => () => {
      if (current.current) dispose(current.current);
      current.current = null;
      onCarvingRef.current?.(null, surface.faces.wide);
      markLegible(surface.id, null);
      material.dispose();
    },
    [material, surface],
  );

  // Is the stone readable at this viewport? If not, the page shows the copy, and the panel goes bare.
  const legible = useMemo(() => {
    if (!carved) return true;
    const pose = pathPose(surface.read(), { w: size.width, h: size.height });
    return xHeightPx(surface, carved.layout.bodySize, pose, size.height).px >= MIN_X_HEIGHT_PX;
  }, [carved, surface, size.width, size.height]);
  // With reduced motion the page's copy reads on the veil (see globals.css), so the stone stays bare beneath it.
  const still = useReducedMotion();
  // A carving painted for another class waits under bare stone until its repaint lands.
  const fresh = carved !== null && carved.face === face && legible && !still;
  // The page hides its copy only once the stone carries it: until then (not painted, repainting) it shows.
  useEffect(() => {
    markLegible(surface.id, fresh ? true : carved && !legible ? false : null);
  }, [carved, fresh, legible, surface.id]);
  // Bare stone wears one-pixel stand-ins rather than no maps, so the shader is the same before and
  // after the carving lands and nothing recompiles when it does.
  useEffect(() => {
    material.map = fresh ? carved.carving.color : placeholder("white");
    material.bumpMap = fresh ? carved.carving.height : placeholder("flat");
    material.bumpScale = bumpScale;
    material.color.set(fresh ? "#ffffff" : BARE);
    material.emissiveMap = fresh ? carved.carving.color : placeholder("white");
    material.emissive.set(fresh ? "#ffffff" : "#000000");
    material.emissiveIntensity = glow;
    material.needsUpdate = true;
  }, [carved, fresh, material, bumpScale, glow]);
  useFrame(({ camera }) => {
    if (glowAt) material.emissiveIntensity = glow * glowAt(camera.position.z);
  });

  const [rx, ry, rz] = surface.rotation;
  return (
    <group position={surface.center} rotation={[rx, ry, rz, "YXZ"]} {...group}>
      {geometry && stone ? (
        <mesh geometry={geometry} material={[material, stone.material]} />
      ) : (
        fresh && (
          <mesh position-z={0.004} material={material}>
            <planeGeometry args={[face.w, face.h]} />
          </mesh>
        )
      )}
    </group>
  );
}
