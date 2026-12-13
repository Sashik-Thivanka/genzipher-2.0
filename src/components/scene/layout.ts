/**
 * The world's layout and the camera's shots, shared by geometry and rig.
 * Units are metres. The journey runs down -Z: desert and the avenue with its
 * two stelae → pylon → corridor of six doors → Hall of Ma'at (Anubis and the
 * two round stelae) → prize chamber → east door → dawn
 * terrace with the partners' monument, facing the pyramids.
 */

export type Vec3 = readonly [number, number, number];

export type Shot = {
  /** Camera position. */
  p: Vec3;
  /** Look-at target. */
  t: Vec3;
  /** Vertical field of view on a wide screen. */
  fov: number;
  /**
   * How far the camera steps back on tall screens (without hitting a wall).
   * Negative on reading shots: a phone needs the carving to fill its width.
   */
  back: number;
  /**
   * Look-at target on tall screens. Wide shots leave room for text beside the
   * subject; on a phone the text spans the width, so the subject is centred.
   */
  tTall?: Vec3;
  /** Camera position on tall screens, where a wide shot stands off to one side of its subject. */
  pTall?: Vec3;
  /**
   * A reading shot: the id of the carved surface it reads. Its pose is fitted to that carving for
   * each viewport (see fit.ts); `p`, `t` and `fov` above are only its wide-screen fallback.
   */
  fit?: string;
};

/** Columns down the corridor; a door stands midway between each pair. */
export const CORRIDOR_COLUMN_Z = [-46, -56.5, -67, -77.5, -88, -98.5, -108.5] as const;
/** One door per milestone. */
export const DOOR_Z = CORRIDOR_COLUMN_Z.slice(1).map((z, i) => (z + CORRIDOR_COLUMN_Z[i]) / 2);
/**
 * A door's sealed opening (inside its jambs) and the slab that seals it.
 * `standoff`: metres before the door where the camera stands to read it.
 */
export const DOOR = { halfW: 2.8, height: 9.4, slabDepth: 0.5, standoff: 6.5 } as const;
/** Height of the carved face's centre on a door slab. */
export const DOOR_FACE_Y = 4.15;

/** The camera path's shots by name; values index SHOTS. */
export const SHOT = {
  hero: 0,
  avenue: 1,
  about: 2,
  chapter: 3,
  call: 4,
  pylon: 5,
  journey: 6,
  door1: 7,
  door2: 8,
  door3: 9,
  door4: 10,
  door5: 11,
  door6: 12,
  hallEntry: 13,
  round1: 14,
  anubis: 15,
  round2: 16,
  chamber: 17,
  prizes: 18,
  pillar1: 19,
  pillar2: 20,
  pillar3: 21,
  aloft: 22,
  eastDoor: 23,
  partners: 24,
  // The monument's faces, by slot (site.partners.slots), top down: the title block, the pair, then the
  // base course left to right.
  partner0: 25,
  partner1: 26,
  partner2: 27,
  partner3: 28,
  partner4: 29,
  partner5: 30,
  partner6: 31,
  overlook: 32,
  faq: 33,
  contact: 34,
} as const;
/** The monument's reading shots, top down (the page's waypoints, see Partners.tsx). */
export const PARTNER_SHOTS = [0, 1, 2, 3, 4, 5, 6] as const;
/** Each corridor door's reading shot, in walking order. */
export const DOOR_SHOTS: readonly number[] = [SHOT.door1, SHOT.door2, SHOT.door3, SHOT.door4, SHOT.door5, SHOT.door6];

/**
 * The camera path, in page order. Chapters compose some shots
 * (CHAPTER_SHOTS); the doors, the two rounds and the pillars are waypoints
 * the page stops the camera at; the rest it passes through. Reading shots
 * (`fit`) stand square to their carving, fitted per viewport.
 */
/**
 * How far down the view the hero's logo is centred (globals.css: --hero-logo-top): lower on a
 * wide screen, a third of the way down on a portrait one. Either way the hero shot stands the
 * temple, masts and all, centred below it.
 */
export const HERO_LOGO_CENTRE = { wide: 0.38, tall: 1 / 3 } as const;
/** The logo's height over its width (the trimmed lockup's proportions, 597 / 2334, its sponsor line included). */
export const LOGO_ASPECT = 597 / 2334;

