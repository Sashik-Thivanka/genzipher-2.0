import { describe, expect, test } from "bun:test";
import { chapters, site } from "@/content/site";
import {
  ANUBIS,
  aspectFix,
  AVENUE_TABLETS,
  CHAMBER,
  CHAPTER_SHOTS,
  DOOR,
  DOOR_SHOTS,
  DOOR_Z,
  EAST_DOOR,
  FORMAT_STELAE,
  gateIgnition,
  gateLit,
  HALL,
  layoutClass,
  OBELISKS,
  FOUNDATION,
  MONUMENT,
  MONUMENT_TIERS,
  PARTNER_SHOTS,
  PARTNER_TIERS,
  partnerBlock,
  PYRAMIDION,
  PILLARS,
  RIVER,
  SHOT,
  SHOTS,
  smooth,
  SPHINX_X,
  SPHINX_Z,
  STELA,
  STELA_FACE,
  TORCHES,
  zones,
} from "./layout";
import { pathPose } from "./path";
import { STELA_RIM } from "./stela";

test("chapters land on named shots, strictly increasing, ending on the last", () => {
  expect(CHAPTER_SHOTS).toHaveLength(chapters.length);
  expect(CHAPTER_SHOTS[0]).toBe(SHOT.hero);
  expect(CHAPTER_SHOTS[CHAPTER_SHOTS.length - 1]).toBe(SHOTS.length - 1);
  for (let i = 1; i < CHAPTER_SHOTS.length; i++) expect(CHAPTER_SHOTS[i]).toBeGreaterThan(CHAPTER_SHOTS[i - 1]);
  expect(Object.keys(SHOT)).toHaveLength(SHOTS.length);
});

test("one door per milestone, two torches each", () => {
  expect(DOOR_Z).toHaveLength(site.journey.milestones.length);
  // Torches are indexed by door in Torches.tsx: door g owns torches 2g and 2g + 1.
  DOOR_Z.forEach((z, g) => {
    expect(TORCHES[2 * g][2]).toBe(z + 1.1);
    expect(TORCHES[2 * g + 1][2]).toBe(z + 1.1);
  });
});

test("the camera reads a door before passing the previous one's ruins", () => {
  for (let i = 1; i < DOOR_Z.length; i++) expect(DOOR_Z[i] + DOOR.standoff).toBeLessThan(DOOR_Z[i - 1] - 1.5);
});

test("a door's lamps are lit while the camera is still walking toward it, and dark further back", () => {
  for (let i = 0; i < DOOR_Z.length; i++) {
    const gz = DOOR_Z[i];
    // Fully lit with metres to go, not only at the reading spot.
    expect(gateIgnition(gz, gz + DOOR.standoff + 4)).toBeGreaterThan(0.99);
    // Dark from the previous door's reading spot (or the corridor's mouth).
    expect(gateIgnition(gz, (i ? DOOR_Z[i - 1] : gz + 15.5) + DOOR.standoff)).toBe(0);
  }
});

test("on the scroll, a door's lamps light about halfway along the walk from the previous door", () => {
  const shots = DOOR_SHOTS;
  expect(shots).toEqual([SHOT.door1, SHOT.door2, SHOT.door3, SHOT.door4, SHOT.door5, SHOT.door6]);
  // Dark at the previous door; lit well before the camera arrives.
  expect(gateLit(1, SHOT.door1, shots)).toBe(false);
  expect(gateLit(1, SHOT.door1 + 0.4, shots)).toBe(false);
  expect(gateLit(1, SHOT.door1 + 0.5, shots)).toBe(true);
  expect(gateLit(1, SHOT.door2, shots)).toBe(true);
  // The first door counts its walk from the corridor's mouth (the journey shot).
  const first = SHOT.journey + 0.5 * (shots[0] - SHOT.journey);
  expect(gateLit(0, first - 0.01, shots)).toBe(false);
  expect(gateLit(0, first + 0.01, shots)).toBe(true);
});

/** A solid the camera must keep clear of: an XZ box from the ground to `height`. */
/** `rotY`: the footprint turns with the solid (an axis-aligned box otherwise). */
type Solid = { name: string; x: number; z: number; halfX: number; halfZ: number; height: number; rotY?: number };

