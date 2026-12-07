import type { LayoutClass } from "../layout";
import type { Face } from "./layout";
import { SURFACES } from "./surfaces";

/**
 * How sharp each carving is painted: a texel for every pixel the canvas renders of it at its reading
 * shot (10% spare, at least 64 a metre), within the tier's GPU memory for carvings, which the faces
 * share by area. Texels beyond the canvas's resolution never reach the screen.
 */

/** GPU memory for all carvings together, by tier. */
export const CARVE_BYTES = { low: 48 * 2 ** 20, high: 96 * 2 ** 20 } as const;
/**
 * What a tier's carvings get: their memory, whether they are cut in relief, the canvas's pixel ratio,
 * and the stone photograph's mean colour (#rrggbb), for the contrast check.
 */
export type CarveTier = { maxBytes: number; relief: boolean; dpr: number; photoMean: string };
/** Bytes a texel costs: colour, and on the high tier a one-channel height map. */
export const bytesPerTexel = (relief: boolean) => (relief ? 5 : 4);
/** Mipmaps add a third. */
const MIPS = 4 / 3;

const area = (f: Face) => f.w * f.h;

/** A face's share of the carvings' memory: its share of their area, for this layout class. */
export function faceShare(surface: { faces: Record<LayoutClass, Face> }, cls: LayoutClass) {
  return area(surface.faces[cls]) / SURFACES.reduce((a, s) => a + area(s.faces[cls]), 0);
}

/** GPU bytes of a face painted at `texelsPerM`, mipmaps included. */
export const carveBytes = (face: Face, texelsPerM: number, perTexel: number) => area(face) * texelsPerM ** 2 * perTexel * MIPS;

/**
 * Texels per metre for a face seen at `pxPerM` CSS px a metre at its reading shot, on a canvas of
 * pixel ratio `dpr`, within `budget` bytes.
 */
export function carveTexels(pxPerM: number, dpr: number, face: Face, budget: number, perTexel: number) {
  const want = Math.max(64, pxPerM * dpr * 1.1);
  return Math.min(want, Math.sqrt(budget / (area(face) * perTexel * MIPS)));
}