/**
 * The partners' monument on the dawn terrace: three courses of dressed blocks stepping back toward the
 * pyramids, one block per sponsor slot (site.partners.slots), under a gilded pyramidion. Tier 3, the
 * categorical partners, is the base course; tier 2 the pair above it; tier 1, the title partner, the top
 * block. Each course runs from its `front` back to the monument's `back`; each block's front carries its
 * slot's carving (logo, label, name), its face centred on the block.
 */
/** `ground`: the top of the causeway out of the east door (Temple's floors), which the monument stands on. */
export const MONUMENT = { x: 0, ground: 0.01, back: -190.6, joint: 0.05 } as const;
export type MonumentTier = { front: number; bottom: number; height: number; blockW: number; face: Record<LayoutClass, Face> };
const tierFace = (w: number, h: number, pad: number): Record<LayoutClass, Face> => ({ wide: { w, h, pad }, tall: { w, h, pad } });
/**
 * The foundation the courses stand on: a low slab `height` tall, standing `out` beyond the base course
 * at its front and sides.
 */
export const FOUNDATION = { height: 0.22, out: 0.45 } as const;
const BASE = MONUMENT.ground + FOUNDATION.height;
export const MONUMENT_TIERS: Record<1 | 2 | 3, MonumentTier> = {
  3: { front: -186, bottom: BASE, height: 1.5, blockW: 1.85, face: tierFace(1.62, 1.28, 0.1) },
  2: { front: -187, bottom: BASE + 1.5, height: 1.75, blockW: 2.6, face: tierFace(2.3, 1.48, 0.11) },
  1: { front: -188, bottom: BASE + 3.25, height: 2.1, blockW: 3.0, face: tierFace(2.68, 1.8, 0.13) },
};
/** The gilded capstone on the title block: on a stone plinth `plinth` tall, a square base `base` wide, `height` tall. */
export const PYRAMIDION = { base: 2.6, height: 2.0, plinth: 0.14 } as const;
/** The monument's slots by tier, top down, as site.partners.slots lists them: 1 + 2 + 4. */
export const PARTNER_TIERS: readonly (1 | 2 | 3)[] = [1, 2, 2, 3, 3, 3, 3];
/** Slot `i`'s block: its tier, the centre of its front on x, and its face's centre height. */
export function partnerBlock(i: number) {
  const tierOf = PARTNER_TIERS[i];
  const tier = MONUMENT_TIERS[tierOf];
  const row = PARTNER_TIERS.map((t, j) => [t, j] as const).filter(([t]) => t === tierOf).map(([, j]) => j);
  const k = row.indexOf(i);
  const span = row.length * tier.blockW + (row.length - 1) * MONUMENT.joint;
  const x = MONUMENT.x - span / 2 + tier.blockW / 2 + k * (tier.blockW + MONUMENT.joint);
  return { index: i, tier, tierOf, x, faceY: tier.bottom + tier.height / 2 };
}

