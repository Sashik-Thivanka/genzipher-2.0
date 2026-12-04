import { expect, test } from "bun:test";
import { SHOT, SHOTS } from "./layout";
import { pathPose } from "./path";

test("a shot's wide pose is its own position and target", () => {
  const s = SHOTS[SHOT.partners];
  const pose = pathPose(SHOT.partners, 16 / 9);
  for (let k = 0; k < 3; k++) {
    expect(pose.p[k]).toBeCloseTo(s.p[k], 4);
    expect(pose.t[k]).toBeCloseTo(s.t[k], 4);
  }
});

test("on a phone a shot with pTall stands there (before stepping back along the view)", () => {
  const s = SHOTS[SHOT.partners];
  expect(s.pTall).toBeDefined();
  const pose = pathPose(SHOT.partners, 390 / 844);
  // Stepping back moves along the view axis from pTall toward the camera side; x stays on pTall's line.
  const tt = s.tTall ?? s.t;
  const dir = [s.pTall![0] - tt[0], s.pTall![1] - tt[1], s.pTall![2] - tt[2]];
  const len = Math.hypot(...dir);
  const k = (pose.p[2] - s.pTall![2]) / (dir[2] / len);
  for (let i = 0; i < 3; i++) expect(pose.p[i]).toBeCloseTo(s.pTall![i] + (dir[i] / len) * k, 3);
  expect(k).toBeGreaterThan(0);
});
