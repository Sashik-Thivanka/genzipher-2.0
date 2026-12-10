import { expect, test } from "bun:test";
import { PILLARS, SHOT } from "./layout";
import { pillarRise } from "./rise";

test("pillars are buried until the chamber and all up by the prizes shot", () => {
  for (const place of [1, 2, 3] as const) expect(pillarRise(place, SHOT.chamber)).toBe(0);
  for (const place of [1, 2, 3] as const) expect(pillarRise(place, SHOT.prizes)).toBe(1);
  for (const place of [1, 2, 3] as const) expect(pillarRise(place, SHOT.contact)).toBe(1);
});

test("third rises first, then second, then first", () => {
  for (let p = SHOT.chamber - 0.5; p <= SHOT.prizes + 0.5; p += 0.01) {
    expect(pillarRise(3, p)).toBeGreaterThanOrEqual(pillarRise(2, p));
    expect(pillarRise(2, p)).toBeGreaterThanOrEqual(pillarRise(1, p));
  }
  // Each takes 0.35 of progress: at some point only the third is moving.
  const mid3 = SHOT.chamber + 0.15;
  expect(pillarRise(3, mid3)).toBeGreaterThan(0);
  expect(pillarRise(2, mid3)).toBe(0);
});

test("first place is centred and tallest", () => {
  const first = PILLARS.find((p) => p.place === 1)!;
  expect(first.x).toBe(0);
  for (const p of PILLARS) if (p.place !== 1) expect(first.height).toBeGreaterThan(p.height);
});