export const SHOTS: readonly Shot[] = [
  // hero: looking up, the temple centred below the logo (HERO_LOGO_CENTRE); a tall screen looks up
  // less, as its wider lens takes in more sky and its logo stands higher.
  { p: [-12, 5, 112], t: [12, 85, -200], fov: 50, back: 4, tTall: [12, 30, -200] },
  { p: [0.5, 4.2, 28], t: [-6, 3.4, 4], fov: 50, back: 3 }, // avenue: down the middle of the road, between the sphinxes
  { p: [-0.35, 2.9, 8.35], t: [-6.4, 2.9, 6], fov: 50, back: -2.4, fit: "about" }, // about: square to the first stela
  { p: [0.35, 2.9, -15.65], t: [6.4, 2.9, -18], fov: 50, back: -2.4, fit: "chapter" }, // chapter: square to the second stela
  { p: [0, 4.6, -12], t: [0, 11, -40], fov: 50, back: 7 }, // call: the pylon between its colossi
  { p: [0, 4.2, -30], t: [0, 5, -60], fov: 52, back: 4 }, // pylon: through the gate
  { p: [0, 3.8, -36], t: [0, 4.6, -80], fov: 54, back: 0 }, // journey: the corridor's mouth, the first door well ahead (its heading reads over it)
  // doors 1-6: square to each slab, on the corridor's axis
  ...DOOR_Z.map((z, i): Shot => {
    const face = z + DOOR.slabDepth / 2;
    return { p: [0, DOOR_FACE_Y, face + DOOR.standoff], t: [0, DOOR_FACE_Y, face], fov: 52, back: 0, fit: `door-${i}` };
  }),
  { p: [0, 4.4, -111], t: [0, 5, -134.5], fov: 56, back: 0 }, // hall entrance, Anubis ahead under the oculus
  { p: [-3.75, 3.2, -115.18], t: [-8.2, 3.2, -119.5], fov: 50, back: -2.2, fit: "round-0" }, // round 1: square to the left stela
  { p: [0, 5.2, -117.5], t: [0, 4.6, -134.5], fov: 52, back: 2 }, // anubis: the jackal on his shrine, between the rounds
  { p: [3.75, 3.2, -115.18], t: [8.2, 3.2, -119.5], fov: 50, back: -2.2, fit: "round-1" }, // round 2: square to the right stela
  { p: [3.4, 4.6, -146], t: [0, 4, -166], fov: 54, back: 1 }, // past Anubis's right flank to the chamber door
  { p: [0, 2.9, -153.5], t: [0, 3.3, -165], fov: 52, back: 3 }, // prizes: the three pillars
  { p: [0, 3.0, -160.2], t: [0, 3.0, -165], fov: 52, back: 1, fit: "pillar-1" }, // pillar 1: square to its shaft
  { p: [-4.4, 2.45, -159.6], t: [-4.4, 2.45, -164.4], fov: 52, back: 1, fit: "pillar-2" }, // pillar 2
  { p: [4.4, 1.95, -159.6], t: [4.4, 1.95, -164.4], fov: 52, back: 1, fit: "pillar-3" }, // pillar 3
  { p: [0, 10.2, -164.5], t: [0, 6, -190], fov: 52, back: 0 }, // aloft: over the trophies
  { p: [0, 4.2, -174], t: [0, 6.5, -220], fov: 52, back: 1 }, // the east door
  // partners: the whole monument right of the copy (between its heading and text on phones)
  { p: [-3.6, 4.1, -175.6], t: [-3.6, 3.5, -188], fov: 52, back: 1, pTall: [0, 3.5, -174], tTall: [0, 3.35, -188] },
  // The monument's faces, square to each and fitted per viewport: the base course, the pair, the title.
  ...PARTNER_SHOTS.map((i): Shot => {
    const b = partnerBlock(i);
    const face = b.tier.front;
    return { p: [b.x, b.faceY, face + 4], t: [b.x, b.faceY, face], fov: 52, back: 0, fit: `partner-${i}` };
  }),
  { p: [0, 8.8, -177], t: [0, 6.2, -232], fov: 52, back: 0 }, // overlook: back and up from the base course, over the capstone to the pyramids
  { p: [0, 11, -197], t: [0, 15, -420], fov: 52, back: 2 }, // faq: on over the dunes
  { p: [0, 15, -198], t: [0, 34, -520], fov: 50, back: 2 }, // contact: sunrise over the pyramids
];

/** The shot each chapter composes, by chapter index. */
export const CHAPTER_SHOTS: readonly number[] = [
  SHOT.hero,
  SHOT.about,
  SHOT.chapter,
  SHOT.call,
  SHOT.journey,
  SHOT.anubis,
  SHOT.prizes,
  SHOT.partners,
  SHOT.faq,
  SHOT.contact,
];

/** A carved face's size in metres and its inner margin. */
export type Face = { w: number; h: number; pad: number };
export type LayoutClass = "wide" | "tall";
/** Carvings lay out for one of two screen shapes; square counts as wide. */
export const layoutClass = (aspect: number): LayoutClass => (aspect < 1 ? "tall" : "wide");

export const PYLON = { z: -40, towerW: 15, towerH: 23, depth: 7, door: 6, gateTop: 16 } as const;
export const CORRIDOR = { zStart: -43.5, zEnd: -110, halfW: 8, height: 12.4, columnX: 5 } as const;
/**
 * By camera position (used before the page reports its doors): a door's
 * torches and plate light as the camera walks through the previous doorway,
 * fully lit four metres short of the reading spot.
 */
