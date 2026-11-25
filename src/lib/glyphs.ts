/**
 * Hieroglyph helpers. Every glyph here is in the Unicode Egyptian Hieroglyphs
 * block (U+13000), so they are surrogate pairs: split with Array.from, never
 * split("").
 */

/** Scramble alphabet for the decode effect. */
export const SCRAMBLE_GLYPHS = Array.from("𓀀𓁐𓂀𓃒𓄿𓅓𓆣𓇋𓈖𓉐𓊪𓋹𓌳𓍯𓎛𓏏𓐍");

/** Egyptian numerals 1–9 (Gardiner Z15 to Z15H): stacked strokes. */
export const NUMERALS = Array.from("𓏺𓏻𓏼𓏽𓏾𓏿𓐀𓐁𓐂");

/**
 * The popular "hieroglyph alphabet": the closest uniliteral sign for each
 * Latin sound. It is a transliteration aid, not a translation.
 */
const UNILITERALS: Record<string, string> = {
  A: "𓄿", // G1 vulture
  B: "𓃀", // D58 foot
  C: "𓎡", // V31 basket (k)
  D: "𓂧", // D46 hand
  E: "𓇋", // M17 reed
  F: "𓆑", // I9 horned viper
  G: "𓎼", // W11 jar stand
  H: "𓉔", // O4 shelter
  I: "𓇋", // M17 reed
  J: "𓆓", // I10 cobra
  K: "𓎡", // V31 basket
  L: "𓃭", // E23 lion
  M: "𓅓", // G17 owl
  N: "𓈖", // N35 water
  O: "𓅱", // G43 quail chick
  P: "𓊪", // Q3 stool
  Q: "𓈎", // N29 hill
  R: "𓂋", // D21 mouth
  S: "𓋴", // S29 folded cloth
  T: "𓏏", // X1 bread
  U: "𓅱", // G43 quail chick
  V: "𓆑", // I9 horned viper
  W: "𓅱", // G43 quail chick
  X: "𓎡𓋴", // k + s
  Y: "𓇌", // M17A two reeds
  Z: "𓊃", // O34 door bolt
};

const DIGRAPHS: Record<string, string> = {
  SH: "𓈙", // N37 pool
  KH: "𓐍", // Aa1 placenta
  CH: "𓍿", // V13 tethering rope
};

/** Spell a Latin word in uniliteral hieroglyphs (letters only, digraphs first). */
export function transliterate(word: string): string {
  const letters = word.toUpperCase().replace(/[^A-Z]/g, "");
  let out = "";
  for (let i = 0; i < letters.length; i++) {
    const pair = letters.slice(i, i + 2);
    if (DIGRAPHS[pair]) {
      out += DIGRAPHS[pair];
      i++;
    } else {
      out += UNILITERALS[letters[i]] ?? "";
    }
  }
  return out;
}

/** Egyptian numeral for 1–9; larger or smaller values fall back to digits. */
export function numeral(n: number): string {
  return NUMERALS[n - 1] ?? String(n);
}
