import { afterEach, beforeEach, expect, test } from "bun:test";
import type { PlacedRun } from "./layout";
import { writeRuns } from "./paint";

// The font stacks come from the page's CSS variables (textures.fonts); outside a browser, give it none.
const g = globalThis as Record<string, unknown>;
const saved = { document: g.document, getComputedStyle: g.getComputedStyle };
beforeEach(() => {
  g.document = { documentElement: {} };
  g.getComputedStyle = () => ({ getPropertyValue: () => "" });
});
afterEach(() => Object.assign(g, saved));

/** Records what the painter asks of a 2D context: the settings in force at each fillText. */
function recorder() {
  const calls: { text: string; x: number; y: number; maxWidth?: number; textRendering?: string; letterSpacing?: string }[] = [];
  const ctx = {
    textBaseline: "",
    textRendering: "auto",
    font: "",
    letterSpacing: "0px",
    fillStyle: "",
    fillText(text: string, x: number, y: number, maxWidth?: number) {
      calls.push({ text, x, y, maxWidth, textRendering: this.textRendering, letterSpacing: this.letterSpacing });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const run = (over: Partial<PlacedRun>): PlacedRun => ({ text: "Date & Duration:", style: "bold", x: 0.1, y: 0.2, size: 0.1, font: "bold", tracking: 0, width: 0.8, ...over });

test("each run is painted no wider than it was laid out, so small text can't run into its neighbour", () => {
  const { ctx, calls } = recorder();
  const k = 512;
  writeRuns(ctx, [run({}), run({ text: " January", style: "body", font: "body", x: 0.95, width: 0.4, lead: 0.02 })], k, () => "#000");
  expect(calls.map((c) => c.maxWidth)).toEqual([0.8 * k, 0.4 * k]);
  expect(calls[1].x).toBeCloseTo((0.95 + 0.02) * k, 9);
});

test("text is set with geometric precision: its width scales with its size, as the layout measured it", () => {
  const { ctx, calls } = recorder();
  writeRuns(ctx, [run({})], 300, () => "#000");
  expect(calls[0].textRendering).toBe("geometricPrecision");
});

test("a style the pass leaves out is not painted", () => {
  const { ctx, calls } = recorder();
  writeRuns(ctx, [run({}), run({ style: "body", font: "body" })], 300, (s) => (s === "bold" ? null : "#000"));
  expect(calls.length).toBe(1);
});