export const gateIgnition = (gateZ: number, cameraZ: number) => smooth(gateZ + DOOR.standoff + 9, gateZ + DOOR.standoff + 4, cameraZ);
/** Of the walk from the previous door (or the corridor's mouth) to door g, the share after which g's lamps light. */
const LIGHT_AT = 0.5;
/**
 * By scroll: whether door g's lamps are lit at camera progress `target`,
 * given each door's reading progress. They light halfway along the walk to
 * it, as the previous door falls, so the visitor walks toward a lit door.
 */
export function gateLit(g: number, target: number, doorShots: readonly number[]): boolean {
  const from = g > 0 ? doorShots[g - 1] : SHOT.journey;
  return target >= from + LIGHT_AT * (doorShots[g] - from);
}
export const DOOR_FACE: Record<LayoutClass, Face> = {
  wide: { w: 5.4, h: 5.3, pad: 0.22 },
  tall: { w: 4.0, h: 5.6, pad: 0.2 },
};
export const HALL = { zStart: -110, zEnd: -152, halfW: 22, height: 17.2, oculus: 3.6 } as const;
/** The hall's oculus: an open square in the roof over the middle of the floor. */
export const OCULUS = { x: 0, z: -134.5 } as const;
/** Anubis on his shrine, under the oculus, facing the entrance. Footprint is the scaled shrine with its poles. */
export const ANUBIS = { x: OCULUS.x, z: OCULUS.z, scale: 1.5, halfX: 1.4, halfZ: 4.4, height: 6.9 } as const;
export const HALL_COLUMN_X = [-16.5, -10.5, 10.5, 16.5] as const;
export const HALL_COLUMN_Z = [-116, -123, -130, -137, -144] as const;
/** The opening in the hall's back wall into the prize chamber. */
export const HALL_DOOR = { halfW: 5.5, height: 13 } as const;
/** The prize chamber, behind the hall. A slit in its roof lights the trophies. */
export const CHAMBER = { zStart: -152, zEnd: -176, halfW: 12, height: 13 } as const;
export const EAST_DOOR = { z: CHAMBER.zEnd, halfW: 5, height: 10.5 } as const;

/** Stelae carved with the two rounds, either side of Anubis and angled to the aisle. */
export const FORMAT_STELAE: readonly { id: "round1" | "round2"; x: number; z: number; rotY: number }[] = [
  { id: "round1", x: -8.2, z: -119.5, rotY: 0.8 },
  { id: "round2", x: 8.2, z: -119.5, rotY: -0.8 },
];

/**
 * Prize pillars, rising from the chamber floor: square shafts `radius` from
 * centre to face, carved on the face toward the hall, its centre `faceY` up.
 */
export const PILLARS: readonly { place: 1 | 2 | 3; x: number; z: number; height: number; radius: number; faceY: number }[] = [
  { place: 1, x: 0, z: -165, height: 4.9, radius: 0.95, faceY: 3.0 },
  { place: 2, x: -4.4, z: -164.4, height: 4.3, radius: 0.9, faceY: 2.45 },
  { place: 3, x: 4.4, z: -164.4, height: 3.7, radius: 0.9, faceY: 1.95 },
];
/** On top of each shaft: a cap, then the trophy's plinth (see Pillars.tsx). */
export const PILLAR_TOP = { cap: 0.26, plinth: 0.12 } as const;
export const PILLAR_FACE: Record<LayoutClass, Face> = {
  wide: { w: 1.5, h: 2.6, pad: 0.1 },
  tall: { w: 1.5, h: 3.0, pad: 0.1 },
};

