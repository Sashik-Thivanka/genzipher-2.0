"use client";

import { type ThreeElements, useFrame, useThree } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import { DataTexture, NoColorSpace, SRGBColorSpace } from "three";
import { useReducedMotion } from "@/lib/gsap";
import { BehindContext } from "../Behind";
import { reportReading } from "@/lib/stage";
import { carriesCopy, type FaceState, READ_LIGHT, READ_STRENGTH, readingLevel, veilReading } from "../reading";
import { rig } from "../rig";
import { staged } from "../staged";
import { uploadTextures } from "../upload";
import { layoutClass } from "../layout";
import { pathPose } from "../path";
import { loadTextureFonts } from "../textures";
import { type CarvedLayout, type Face, layoutCarving } from "./layout";
import { carvedContrast, facePxPerM } from "./legibility";
import { type Carving, fontMeasure, paintCarving } from "./paint";
import { loadLogo } from "./logo";
import type { CarvedSurface } from "./surfaces";
import { bytesPerTexel, type CarveTier, carveTexels, faceShare } from "./texels";

type Props = {
  surface: CarvedSurface;
  /** A fresh material for this face (it gets the carving's maps). */
  createMaterial: () => THREE.MeshLambertMaterial;
  /** The photographed stone under the pigment. */
  base: CanvasImageSource | null;
  /** The tier's memory for carvings, relief and pixel ratio (see texels.ts). */
  carve: CarveTier;
  /** While false the carving is freed and the panel shows bare stone; true again paints it afresh. */
  paint?: boolean;
  bumpScale?: number;
  /** Scales the reading light by the camera's z each frame (0 → 1): a door is lit for reading once its lamps are. */
  ignition?: (cameraZ: number) => number;
  /**
   * The stone the face is cut into, built for the current face size: its
   * material group 0 is the carved panel (UVs over [0,1]²); group 1 on wear
   * `material`, or its entries in turn. Without it the carving is a bare plane.
   */
  stone?: {
    build: (face: Face) => THREE.BufferGeometry;
    material: THREE.Material | readonly THREE.Material[];
  };
} & Omit<ThreeElements["group"], "ref">;

/** The panel's colour before its carving is painted (the carving's own stone, without the photo). */
const BARE = "#cdb48f";
/** Wait after the last resize before re-laying out. */
const DEBOUNCE_MS = 200;

