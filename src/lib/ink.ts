/** A glyph's metrics, as canvas measureText gives them (px, y up from the baseline). */
export type InkMetrics = {
  /** The font's ascent and descent: in a `line-height: 1` box, the baseline sits (ascent − descent) / 2 below its centre. */
  fontAscent: number;
  fontDescent: number;
  /** The glyph's own ink, above and below the baseline, and its width. */
  inkAscent: number;
  inkDescent: number;
  inkWidth: number;
};

/**
 * How to set a glyph in a `line-height: 1` box so that its ink, not its line
 * box, is centred, and (given a target height) it is as tall as the letters
 * beside it without outgrowing its cell. Apply as
 * `transform: translateY(dy) scale(scale)` about the box's centre.
 * Hieroglyphs sit anywhere from low and wide to tall through the baseline,
 * so a row of them only lines up this way.
 */
export function fitInk(m: InkMetrics, box: { maxWidth: number; targetHeight?: number }): { scale: number; dy: number } {
  const height = m.inkAscent + m.inkDescent;
  const scale =
    box.targetHeight && height > 0 && m.inkWidth > 0 ? Math.min(box.targetHeight / height, box.maxWidth / m.inkWidth) : 1;
  // The ink's centre, below the box's centre (y down).
  const centre = (m.fontAscent - m.fontDescent) / 2 + (m.inkDescent - m.inkAscent) / 2;
  return { scale, dy: -scale * centre };
}
