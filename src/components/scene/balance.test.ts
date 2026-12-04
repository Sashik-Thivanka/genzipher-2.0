import { expect, test } from "bun:test";
import { SHOT } from "./layout";
import { balanceTilt, eyeGlint, MAX_TILT, oculusBoost } from "./balance";

test("the heart's pan sinks at round 1, the feather's at round 2", () => {
  expect(MAX_TILT).toBe(0.22);
  expect(balanceTilt(SHOT.round1)).toBeCloseTo(MAX_TILT, 4);
  expect(balanceTilt(SHOT.round2)).toBeCloseTo(-MAX_TILT, 4);
});

test("it is level before the hall and settles by round 2 + 0.6", () => {
  expect(balanceTilt(SHOT.journey)).toBe(0);
  expect(balanceTilt(SHOT.round2 + 0.6)).toBeCloseTo(0, 6);
  expect(balanceTilt(SHOT.round2 + 1)).toBe(0);
});

test("settling overshoots once", () => {
  let crossings = 0;
  let prev = balanceTilt(SHOT.round2);
  for (let p = SHOT.round2 + 0.01; p < SHOT.round2 + 0.6; p += 0.01) {
    const t = balanceTilt(p);
    if (Math.sign(t) !== Math.sign(prev) && t !== 0 && prev !== 0) crossings++;
    prev = t;
  }
  expect(crossings).toBe(1);
});

test("the balance never jumps", () => {
  for (let p = SHOT.hallEntry - 1; p < SHOT.chamber + 1; p += 0.02) {
    expect(Math.abs(balanceTilt(p + 0.02) - balanceTilt(p))).toBeLessThan(0.05);
  }
});

test("Anubis's eyes glint brightest as the camera faces him", () => {
  expect(eyeGlint(SHOT.anubis)).toBe(1);
  expect(eyeGlint(SHOT.round1)).toBeLessThan(1);
  expect(eyeGlint(SHOT.round2)).toBeLessThan(1);
  expect(eyeGlint(SHOT.journey)).toBe(0);
});

test("the oculus brightens while the balance moves", () => {
  expect(oculusBoost(SHOT.journey)).toBe(1);
  expect(oculusBoost(SHOT.round1)).toBeCloseTo(1.6, 6);
  expect(oculusBoost(SHOT.round2 + 1)).toBe(1);
  for (let p = SHOT.hallEntry; p < SHOT.chamber; p += 0.05) {
    expect(oculusBoost(p)).toBeGreaterThanOrEqual(1);
    expect(oculusBoost(p)).toBeLessThanOrEqual(1.6);
  }
});
