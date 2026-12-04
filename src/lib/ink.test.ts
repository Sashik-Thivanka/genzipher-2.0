import { expect, test } from "bun:test";
import { fitInk } from "./ink";

// A line-height: 1 box of 40 px; the font's ascent 32 and descent 8 (baseline 32 px from the top, 12 px below centre).
const font = { fontAscent: 32, fontDescent: 8 };

/** Where the ink's centre ends up, relative to the box's centre, after `transform: translateY(dy) scale(scale)` about the centre. */
const inkCentre = (m: { fontAscent: number; fontDescent: number; inkAscent: number; inkDescent: number }, fit: { scale: number; dy: number }) =>
  fit.scale * ((m.fontAscent - m.fontDescent) / 2 + (m.inkDescent - m.inkAscent) / 2) + fit.dy;

test("a glyph's ink is centred on its box, whatever its own ascent and descent", () => {
  for (const ink of [
    { inkAscent: 28, inkDescent: 0, inkWidth: 20 }, // a capital on the baseline
    { inkAscent: 6, inkDescent: 2, inkWidth: 30 }, // a low, wide sign
    { inkAscent: 30, inkDescent: 9, inkWidth: 12 }, // a tall sign through the baseline
  ]) {
    const m = { ...font, ...ink };
    const fit = fitInk(m, { maxWidth: 40, targetHeight: 28 });
    expect(inkCentre(m, fit)).toBeCloseTo(0, 6);
  }
});

test("a sign grows to the letters' height but never wider than its cell", () => {
  // Small and narrow: grows to the target height.
  expect(fitInk({ ...font, inkAscent: 10, inkDescent: 0, inkWidth: 10 }, { maxWidth: 40, targetHeight: 28 }).scale).toBeCloseTo(2.8, 6);
  // Wide: held to the cell's width.
  expect(fitInk({ ...font, inkAscent: 6, inkDescent: 2, inkWidth: 50 }, { maxWidth: 40, targetHeight: 28 }).scale).toBeCloseTo(0.8, 6);
});

test("without a target height a glyph keeps its size and is only centred", () => {
  expect(fitInk({ ...font, inkAscent: 28, inkDescent: 0, inkWidth: 20 }, { maxWidth: 40 }).scale).toBe(1);
});
