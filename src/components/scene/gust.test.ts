import { expect, test } from "bun:test";
import { duneHeight } from "./Desert";
import { groundPoint } from "./gust";

const s = Math.SQRT1_2;

test("a ray 45° down onto flat ground lands where it should, to the centimetre", () => {
  const hit = groundPoint([0, 2, 0], [0, -s, s], () => 0)!;
  expect(hit).not.toBeNull();
  expect(Math.abs(hit[0])).toBeLessThan(0.01);
  expect(Math.abs(hit[1])).toBeLessThan(0.01);
  expect(Math.abs(hit[2] - 2)).toBeLessThan(0.01);
});

test("a ray into the sky (or past maxT) finds no ground", () => {
  expect(groundPoint([0, 2, 0], [0, 0.3, 1], () => 0)).toBeNull();
  expect(groundPoint([0, 2, 0], [0, -0.01, 1], () => 0, 60)).toBeNull();
});

test("it lands on the dunes", () => {
  const origin: [number, number, number] = [0, 4, -60];
  const d = [0.2, -0.35, -1];
  const n = Math.hypot(...d);
  const hit = groundPoint(origin, [d[0] / n, d[1] / n, d[2] / n], duneHeight)!;
  expect(hit).not.toBeNull();
  expect(Math.abs(hit[1] - duneHeight(hit[0], hit[2]))).toBeLessThan(0.01);
});