const dispose = (c: Carving) => {
  c.color.dispose();
  c.height?.dispose();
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

/**
 * Show bare stone: one-pixel stand-ins rather than no maps, so the shader is the same before and
 * after a carving lands and nothing recompiles. Without relief there is never a bump map.
 */
function wearBare(material: THREE.MeshLambertMaterial, relief: boolean) {
  material.map = placeholder("white");
  material.bumpMap = relief ? placeholder("flat") : null;
  material.color.set(BARE);
  material.needsUpdate = true;
}

/** Mark the DOM copy readable (shown on the page) when the stone cannot be read at this viewport. */
function markLegible(id: string, legible: boolean | null) {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-carved="${id}"]`)) {
    if (legible === null) delete el.dataset.legible;
    else {
      el.dataset.legible = String(legible);
      // A carving has landed again: the copy follows it once more.
      delete el.dataset.freed;
    }
  }
}

/**
 * Mark the DOM copy of a face whose carving was freed on purpose (a door that has sunk): the
 * stone that carried it is gone, so the copy stays hidden rather than standing in as a card, also
 * while walking back until the carving is painted again (see globals.css).
 */
function markFreed(id: string, freed: boolean) {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-carved="${id}"]`)) {
    if (freed) el.dataset.freed = "";
    else delete el.dataset.freed;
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
  carve,
  paint: wanted = true,
  bumpScale = 4,
  ignition,
  stone,
  ...group
}: Props) {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const queue = useContext(BehindContext);
  const { maxBytes, relief, dpr, photoMean } = carve;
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
  const viewport = useRef({ w: size.width, h: size.height });
  useEffect(() => {
    viewport.current = { w: size.width, h: size.height };
  });

  // Lay out and paint for this layout class: a job in the world's build queue, nearest stop first.
  useEffect(() => {
    // Not wanted (a door that has sunk into the floor): free the textures, bare stone first so none is drawn freed.
    if (!wanted) {
      if (current.current) {
        wearBare(material, relief);
        dispose(current.current);
        current.current = null;
        setCarved(null);
        markFreed(surface.id, true);
      }
      return;
    }
    let alive = true;
    const paint = async () => {
      if (!(await loadTextureFonts())) {
        document.documentElement.dataset.carving = "off";
        return;
      }
      if (!alive) return;
      const face = surface.faces[cls];
      const layout = layoutCarving(surface.blocks(), face, fontMeasure(), surface.opts);
      // A texel for every pixel the canvas renders of it at the reading shot, within its share of memory.
      const { w, h } = viewport.current;
      const pose = pathPose(surface.read(), { w, h });
      const budget = maxBytes * faceShare(surface, cls);
      const texelsPerM = carveTexels(facePxPerM(surface, pose, h), dpr, face, budget, bytesPerTexel(relief));
      // A sponsor's logo, where the face has one (the partners' monument): left off if it fails to load.
      const image = surface.logo ? await loadLogo(surface.logo.src) : null;
      if (!alive) return;
      const logo = image && surface.logo ? { image, gold: surface.logo.gold } : null;
      const carving = await staged(paintCarving(layout, face, texelsPerM, base, relief, logo));
      // Upload before it shows, within the frame budget, so the swap never stalls a frame.
      const maps = carving.height ? [carving.color, carving.height] : [carving.color];
      if (!alive || !(await uploadTextures(gl, maps, () => !alive))) return dispose(carving);
      if (current.current) dispose(current.current);
      current.current = carving;
      setCarved({ carving, face, layout });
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
  }, [cls, surface, base, maxBytes, relief, dpr, wanted, material, gl, queue]);

  useEffect(
    () => () => {
      if (current.current) dispose(current.current);
      current.current = null;
      markLegible(surface.id, null);
      markFreed(surface.id, false);
      material.dispose();
    },
    [material, surface],
  );

  // Is the ink dark enough on its stone? If not, the page shows the copy, and the panel goes bare. Size
  // never decides it: on any screen the text stays carved on its stone (the reading shots are fitted so it
  // reads; see fit.ts), never lifted off it onto the page.
  const legible = useMemo(() => carvedContrast(photoMean) >= 4.5, [photoMean]);
  // With reduced motion the page's copy shows (see globals.css), so the stone stays bare beneath it.
  const still = useReducedMotion();
  // A carving painted for another class waits under bare stone until its repaint lands.
  const state: FaceState = { painted: carved !== null, current: carved?.face === face, legible, still };
  const fresh = carved !== null && carriesCopy(state);
  // The page hides its copy only once the stone carries it: until then (not painted, repainting) it shows.
  useEffect(() => {
    markLegible(surface.id, fresh ? true : carved && !legible ? false : null);
  }, [carved, fresh, legible, surface.id]);
  useEffect(() => {
    material.bumpScale = bumpScale;
    if (!fresh) return wearBare(material, relief);
    material.map = carved.carving.color;
    material.bumpMap = relief ? carved.carving.height : null;
    material.color.set("#ffffff");
    material.needsUpdate = true;
  }, [carved, fresh, material, bumpScale, relief]);
  // The reading light: full at this face's stop, whatever else lights the scene (see reading.ts), and
  // a chapter's veil yields to it (lib/stage). Both only while the stone carries the copy: a bare panel
  // under the page's copy stays plain stone, and the veil keeps that copy readable.
  const read = material.userData.gzRead as { value: THREE.Color } | undefined;
  useFrame(({ camera }) => {
    const level = veilReading(readingLevel(rig.progress, surface.read(), ignition ? ignition(camera.position.z) : 1), state);
    read?.value.copy(READ_LIGHT).multiplyScalar(READ_STRENGTH * (level ?? 0));
    reportReading(surface.id, level);
  });
  useEffect(() => () => reportReading(surface.id, null), [surface.id]);

  const [rx, ry, rz] = surface.rotation;
  return (
    <group position={surface.center} rotation={[rx, ry, rz, "YXZ"]} {...group}>
      {geometry && stone ? (
        <mesh geometry={geometry} material={[material, ...[stone.material].flat()]} />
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