const solids: Solid[] = [
  { name: "Anubis", x: ANUBIS.x, z: ANUBIS.z, halfX: ANUBIS.halfX, halfZ: ANUBIS.halfZ, height: ANUBIS.height },
  // A stela: its slab (the wider face and its rim, by its depth), turned toward the road or the hall's axis.
  ...[...AVENUE_TABLETS, ...FORMAT_STELAE].map((t) => ({ name: `stela ${t.id}`, x: t.x, z: t.z, halfX: STELA_FACE.wide.w / 2 + STELA_RIM, halfZ: STELA.depth / 2, height: 6, rotY: t.rotY })),
  // A pillar, its artifact included.
  ...PILLARS.map((p) => ({ name: `pillar ${p.place}`, x: p.x, z: p.z, halfX: p.radius, halfZ: p.radius, height: p.height + 1.4 })),
  // The monument: each course from its front to the back, up to its top; the capstone above the title block.
  ...([3, 2, 1] as const).map((t) => {
    const c = MONUMENT_TIERS[t];
    const n = PARTNER_TIERS.filter((x) => x === t).length;
    return {
      name: `monument tier ${t}`,
      x: MONUMENT.x,
      z: (c.front + MONUMENT.back) / 2,
      halfX: (n * c.blockW + (n - 1) * MONUMENT.joint) / 2,
      halfZ: (c.front - MONUMENT.back) / 2,
      height: c.bottom + c.height,
    };
  }),
  {
    name: "foundation",
    x: MONUMENT.x,
    z: (MONUMENT_TIERS[3].front + FOUNDATION.out + MONUMENT.back - FOUNDATION.out) / 2,
    halfX: (4 * MONUMENT_TIERS[3].blockW + 3 * MONUMENT.joint) / 2 + FOUNDATION.out,
    halfZ: (MONUMENT_TIERS[3].front - MONUMENT.back) / 2 + FOUNDATION.out,
    height: MONUMENT.ground + FOUNDATION.height,
  },
  {
    name: "capstone",
    x: MONUMENT.x,
    z: (MONUMENT_TIERS[1].front + MONUMENT.back) / 2,
    halfX: PYRAMIDION.base / 2,
    halfZ: PYRAMIDION.base / 2,
    height: MONUMENT_TIERS[1].bottom + MONUMENT_TIERS[1].height + PYRAMIDION.plinth + PYRAMIDION.height,
  },
  // A sphinx runs 2.6 m behind its mark to 2.9 m in front of it (its head toward the road), 0.7 m either side.
  ...SPHINX_Z.flatMap((z) => [-1, 1].map((s) => ({ name: `sphinx ${z}`, x: s * (SPHINX_X - 0.15), z, halfX: 2.8, halfZ: 0.8, height: 3 }))),
];

test("the camera path clears every solid, on every screen", () => {
  const N = SHOTS.length - 1;
  for (const vp of [
    { w: 360, h: 740 },
    { w: 390, h: 844 },
    { w: 844, h: 390 },
    { w: 1024, h: 768 },
    { w: 1440, h: 900 },
    { w: 2560, h: 1440 },
  ]) {
    for (const s of solids) {
      let closest = Infinity;
      for (let p = 0; p <= N; p += 0.005) {
        const [x, y, z] = pathPose(p, vp).p;
        // Into the solid's own frame (its x along its width, z along its depth).
        const r = s.rotY ?? 0;
        const lx = (x - s.x) * Math.cos(r) - (z - s.z) * Math.sin(r);
        const lz = (x - s.x) * Math.sin(r) + (z - s.z) * Math.cos(r);
        const dx = Math.max(0, Math.abs(lx) - s.halfX);
        const dz = Math.max(0, Math.abs(lz) - s.halfZ);
        const dy = Math.max(0, y - s.height);
        closest = Math.min(closest, Math.hypot(dx, dy, dz));
      }
      expect({ name: `${s.name} @${vp.w}x${vp.h}`, ok: closest >= 1.2 }).toEqual({ name: `${s.name} @${vp.w}x${vp.h}`, ok: true });
    }
  }
});

test("the east door, terrace and obelisks sit past the chamber", () => {
  expect(CHAMBER.zStart).toBeLessThanOrEqual(HALL.zEnd);
  expect(EAST_DOOR.z).toBe(CHAMBER.zEnd);
  for (const [, z] of OBELISKS.slice(2)) expect(z).toBeLessThan(EAST_DOOR.z);
  expect(RIVER.z + RIVER.halfW).toBeLessThan(EAST_DOOR.z - 20);
  expect(MONUMENT_TIERS[3].front).toBeLessThan(EAST_DOOR.z - 8);
  expect(MONUMENT.back).toBeGreaterThan(OBELISKS[2][1]);
});

