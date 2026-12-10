import { expect, test } from "bun:test";
import {
  FILL_HOLD,
  fillTarget,
  LOAD_STEPS,
  type LoadStep,
  loadedFraction,
  markLoaded,
  PRELOADER_CAP_MS,
  PRELOADER_SOFT_CAP_MS,
  shouldLeave,
  STEP_WEIGHT,
  subscribeLoading,
} from "./loading";

test("six load steps, the opening frame then the rest of the world last, weighted to sum to one", () => {
  expect(LOAD_STEPS).toHaveLength(6);
  expect(new Set(LOAD_STEPS).size).toBe(6);
  expect(LOAD_STEPS.slice(-2)).toEqual(["frame", "world"]);
  const sum = LOAD_STEPS.reduce((s, step) => s + STEP_WEIGHT[step], 0);
  expect(sum).toBeCloseTo(1, 10);
  for (const step of LOAD_STEPS) expect(STEP_WEIGHT[step]).toBeGreaterThan(0);
});

test("each distinct step counts once, by its weight", () => {
  let calls = 0;
  const off = subscribeLoading(() => calls++);
  expect(loadedFraction()).toBe(0);
  markLoaded("fonts");
  markLoaded("images");
  expect(loadedFraction()).toBeCloseTo(STEP_WEIGHT.fonts + STEP_WEIGHT.images, 10);
  markLoaded("fonts");
  // Listeners hear new steps only.
  expect(calls).toBe(2);
  off();
  markLoaded("frame");
  expect(calls).toBe(2);
  expect(loadedFraction()).toBeCloseTo(STEP_WEIGHT.fonts + STEP_WEIGHT.images + STEP_WEIGHT.frame, 10);
});

test("the fill follows what has loaded, creeps while a step takes long, and is full only when all is in", () => {
  expect(fillTarget(0, 0)).toBe(0);
  expect(fillTarget(0.4, 0)).toBeCloseTo(0.4, 10);
  // Creeping: more with time, but never past the hold line or into a full logo.
  const a = fillTarget(0.4, 1000);
  const b = fillTarget(0.4, 8000);
  expect(a).toBeGreaterThan(0.4);
  expect(b).toBeGreaterThan(a);
  expect(fillTarget(0.4, 1e9)).toBeLessThan(1);
  expect(fillTarget(0.95, 1e9)).toBe(FILL_HOLD);
  expect(fillTarget(1, 0)).toBe(1);
  expect(fillTarget(1.2, 0)).toBe(1);
});

test("the preloader waits for the whole world, settles for the opening view after the soft cap, and gives up at the cap", () => {
  const all = new Set<LoadStep>(LOAD_STEPS);
  const opening = new Set<LoadStep>(["fonts", "images", "textures", "statues", "frame"]);
  const early = new Set<LoadStep>(["fonts", "images"]);
  expect(shouldLeave(all, 0)).toBe(true);
  expect(shouldLeave(opening, PRELOADER_SOFT_CAP_MS - 1)).toBe(false);
  expect(shouldLeave(opening, PRELOADER_SOFT_CAP_MS)).toBe(true);
  // No live view yet: keep covering until the hard cap.
  expect(shouldLeave(early, PRELOADER_SOFT_CAP_MS + 5000)).toBe(false);
  expect(shouldLeave(early, PRELOADER_CAP_MS)).toBe(true);
  expect(PRELOADER_CAP_MS).toBeGreaterThan(PRELOADER_SOFT_CAP_MS);
});

test("work held for the preloader runs once it lets go, and at once after", async () => {
  const { afterPreloader, markPreloaderGone, preloaderShowing } = await import("./loading");
  expect(preloaderShowing()).toBe(true);
  const ran: string[] = [];
  afterPreloader(() => ran.push("a"));
  const cancel = afterPreloader(() => ran.push("cancelled"));
  cancel();
  expect(ran).toEqual([]);
  markPreloaderGone();
  markPreloaderGone();
  expect(ran).toEqual(["a"]);
  expect(preloaderShowing()).toBe(false);
  afterPreloader(() => ran.push("b"));
  expect(ran).toEqual(["a", "b"]);
});
