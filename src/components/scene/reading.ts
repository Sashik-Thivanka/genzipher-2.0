import * as THREE from "three";
import { smooth } from "./layout";

/**
 * The reading light: a carving is lit for reading while the camera stands at its stop, whatever the
 * torches, moon or tier are doing, and falls back into the scene's own light between stops. It adds
 * the surface's own colour (its stone and ink) times a warm white, so the ink keeps its contrast
 * against the stone while both brighten.
 */

/** Warm white: lamplight, not daylight. */
export const READ_LIGHT = new THREE.Color("#fff1dc");
/** How strong the reading light is at its stop (tuned against the reading stops' screenshots). */
export const READ_STRENGTH = 0.9;

/** Full within this much camera progress of the reading stop. */
const FULL = 0.15;
/** Gone this far from it. */
const GONE = 0.9;

/** The reading light's level on a carving read at `readAt`, with the camera at `progress`; `ignition` scales it. */
export function readingLevel(progress: number, readAt: number, ignition = 1) {
  return (1 - smooth(FULL, GONE, Math.abs(progress - readAt))) * ignition;
}

/** What a carved face's stone carries right now (see CarvedFace). */
export type FaceState = { painted: boolean; current: boolean; legible: boolean; still: boolean };

/** The stone carries the copy: painted, for this screen's shape, legible, and not under reduced motion. */
export const carriesCopy = (f: FaceState) => f.painted && f.current && f.legible && !f.still;

/**
 * The reading level a face reports to the page (lib/stage), so the veil yields while the stone is read;
 * null while the page shows the copy itself, which the veil must keep readable.
 */
export const veilReading = (level: number, f: FaceState) => (carriesCopy(f) ? level : null);

/**
 * Patch a material to take the reading light: `gzRead` (its colour times its level) adds the
 * surface's diffuse colour to what leaves it. Chains with earlier patches (withTempleShading).
 */
export function withReadingLight<T extends THREE.Material>(mat: T): { mat: T; uniform: { value: THREE.Color } } {
  const uniform = { value: new THREE.Color(0, 0, 0) };
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.gzRead = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 gzRead;")
      .replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * gzRead;\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => `${prevKey()}:read`;
  return { mat, uniform };
}
