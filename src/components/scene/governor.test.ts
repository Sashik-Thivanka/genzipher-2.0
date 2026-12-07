import { expect, test } from "bun:test";
import { createGovernor, govern } from "./governor";

/** Feed `n` frames of `ms` each from `t0` (seconds); returns the last scale set, or null. */
function run(g: ReturnType<typeof createGovernor>, t0: number, n: number, ms: number, moving: boolean) {
  let set: number | null = null;
  let t = t0;
  for (let i = 0; i < n; i++) {
    t += ms / 1000;
    set = govern(g, t, ms, moving) ?? set;
  }
  return { set, t };
}

test("slow frames while the camera moves lower the resolution, fast ones raise it", () => {
  const g = createGovernor();
  const slow = run(g, 3, 40, 45, true);
  expect(slow.set).toBeCloseTo(0.7, 9);
  const fast = run(g, slow.t + 3, 40, 12, true);
  expect(fast.set).toBeCloseTo(0.78, 9);
});

test("once the camera has rested, full resolution returns so a carving reads sharp", () => {
  const g = createGovernor();
  const slow = run(g, 3, 40, 45, true);
  expect(g.scale).toBeLessThan(1);
  // A moment's pause does nothing; a rest restores it.
  expect(run(g, slow.t, 5, 33, false).set).toBeNull();
  expect(run(g, slow.t, 30, 33, false).set).toBe(1);
  expect(g.scale).toBe(1);
});

test("never below 0.55, and frames longer than a hitch are ignored", () => {
  const g = createGovernor();
  let t = 3;
  for (let k = 0; k < 10; k++) t = run(g, t + 3, 40, 80, true).t;
  expect(g.scale).toBeCloseTo(0.55, 9);
  const h = createGovernor();
  expect(run(h, 3, 40, 400, true).set).toBeNull();
});
