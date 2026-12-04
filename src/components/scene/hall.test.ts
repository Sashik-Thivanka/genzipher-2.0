import { expect, test } from "bun:test";
import { eyeGlint, oculusBoost } from "./hall";
import { SHOT } from "./layout";

test("Anubis's eyes glint brightest as the camera faces him", () => {
  expect(eyeGlint(SHOT.anubis)).toBe(1);
  expect(eyeGlint(SHOT.round1)).toBeLessThan(1);
  expect(eyeGlint(SHOT.round2)).toBeLessThan(1);
  expect(eyeGlint(SHOT.journey)).toBe(0);
});

test("the oculus brightens from the hall's entrance, holds across the rounds, and dims before the chamber", () => {
  expect(oculusBoost(SHOT.journey)).toBe(1);
  expect(oculusBoost(SHOT.round1)).toBeCloseTo(1.6, 6);
  expect(oculusBoost(SHOT.anubis)).toBeCloseTo(1.6, 6);
  expect(oculusBoost(SHOT.round2)).toBeCloseTo(1.6, 6);
  expect(oculusBoost(SHOT.chamber)).toBe(1);
  let last = oculusBoost(SHOT.hallEntry);
  for (let p = SHOT.hallEntry; p < SHOT.chamber; p += 0.01) {
    const b = oculusBoost(p);
    expect(b).toBeGreaterThanOrEqual(1);
    expect(b).toBeLessThanOrEqual(1.6);
    // Never a jump.
    expect(Math.abs(b - last)).toBeLessThan(0.05);
    last = b;
  }
});
