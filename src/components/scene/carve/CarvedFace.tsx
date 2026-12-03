"use client";

import { type ThreeElements, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import { staged } from "../materials";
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
  /** Called with each new carving (null when it is taken down), e.g. to seed its sand. */
  onCarving?: (carving: Carving | null, face: Face) => void;
} & Omit<ThreeElements["group"], "ref">;

let measure: Measure | null = null;
/** Wait after the last resize before re-laying out. */
const DEBOUNCE_MS = 200;

const dispose = (c: Carving) => {
  c.color.dispose();
  c.height.dispose();
};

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
export function CarvedFace({ surface, createMaterial, base, maxTexelsPerM, grainCount = 0, bumpScale = 4, onCarving, ...group }: Props) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const cls = layoutClass(size.width / size.height);
  const material = useMemo(() => createMaterial(), [createMaterial]);
  const [carved, setCarved] = useState<{ carving: Carving; face: Face; layout: CarvedLayout } | null>(null);
  const current = useRef<Carving | null>(null);
  const viewport = useRef({ w: size.width, h: size.height, dpr });
  const onCarvingRef = useRef(onCarving);
  useEffect(() => {
    viewport.current = { w: size.width, h: size.height, dpr };
    onCarvingRef.current = onCarving;
  });

  // Lay out and paint for this layout class.
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(
      async () => {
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
        const pose = pathPose(surface.read(), w / h);
        const perM = xHeightPx(surface, 1, pose, h).px;
        const texelsPerM = Math.min(maxTexelsPerM, Math.max(64, perM * Math.min(ratio, 1.5) * 1.1));
        const carving = await staged(paintCarving(layout, face, texelsPerM, base, grainCount));
        if (!alive) return dispose(carving);
        if (current.current) dispose(current.current);
        current.current = carving;
        setCarved({ carving, face, layout });
        onCarvingRef.current?.(carving, face);
      },
      current.current ? DEBOUNCE_MS : 0,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [cls, surface, base, grainCount, maxTexelsPerM]);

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

  useEffect(() => {
    if (!carved) return;
    material.map = carved.carving.color;
    material.bumpMap = carved.carving.height;
    material.bumpScale = bumpScale;
    material.needsUpdate = true;
  }, [carved, material, bumpScale]);

  // Is the stone readable at this viewport? If not, the page shows the copy instead.
  useEffect(() => {
    if (!carved) return;
    const pose = pathPose(surface.read(), size.width / size.height);
    markLegible(surface.id, xHeightPx(surface, carved.layout.bodySize, pose, size.height).px >= MIN_X_HEIGHT_PX);
  }, [carved, surface, size.width, size.height]);

  const [rx, ry, rz] = surface.rotation;
  return (
    <group position={surface.center} rotation={[rx, ry, rz, "YXZ"]} {...group}>
      {carved && (
        <mesh position-z={0.004} material={material}>
          <planeGeometry args={[carved.face.w, carved.face.h]} />
        </mesh>
      )}
    </group>
  );
}