test("the monument steps back and up: one title block over two over four, each course narrower than the one below", () => {
  expect(PARTNER_TIERS.filter((t) => t === 1)).toHaveLength(1);
  expect(PARTNER_TIERS.filter((t) => t === 2)).toHaveLength(2);
  expect(PARTNER_TIERS.filter((t) => t === 3)).toHaveLength(4);
  const span = (tier: 1 | 2 | 3) => {
    const xs = PARTNER_TIERS.map((_, i) => partnerBlock(i)).filter((b) => b.tierOf === tier);
    return Math.max(...xs.map((b) => b.x + b.tier.blockW / 2)) - Math.min(...xs.map((b) => b.x - b.tier.blockW / 2));
  };
  expect(span(3)).toBeGreaterThan(span(2));
  expect(span(2)).toBeGreaterThan(span(1));
  expect(span(1)).toBeGreaterThanOrEqual(PYRAMIDION.base);
  for (const [lower, upper] of [
    [3, 2],
    [2, 1],
  ] as const) {
    // Each course sits on the one below and is set back from its front.
    expect(MONUMENT_TIERS[upper].bottom).toBeCloseTo(MONUMENT_TIERS[lower].bottom + MONUMENT_TIERS[lower].height, 9);
    expect(MONUMENT_TIERS[upper].front).toBeLessThan(MONUMENT_TIERS[lower].front);
  }
  // Every face fits its block, and the reading stops go top down: the title, the pair, the base course.
  for (const t of [1, 2, 3] as const) {
    expect(MONUMENT_TIERS[t].face.wide.w).toBeLessThan(MONUMENT_TIERS[t].blockW);
    expect(MONUMENT_TIERS[t].face.wide.h).toBeLessThan(MONUMENT_TIERS[t].height);
  }
  expect(PARTNER_SHOTS.map((i) => PARTNER_TIERS[i])).toEqual([1, 2, 2, 3, 3, 3, 3]);
  // In page order the stops follow one another down the monument.
  const ys = PARTNER_SHOTS.map((i) => partnerBlock(i).faceY);
  for (let k = 1; k < ys.length; k++) expect(ys[k]).toBeLessThanOrEqual(ys[k - 1]);
  // The base course stands on its foundation, the foundation on the causeway.
  expect(MONUMENT_TIERS[3].bottom).toBeCloseTo(MONUMENT.ground + FOUNDATION.height, 9);
});

test("the prize pillars stand in the chamber, first place centred and tallest", () => {
  const first = PILLARS.find((p) => p.place === 1)!;
  expect(first.x).toBe(0);
  for (const p of PILLARS) {
    expect(p.height).toBeLessThanOrEqual(first.height);
    expect(p.z).toBeLessThan(CHAMBER.zStart);
    expect(p.z).toBeGreaterThan(CHAMBER.zEnd);
  }
});

describe("zones", () => {
  test("night on the avenue, inside from pylon to east door, dawn from partners on", () => {
    for (const s of [SHOT.hero, SHOT.about, SHOT.chapter, SHOT.call]) expect(zones(s)).toEqual({ inside: 0, dawn: 0, night: 1 });
    for (const s of [SHOT.journey, SHOT.round1, SHOT.anubis, SHOT.round2, SHOT.prizes]) expect(zones(s).inside).toBe(1);
    for (const s of [SHOT.partners, SHOT.faq, SHOT.contact]) {
      expect(zones(s).inside).toBe(0);
      expect(zones(s).dawn).toBe(1);
    }
  });

  test("changes smoothly", () => {
    for (let p = 0; p < SHOTS.length - 1; p += 0.05) {
      const a = zones(p);
      const b = zones(p + 0.05);
      expect(Math.abs(a.inside - b.inside)).toBeLessThan(0.2);
      expect(Math.abs(a.dawn - b.dawn)).toBeLessThan(0.2);
    }
  });
});

test("layoutClass splits at square", () => {
  expect(layoutClass(1.6)).toBe("wide");
  expect(layoutClass(0.46)).toBe("tall");
  expect(layoutClass(1)).toBe("wide");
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
