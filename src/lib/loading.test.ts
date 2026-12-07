import { expect, test } from "bun:test";
import { LOAD_STEPS, loadedFraction, markLoaded, PRELOADER_CAP_MS, SIGN_STEP_MS, signsShown, subscribeLoading } from "./loading";

test("five load steps, the last the world's first frame, and a twenty-second cap", () => {
  expect(LOAD_STEPS).toHaveLength(5);
  expect(new Set(LOAD_STEPS).size).toBe(5);
  expect(LOAD_STEPS.at(-1)).toBe("frame");
  // Only a safety net: long enough that a slow phone still goes from the preloader straight to the temple.
  expect(PRELOADER_CAP_MS).toBe(20000);
});

test("each distinct step counts once, equally", () => {
  let calls = 0;
  const off = subscribeLoading(() => calls++);
  expect(loadedFraction()).toBe(0);
  markLoaded("fonts");
  markLoaded("images");
  expect(loadedFraction()).toBeCloseTo(0.4, 10);
  markLoaded("fonts");
  expect(loadedFraction()).toBeCloseTo(0.4, 10);
  // Listeners hear new steps only.
  expect(calls).toBe(2);
  off();
  markLoaded("frame");
  expect(calls).toBe(2);
  expect(loadedFraction()).toBeCloseTo(0.6, 10);
});

test("signs decode in proportion to what has loaded", () => {
  expect(signsShown(0, 9)).toBe(0);
  expect(signsShown(0.5, 9)).toBe(4);
  expect(signsShown(0.999, 9)).toBe(8);
  expect(signsShown(1, 9)).toBe(9);
  expect(signsShown(1.2, 9)).toBe(9);
});

test("signs keep decoding while a step takes long, one per SIGN_STEP_MS", () => {
  expect(SIGN_STEP_MS).toBe(1200);
  expect(signsShown(0, 9, 2500)).toBe(2);
  expect(signsShown(0.2, 9, 0)).toBe(1);
  // Time alone never shows the last sign: that waits for everything to be in.
  expect(signsShown(0.8, 9, 60000)).toBe(8);
  expect(signsShown(1, 9, 0)).toBe(9);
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