/** Stelae on the avenue, between sphinx pairs, turned to the road. Face normal = (sin rotY, 0, cos rotY). */
export const AVENUE_TABLETS: readonly { id: "about" | "chapter"; x: number; z: number; rotY: number }[] = [
  // In line with the sphinxes: a phone reads them from close enough that, set further back, the
  // camera would cross a sphinx's head stepping in to them and out again.
  { id: "about", x: -6.4, z: 6, rotY: 1.2 },
  { id: "chapter", x: 6.4, z: -18, rotY: -1.2 },
];
/** A stela's thickness, and the height of its carved face's centre. */
export const STELA = { depth: 0.7, faceY: 2.9 } as const;
export const STELA_FACE: Record<LayoutClass, Face> = {
  wide: { w: 2.9, h: 4.3, pad: 0.18 },
  tall: { w: 2.3, h: 4.5, pad: 0.12 },
};

/** Distant pyramids: [x, z, base radius (corner), height]. */
export const PYRAMIDS: readonly (readonly [number, number, number, number])[] = [
  [60, -480, 150, 128],
  [185, -540, 125, 108],
  [-70, -470, 62, 54],
];

/** Sphinx pairs along the avenue (z), facing the road from x = ±SPHINX_X. */
export const SPHINX_Z = [26, 14, 2, -10, -22] as const;
export const SPHINX_X = 6.5;
/** Obelisks: [x, z, height]. A pair before the pylon, a pair on the dawn terrace. */
export const OBELISKS: readonly (readonly [number, number, number])[] = [
  [-8.8, -24, 18],
  [8.8, -24, 18],
  [-8, -200, 15],
  [8, -200, 15],
];

/** Seated colossi: [x, z, scale, rotationY]. Two flank the pylon gate, two smaller sit inside the east door. */
export const COLOSSI: readonly (readonly [number, number, number, number])[] = [
  [-8.4, -33.9, 1, 0],
  [8.4, -33.9, 1, 0],
  [-8.2, -174.6, 0.55, 0],
  [8.2, -174.6, 0.55, 0],
];

/** Flag masts in the pylon's niches (x), standing just proud of the battered face. */
export const MAST_X = [-15.6, -5.2, 5.2, 15.6] as const;

/** The Nile: a channel across the desert between the dawn terrace and the pyramids. */
export const RIVER = { z: -232, halfW: 26, bed: -3.4, level: -1.5 } as const;

/** Fire bowls on stands before the pylon. One light between them washes the facade. */
export const BRAZIERS: readonly Vec3[] = [
  [-4.9, 2.75, -30.6],
  [4.9, 2.75, -30.6],
];

/** Interior torches: [x, y, z]. A small pool of point lights follows the camera to the nearest few. */
export const TORCHES: readonly Vec3[] = [
  ...DOOR_Z.flatMap((z): Vec3[] => [
    [-3.4, 6.2, z + 1.1],
    [3.4, 6.2, z + 1.1],
  ]),
  [-20.9, 7, -118],
  [20.9, 7, -118],
  [-20.9, 7, -132],
  [20.9, 7, -132],
  [-20.9, 7, -146],
  [20.9, 7, -146],
  [-11.3, 6.6, -160],
  [11.3, 6.6, -160],
  [-6.6, 6.4, -174.6],
  [6.6, 6.4, -174.6],
];

/** Moonlight through roof slits in the corridor: [x, z] where each beam leaves the ceiling. */
export const MOONBEAMS: readonly (readonly [number, number])[] = [
  [-2.4, -56.5],
  [-2.8, -67],
  [-2.2, -77.5],
  [-2.6, -88],
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Hermite smoothstep between edges a and b (a may be greater than b). */
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Lighting zones by journey progress: how far the visitor is inside the
 * temple, and how far dawn has broken. Night is what's left over.
 */
export function zones(progress: number) {
  // Inside from the pylon gate (passed after SHOT.pylon) to the east door (crossed after SHOT.eastDoor).
  const inside = smooth(SHOT.pylon + 0.3, SHOT.pylon + 0.95, progress) * (1 - smooth(SHOT.eastDoor + 0.15, SHOT.eastDoor + 0.75, progress));
  const dawn = smooth(SHOT.eastDoor - 0.2, SHOT.partners, progress);
  return { inside, dawn, night: 1 - dawn };
}

/**
 * Every shot is composed for a wide frame. On a tall one the same numbers
 * crop the subject, so the rig steps back along its view axis and widens the
 * lens. 0 on landscape screens, 1 on a phone held upright.
 */
export const aspectFix = (aspect: number) => clamp01((1.62 - aspect) / 1.05);
