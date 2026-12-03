/**
 * The world's layout and the camera's shots, shared by geometry and rig.
 * Units are metres. The journey runs down -Z: desert and the avenue with its
 * two stelae → pylon → corridor of six doors → Hall of Ma'at (Anubis, the
 * balance and the two round stelae) → prize chamber → east door → dawn
 * terrace with the broken partner tablets, facing the pyramids.
 */

export type Vec3 = readonly [number, number, number];

export type Shot = {
  /** Camera position. */
  p: Vec3;
  /** Look-at target. */
  t: Vec3;
  /** Vertical field of view on a wide screen. */
  fov: number;
  /** How far the camera may step back on tall screens without hitting a wall. */
  back: number;
  /**
   * Look-at target on tall screens. Wide shots leave room for text beside the
   * subject; on a phone the text spans the width, so the subject is centred.
   */
  tTall?: Vec3;
};

/** The camera path's shots by name; values index SHOTS. */
export const SHOT = {
  hero: 0,
  avenue: 1,
  about: 2,
  chapter: 3,
  call: 4,
  pylon: 5,
  journey: 6,
  hallEntry: 7,
  round1: 8,
  anubis: 9,
  round2: 10,
  chamber: 11,
  prizes: 12,
  aloft: 13,
  eastDoor: 14,
  partners: 15,
  faq: 16,
  contact: 17,
} as const;

/**
 * The camera path, in page order. Chapters compose some shots
 * (CHAPTER_SHOTS); the doors and the two rounds are waypoints the page
 * stops the camera at; the rest it passes through. Reading shots stand
 * square to their carving.
 */
export const SHOTS: readonly Shot[] = [
  // hero: temple and pyramids right of the title; on phones, tilted down so they sit above it.
  { p: [-12, 5, 112], t: [-78, 15, -200], fov: 50, back: 4, tTall: [10, -52, -200] },
  { p: [0.5, 4.2, 28], t: [-6, 3.4, 4], fov: 50, back: 3 }, // avenue: down the middle of the road, between the sphinxes
  { p: [-2.55, 2.9, 8.35], t: [-8.6, 2.9, 6], fov: 50, back: 1.5 }, // about: square to the first stela
  { p: [2.55, 2.9, -15.65], t: [8.6, 2.9, -18], fov: 50, back: 1.5 }, // chapter: square to the second stela
  { p: [0, 4.6, -12], t: [0, 11, -40], fov: 50, back: 7 }, // call: the pylon between its colossi
  { p: [0, 4.2, -30], t: [0, 5, -60], fov: 52, back: 4 }, // pylon: through the gate
  { p: [0, 3.8, -44], t: [0, 4.6, -80], fov: 54, back: 2 }, // journey: the corridor's mouth, the first door ahead
  { p: [0, 4.4, -111], t: [0, 5, -134.5], fov: 56, back: 2 }, // hall entrance, Anubis ahead under the oculus
  { p: [-4.6, 3.2, -116], t: [-8.2, 3.2, -119.5], fov: 50, back: 1.5 }, // round 1: square to the left stela
  { p: [0, 5.2, -117.5], t: [0, 4.6, -134.5], fov: 52, back: 2 }, // anubis: the balance before him
  { p: [4.6, 3.2, -116], t: [8.2, 3.2, -119.5], fov: 50, back: 1.5 }, // round 2: square to the right stela
  { p: [3.4, 4.6, -146], t: [0, 4, -166], fov: 54, back: 1 }, // past Anubis's right flank to the chamber door
  { p: [0, 3.6, -153.5], t: [0, 4.4, -165], fov: 52, back: 3 }, // prizes: the three pillars
  { p: [0, 10.2, -164.5], t: [0, 6, -190], fov: 52, back: 0 }, // aloft: over the trophies
  { p: [0, 4.2, -174], t: [0, 6.5, -220], fov: 52, back: 1 }, // the east door
  { p: [0, 3.8, -180.5], t: [0, 0.4, -190], fov: 52, back: 3 }, // partners: the broken tablets in the sand
  { p: [0, 6, -192], t: [0, 15, -420], fov: 52, back: 2 }, // faq: on over the dunes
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
/** Columns down the corridor; a door stands midway between each pair. */
export const CORRIDOR_COLUMN_Z = [-46, -56.5, -67, -77.5, -88, -98.5, -108.5] as const;
/** One door per milestone. */
export const DOOR_Z = CORRIDOR_COLUMN_Z.slice(1).map((z, i) => (z + CORRIDOR_COLUMN_Z[i]) / 2);
/**
 * A door's sealed opening (inside its jambs) and the slab that seals it.
 * `standoff`: metres before the door where the camera stands to read it.
 */
export const DOOR = { halfW: 2.8, height: 9.4, slabDepth: 0.5, standoff: 6.5 } as const;
/** The door's torches and plate light over the last few metres of the approach. */
export const gateIgnition = (gateZ: number, cameraZ: number) => smooth(gateZ + DOOR.standoff + 6, gateZ + DOOR.standoff - 1, cameraZ);
export const DOOR_FACE: Record<LayoutClass, Face> = {
  wide: { w: 4.6, h: 5.8, pad: 0.25 },
  tall: { w: 4.2, h: 6.4, pad: 0.2 },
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
/** The balance before Anubis's shrine: the heart against the feather. */
export const BALANCE = { x: 0, z: -127.4, height: 3.2, armHalf: 1.6 } as const;

/** Prize pillars, rising from the chamber floor. */
export const PILLARS: readonly { place: 1 | 2 | 3; x: number; z: number; height: number; radius: number }[] = [
  { place: 1, x: 0, z: -165, height: 6.4, radius: 0.95 },
  { place: 2, x: -4.4, z: -164.4, height: 5.4, radius: 0.9 },
  { place: 3, x: 4.4, z: -164.4, height: 4.6, radius: 0.9 },
];
export const PILLAR_FACE: Record<LayoutClass, Face> = {
  wide: { w: 1.5, h: 2.6, pad: 0.1 },
  tall: { w: 1.5, h: 3.0, pad: 0.1 },
};

/** Stelae on the avenue, between sphinx pairs, turned to the road. Face normal = (sin rotY, 0, cos rotY). */
export const AVENUE_TABLETS: readonly { id: "about" | "chapter"; x: number; z: number; rotY: number }[] = [
  { id: "about", x: -8.6, z: 6, rotY: 1.2 },
  { id: "chapter", x: 8.6, z: -18, rotY: -1.2 },
];
export const STELA_FACE: Record<LayoutClass, Face> = {
  wide: { w: 2.6, h: 3.9, pad: 0.18 },
  tall: { w: 2.3, h: 4.4, pad: 0.15 },
};

/** Broken partner tablets lying in the sand beyond the east door: rotation (x tips it back), sunk into the sand by `sink`. */
export const PARTNER_TABLETS: readonly { index: 0 | 1 | 2 | 3; x: number; z: number; rot: Vec3; sink: number }[] = [
  { index: 0, x: -3.3, z: -186, rot: [-1.1, 0.18, 0.06], sink: 0.3 },
  { index: 1, x: 3.3, z: -186, rot: [-1.15, -0.14, -0.05], sink: 0.35 },
  { index: 2, x: -3.3, z: -192, rot: [-1.05, 0.1, -0.04], sink: 0.3 },
  { index: 3, x: 3.3, z: -192, rot: [-1.12, -0.2, 0.07], sink: 0.4 },
];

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
