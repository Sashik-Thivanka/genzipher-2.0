import * as THREE from "three";
import { site } from "@/content/site";
import { nextMilestone } from "@/lib/milestones";
import {
  AVENUE_TABLETS,
  DOOR,
  DOOR_FACE,
  DOOR_FACE_Y,
  DOOR_SHOTS,
  DOOR_Z,
  type Face,
  FORMAT_STELAE,
  type LayoutClass,
  PARTNER_FACE,
  PARTNER_TABLET,
  PARTNER_TABLETS,
  PILLAR_FACE,
  PILLAR_TOP,
  PILLARS,
  SHOT,
  STELA,
  STELA_FACE,
  type Vec3,
} from "../layout";
import { STELA_RIM } from "../stela";
import { TROPHY_HEIGHT } from "../trophy";
import { aboutBlocks, chapterBlocks, milestoneBlocks, partnerBlocks, pillarBlocks, roundBlocks } from "./blocks";
import type { CarveBlock, CarveOptions } from "./layout";

/**
 * Every carved face in the world: where it is, which way it faces, its size
 * per layout class, the copy carved on it, and where along the camera path it
 * is read. `id` matches its DOM copy's `data-carved`. Geometry components
 * place their stone from these, so the carving and the legibility test agree.
 */
export type CarvedSurface = {
  id: string;
  /** World position of the face's centre, on its surface. */
  center: Vec3;
  /** Outward unit normal of the face. */
  normal: Vec3;
  /** Euler rotation ("YXZ") turning a face that looks down +Z into place. */
  rotation: Vec3;
  faces: Record<LayoutClass, Face>;
  /** Camera progress at which the face is read. */
  read: () => number;
  /**
   * The stone a reading shot keeps in frame where it can, in face metres: its size, and its centre's
   * height above the face's centre. `whole`: it must always be in frame (a pillar's trophy).
   * Absent where the shot is composed by hand (the partner tablets).
   */
  frame?: Record<LayoutClass, StoneFrame>;
  blocks: () => CarveBlock[];
  opts?: CarveOptions;
};

/** `nearest`: the closest the camera may stand to the face, in metres. */
export type StoneFrame = { w: number; h: number; cy: number; whole?: boolean; nearest?: number };

/** A stela's outline: the panel, its rim and the arch over it (see stela.ts). */
const stelaFrame = (f: Face): StoneFrame => {
  const half = f.w / 2 + STELA_RIM;
  const top = f.h / 2 + STELA_RIM + half * 0.36;
  const bottom = -(f.h / 2 + STELA_RIM);
  return { w: 2 * half, h: top - bottom, cy: (top + bottom) / 2 };
};
/**
 * A door: the carved face and a margin of slab. It starts to crumble as the camera steps within its
 * standoff (see crumbleAt), so it is read from no nearer than that.
 */
const doorFrame = (f: Face): StoneFrame => ({ w: f.w + 0.4, h: f.h + 0.4, cy: 0, nearest: DOOR.standoff });
/** A pillar: its face up to the top of its trophy, which must stay in frame. */
const pillarFrame = (p: (typeof PILLARS)[number], f: Face): StoneFrame => {
  const top = p.height - p.faceY + PILLAR_TOP.cap + PILLAR_TOP.plinth + TROPHY_HEIGHT;
  const bottom = -f.h / 2;
  return { w: Math.max(f.w, 2 * p.radius), h: top - bottom, cy: (top + bottom) / 2, whole: true };
};
const perClass = (make: (f: Face) => StoneFrame, faces: Record<LayoutClass, Face>) => ({ wide: make(faces.wide), tall: make(faces.tall) });

const normalOf = (rot: Vec3): Vec3 => {
  const v = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(rot[0], rot[1], rot[2], "YXZ"));
  return [v.x, v.y, v.z];
};

/** A face of `depth`-thick stone standing at (x, z), its centre at y, turned by rotY. */
const standing = (x: number, y: number, z: number, rotY: number, depth: number) => {
  const rotation: Vec3 = [0, rotY, 0];
  const n = normalOf(rotation);
  return { center: [x + n[0] * (depth / 2), y, z + n[2] * (depth / 2)] as Vec3, normal: n, rotation };
};

const nextIndex = () => nextMilestone(site.journey.milestones.map((m) => m.at), Date.now());

export const SURFACES: readonly CarvedSurface[] = [
  ...AVENUE_TABLETS.map((t) => ({
    id: t.id,
    ...standing(t.x, STELA.faceY, t.z, t.rotY, STELA.depth),
    faces: STELA_FACE,
    frame: perClass(stelaFrame, STELA_FACE),
    read: () => SHOT[t.id],
    blocks: t.id === "about" ? aboutBlocks : chapterBlocks,
  })),
  ...DOOR_Z.map((z, i) => ({
    id: `door-${i}`,
    ...standing(0, DOOR_FACE_Y, z, 0, DOOR.slabDepth),
    faces: DOOR_FACE,
    frame: perClass(doorFrame, DOOR_FACE),
    read: () => DOOR_SHOTS[i],
    blocks: () => milestoneBlocks(i, nextIndex() === i),
    opts: { maxBody: 0.3, headingScale: 1.5 },
  })),
  ...FORMAT_STELAE.map((t, i) => ({
    id: `round-${i}`,
    ...standing(t.x, STELA.faceY, t.z, t.rotY, STELA.depth),
    faces: STELA_FACE,
    frame: perClass(stelaFrame, STELA_FACE),
    read: () => SHOT[t.id],
    blocks: () => roundBlocks(i as 0 | 1),
    // The densest faces: set a little tighter so a phone reads their body at 7 px.
    opts: { headingScale: 1.45, lineHeight: 1.35 },
  })),
  ...PILLARS.map((p) => ({
    id: `pillar-${p.place}`,
    ...standing(p.x, p.faceY, p.z, 0, p.radius * 2),
    faces: PILLAR_FACE,
    frame: perClass((f) => pillarFrame(p, f), PILLAR_FACE),
    read: () => SHOT[`pillar${p.place}`],
    blocks: () => pillarBlocks(p.place),
  })),
  ...PARTNER_TABLETS.map((t) => {
    const normal = normalOf(t.rot);
    const d = PARTNER_TABLET.depth / 2;
    return {
      id: `partner-${t.index}`,
      center: [t.x + normal[0] * d, t.y + normal[1] * d, t.z + normal[2] * d] as Vec3,
      normal,
      rotation: t.rot,
      faces: PARTNER_FACE,
      read: () => SHOT.partners,
      blocks: () => partnerBlocks(t.index),
      opts: { minBody: 0.12, maxBody: 0.45, headingScale: 1.15 },
    };
  }),
];
