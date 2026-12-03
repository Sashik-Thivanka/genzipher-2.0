/**
 * The world's layout and the camera's nine shots, shared by geometry and rig.
 * Units are metres. The journey runs down -Z: desert and avenue → pylon →
 * corridor of gates → Hall of Ma'at → east door → dawn terrace facing the
 * pyramids.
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

/**
 * The camera path, in page order. Most shots are a chapter's composed view
 * (see CHAPTER_SHOTS); the rest are waypoints the camera passes: the pylon (2),
 * the hall entrance (4) and the line-up on the east door (7). In the hall the
 * path swings wide of Anubis's right flank (a test keeps it clear).
 */
export const SHOTS: readonly Shot[] = [
  // 0 hero: temple and pyramids right of the title; on phones, tilted down so they sit above it.
  { p: [-12, 5, 112], t: [-78, 15, -200], fov: 50, back: 4, tTall: [10, -52, -200] },
  { p: [1.5, 4.6, 30], t: [-5, 8, -40], fov: 50, back: 8, tTall: [0.5, 9, -40] }, // 1 down the avenue of sphinxes
  { p: [-3, 4.6, -10], t: [5.5, 12.5, -40], fov: 50, back: 7, tTall: [0, 11.5, -40] }, // 2 before the pylon and its colossi
  { p: [0, 3.8, -74], t: [0, 4.6, -112], fov: 54, back: 6 }, // 3 inside the corridor of gates
  { p: [-3, 5.6, -112], t: [-1, 5.4, -134.5], fov: 56, back: 3 }, // 4 entering the Hall of Ma'at, Anubis ahead under the oculus
  { p: [-8.5, 5.2, -121], t: [-4, 5.2, -137], fov: 52, back: 5, tTall: [0, 5.6, -134.5] }, // 5 in the hall, Anubis right of the cards
  { p: [7.2, 7.2, -124.5], t: [-3, 5.4, -147], fov: 52, back: 4 }, // 6 past Anubis's right flank toward the east door, the statue left of the text
  { p: [0.4, 3.9, -148.5], t: [0, 7.5, -200], fov: 52, back: 1 }, // 7 lined up on the east door
  { p: [0, 3.4, -161], t: [0, 15, -420], fov: 52, back: 2 }, // 8 through the door at first light
  { p: [0, 15, -174], t: [0, 34, -520], fov: 50, back: 2 }, // 9 sunrise over the pyramids
];

/** The shot each chapter composes, by chapter index. Shots 4, 7 and 8 are passed through. */
// Temporary until the world gains a shot per chapter (plan Task 3).
export const CHAPTER_SHOTS: readonly number[] = [0, 1, 1, 2, 3, 5, 5, 6, 8, 9];

export const PYLON = { z: -40, towerW: 15, towerH: 23, depth: 7, door: 6, gateTop: 16 } as const;
export const CORRIDOR = { zStart: -43.5, zEnd: -110, halfW: 8, height: 12.4, columnX: 5 } as const;
/** One gate per timeline phase. */
export const GATE_Z = [-52, -64, -76, -88, -100] as const;
/**
 * Metres before a gate where the camera stands when its timeline phase opens
 * on the page; the gate's torches finish igniting there.
 */
export const GATE_STANDOFF = 11;
/** The gate's torches and plate light over the last few metres of the approach. */
export const gateIgnition = (gateZ: number, cameraZ: number) => smooth(gateZ + GATE_STANDOFF + 6, gateZ + GATE_STANDOFF - 1, cameraZ);
export const CORRIDOR_COLUMN_Z = [-46, -58, -70, -82, -94, -106] as const;
export const HALL = { zStart: -110, zEnd: -152, halfW: 22, height: 17.2, oculus: 3.6 } as const;
/** The hall's oculus: an open square in the roof over the middle of the floor. */
export const OCULUS = { x: 0, z: -134.5 } as const;
/** Anubis on his shrine, under the oculus, facing the entrance. Footprint is the scaled shrine with its poles. */
export const ANUBIS = { x: OCULUS.x, z: OCULUS.z, scale: 1.5, halfX: 1.4, halfZ: 4.4, height: 6.9 } as const;
export const HALL_COLUMN_X = [-16.5, -10.5, 10.5, 16.5] as const;
export const HALL_COLUMN_Z = [-116, -123, -130, -137, -144] as const;
export const EAST_DOOR = { z: -152, halfW: 5.5, height: 13 } as const;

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
  [-8, -164, 15],
  [8, -164, 15],
];

/** Seated colossi: [x, z, scale, rotationY]. Two flank the pylon gate, two smaller sit inside the east door. */
export const COLOSSI: readonly (readonly [number, number, number, number])[] = [
  [-8.4, -33.9, 1, 0],
  [8.4, -33.9, 1, 0],
  [-8.6, -150.6, 0.55, 0],
  [8.6, -150.6, 0.55, 0],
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
  ...GATE_Z.flatMap((z): Vec3[] => [
    [-3.4, 6.2, z + 1.1],
    [3.4, 6.2, z + 1.1],
  ]),
  [-20.9, 7, -118],
  [20.9, 7, -118],
  [-20.9, 7, -132],
  [20.9, 7, -132],
  [-20.9, 7, -146],
  [20.9, 7, -146],
  [-7.1, 6.4, -150.6],
  [7.1, 6.4, -150.6],
];

/** Moonlight through roof slits in the corridor: [x, z] where each beam leaves the ceiling. */
export const MOONBEAMS: readonly (readonly [number, number])[] = [
  [-2.4, -57],
  [-2.8, -69],
  [-2.2, -81],
  [-2.6, -93],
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
  // Inside from the pylon to the east door (crossed between shots 8 and 9).
  const inside = smooth(2.25, 2.95, progress) * (1 - smooth(7.05, 7.75, progress));
  const dawn = smooth(6.8, 8.4, progress);
  return { inside, dawn, night: 1 - dawn };
}

/**
 * Every shot is composed for a wide frame. On a tall one the same numbers
 * crop the subject, so the rig steps back along its view axis and widens the
 * lens. 0 on landscape screens, 1 on a phone held upright.
 */
export const aspectFix = (aspect: number) => clamp01((1.62 - aspect) / 1.05);
