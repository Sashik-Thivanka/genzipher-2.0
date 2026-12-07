import type { CarveStyle } from "./layout";

/**
 * The colours of carved copy. Every letter is cut and filled with the same near-black umber, whatever
 * its style: on the pale stone it holds at least 4.5:1 (see carvedContrast). Gold is the honour
 * colour, but on stone it is only ever a mark beside the text, never a letter: gilt on tan cannot
 * be read.
 */
export const INK = "#1c1108";
/** The stone's own colour, under the photograph's grain: pale enough that the ink holds 4.5:1 on the photographed stone. */
export const STONE = "#f2e2c0";
/** The weathered-stone photograph's mean colour (measured from public/textures/tablet), which the stone is multiplied by. */
export const PHOTO_MEAN = "#a98e69";
/** Gold leaf: the mark beside the next milestone's date. */
export const GOLD_LEAF = "#c3902c";

/** Pigment left in the letters, by style. */
export const PIGMENT: Record<CarveStyle, { color: string; alpha: number; rim?: string }> = {
  heading: { color: INK, alpha: 1 },
  body: { color: INK, alpha: 1 },
  bold: { color: INK, alpha: 1 },
  label: { color: INK, alpha: 1 },
  next: { color: INK, alpha: 1 },
};
