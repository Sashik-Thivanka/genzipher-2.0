import * as THREE from "three";
import { site } from "@/content/site";
import { nextMilestone } from "@/lib/milestones";
import {
  AVENUE_TABLETS,
  DOOR,
  DOOR_FACE,
  DOOR_FACE_Y,
  DOOR_Z,
  type Face,
  FORMAT_STELAE,
  type LayoutClass,
  PARTNER_FACE,
  PARTNER_TABLET,
  PARTNER_TABLETS,
  PILLAR_FACE,
  PILLARS,
  SHOT,
  STELA,
  STELA_FACE,
  type Vec3,
} from "../layout";
import { DOOR_PROGRESS } from "../path";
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
  blocks: () => CarveBlock[];
  opts?: CarveOptions;
};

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
    read: () => SHOT[t.id],
    blocks: t.id === "about" ? aboutBlocks : chapterBlocks,
  })),
  ...DOOR_Z.map((z, i) => ({
    id: `door-${i}`,
    ...standing(0, DOOR_FACE_Y, z, 0, DOOR.slabDepth),
    faces: DOOR_FACE,
    read: () => DOOR_PROGRESS[i],
    blocks: () => milestoneBlocks(i, nextIndex() === i),
    opts: { maxBody: 0.3, headingScale: 1.5 },
  })),
  ...FORMAT_STELAE.map((t, i) => ({
    id: `round-${i}`,
    ...standing(t.x, STELA.faceY, t.z, t.rotY, STELA.depth),
    faces: STELA_FACE,
    read: () => SHOT[t.id],
    blocks: () => roundBlocks(i as 0 | 1),
    opts: { headingScale: 1.45 },
  })),
  ...PILLARS.map((p) => ({
    id: `pillar-${p.place}`,
    ...standing(p.x, p.faceY, p.z, 0, p.radius * 2),
    faces: PILLAR_FACE,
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
      opts: { minBody: 0.12, maxBody: 0.45, headingScale: 1.45 },
    };
  }),
];
