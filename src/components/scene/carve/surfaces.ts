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
  MONUMENT_TIERS,
  PARTNER_TIERS,
  partnerBlock,
  PILLAR_FACE,
  PILLAR_TOP,
  PILLARS,
  SHOT,
  STELA,
  STELA_FACE,
  type Vec3,
} from "../layout";
import { STELA_RIM } from "../stela";
import { ARTIFACT_HEIGHT } from "../artifacts";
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
   * height above the face's centre. `whole`: it must always be in frame (a pillar's artifact).
   * Absent where the shot is composed by hand (the partner tablets).
   */
  frame?: Record<LayoutClass, StoneFrame>;
  blocks: () => CarveBlock[];
  opts?: CarveOptions;
  /** A logo set above the copy (opts.logo keeps its room): an image URL, gilded or carved like the letters. */
  logo?: { src: string; gold: boolean };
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
 * A door: the carved face and a margin of slab. It starts to sink as the camera steps within its
 * standoff (see openAt), so it is read from no nearer than that.
 */
const doorFrame = (f: Face): StoneFrame => ({ w: f.w + 0.4, h: f.h + 0.4, cy: 0, nearest: DOOR.standoff });
/** A pillar: its face up to the top of its artifact, which must stay in frame. */
const pillarFrame = (p: (typeof PILLARS)[number], f: Face): StoneFrame => {
  const top = p.height - p.faceY + PILLAR_TOP.cap + PILLAR_TOP.plinth + ARTIFACT_HEIGHT;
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
  ...PARTNER_TIERS.map((_, i) => {
    const b = partnerBlock(i);
    const slot = site.partners.slots[i];
    return {
      id: `partner-${i}`,
      center: [b.x, b.faceY, b.tier.front] as Vec3,
      normal: [0, 0, 1] as Vec3,
      rotation: [0, 0, 0] as Vec3,
      faces: b.tier.face,
      // The block's front with a margin of the stones round it: the reading shot keeps it all in frame, so
      // the camera reads the face from where the monument still shows, never pressed against the stone.
      frame: perClass(() => ({ w: b.tier.blockW + 1.4, h: b.tier.height + 1.1, cy: 0 }), b.tier.face),
      read: () => SHOT[`partner${i}` as `partner${0 | 1 | 2 | 3 | 4 | 5 | 6}`],
      blocks: () => partnerBlocks(i),
      // The logo takes the upper part of the face; the title partner's is the largest share of the largest stone.
      opts: { minBody: 0.05, maxBody: 0.16, headingScale: slot.tier === 1 ? 1.9 : 1.6, logo: slot.tier === 3 ? 0.46 : 0.5 },
      // The title partner's and the pair's logos are gilded; the base course's are carved like the letters.
      logo: { src: slot.sponsor?.logo ?? site.partners.placeholderLogo, gold: slot.tier < 3 },
    };
  }),
];
/** The monument's tiers, for code that reads them through the surfaces. */
export const PARTNER_TIER_FACES = MONUMENT_TIERS;
