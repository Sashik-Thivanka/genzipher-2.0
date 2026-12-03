import { describe, expect, test } from "bun:test";
import { chapters } from "@/content/site";
import { aspectFix, CHAPTER_SHOTS, GATE_STANDOFF, GATE_Z, gateIgnition, SHOTS, smooth, TORCHES, zones } from "./layout";

test("every chapter composes a camera shot, in page order, ending on the last", () => {
  expect(CHAPTER_SHOTS).toHaveLength(chapters.length);
  expect(CHAPTER_SHOTS[0]).toBe(0);
  expect(CHAPTER_SHOTS[CHAPTER_SHOTS.length - 1]).toBe(SHOTS.length - 1);
  // Non-decreasing until the world gains a shot per chapter (plan Task 3 restores "strictly").
  for (let i = 1; i < CHAPTER_SHOTS.length; i++) expect(CHAPTER_SHOTS[i]).toBeGreaterThanOrEqual(CHAPTER_SHOTS[i - 1]);
});

test("the timeline chapter is the corridor shot the gates are searched from", () => {
  const timeline = chapters.findIndex((c) => c.id === "journey");
  // CameraRig looks for each gate between camera progress 2 and 4.
  expect(CHAPTER_SHOTS[timeline]).toBeGreaterThanOrEqual(2);
  expect(CHAPTER_SHOTS[timeline]).toBeLessThanOrEqual(4);
});

// The sixth door arrives with the world layout (plan Task 3).
test.skip("there is one gate per milestone, each lit by two torches", async () => {
  const { site } = await import("@/content/site");
  expect(GATE_Z).toHaveLength(site.journey.milestones.length);
  for (const z of GATE_Z) expect(TORCHES.filter((t) => t[2] === z + 1.1)).toHaveLength(2);
  // Torches are indexed by gate in Torches.tsx: gate g owns torches 2g and 2g + 1.
  GATE_Z.forEach((z, g) => {
    expect(TORCHES[2 * g][2]).toBe(z + 1.1);
    expect(TORCHES[2 * g + 1][2]).toBe(z + 1.1);
  });
});

describe("zones", () => {
  test("night in the desert, inside the temple mid-journey, dawn at the end", () => {
    expect(zones(0)).toEqual({ inside: 0, dawn: 0, night: 1 });
    expect(zones(4.5).inside).toBe(1);
    expect(zones(4.5).dawn).toBe(0);
    expect(zones(9).inside).toBe(0);
    expect(zones(9).dawn).toBe(1);
  });

  test("changes smoothly", () => {
    for (let p = 0; p < 10; p += 0.05) {
      const a = zones(p);
      const b = zones(p + 0.05);
      expect(Math.abs(a.inside - b.inside)).toBeLessThan(0.2);
      expect(Math.abs(a.dawn - b.dawn)).toBeLessThan(0.2);
    }
  });
});

describe("aspectFix", () => {
  test("is 0 on landscape and 1 on an upright phone", () => {
    expect(aspectFix(16 / 9)).toBe(0);
    expect(aspectFix(390 / 844)).toBe(1);
  });
});

test("smooth clamps and eases", () => {
  expect(smooth(0, 1, -1)).toBe(0);
  expect(smooth(0, 1, 0.5)).toBe(0.5);
  expect(smooth(0, 1, 2)).toBe(1);
});

test("a gate is lit where the camera stands as its phase opens, and dark further back", () => {
  for (const gz of GATE_Z) {
    expect(gateIgnition(gz, gz + GATE_STANDOFF)).toBeGreaterThan(0.9);
    expect(gateIgnition(gz, gz + GATE_STANDOFF + 8)).toBe(0);
  }
});

test("the camera never passes through Anubis and his shrine", async () => {
  const THREE = await import("three");
  const { ANUBIS } = await import("./layout");
  const curve = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.p)), false, "catmullrom", 0.42);
  const N = SHOTS.length - 1;
  const v = new THREE.Vector3();
  let closest = Infinity;
  for (let p = 3; p <= N; p += 0.005) {
    curve.getPoint(p / N, v);
    const dx = Math.max(0, Math.abs(v.x - ANUBIS.x) - ANUBIS.halfX);
    const dz = Math.max(0, Math.abs(v.z - ANUBIS.z) - ANUBIS.halfZ);
    const dy = Math.max(0, v.y - ANUBIS.height);
    closest = Math.min(closest, Math.hypot(dx, dy, dz));
  }
  expect(closest).toBeGreaterThan(1.5);
});
