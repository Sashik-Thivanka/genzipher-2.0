import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DOOR, DOOR_FACE_Y, type Face } from "./layout";

/**
 * A sealed door that sinks into the floor. Everything is a pure function of
 * the visitor's scroll through the door's stop (and, as a backstop, of how
 * near the camera is), so scrolling back raises the door exactly. The
 * visitor reads the door for the first half of its stop; through the second
 * half, the camera standing still, the slab drops into its slot in the floor,
 * and the camera walks on through the open doorway.
 *
 * Coordinates are the door's carved face frame: origin at the face centre,
 * +Z toward the visitor, the floor DOOR_FACE_Y below.
 */

/** Of a door's stop (its hold in the scroll), the share read with the door shut before it starts to sink. */
export const READ_SHARE = 0.5;
/** How far past the end of the stop, in viewport heights of scroll, the door is down. */
export const AFTER_HOLD = 0.06;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * 0 shut → 1 down, by scroll: from READ_SHARE of the way through the door's stop (`hold`, its start and end
 * in scroll) to AFTER_HOLD past its end, so the visitor watches it go from the reading spot.
 */
export function doorClock(scroll: number, hold: readonly [number, number] | null | undefined, viewport: number): number {
  if (!hold) return 0;
  const start = hold[0] + READ_SHARE * (hold[1] - hold[0]);
  const end = hold[1] + AFTER_HOLD * viewport;
  return end > start ? clamp01((scroll - start) / (end - start)) : scroll >= start ? 1 : 0;
}

/**
 * The backstop, by camera z: 0 shut → 1 down, from the reading spot to a metre short of the doorway, so the
 * doorway is open whenever the camera is in it (before the page has measured its stops, or while the camera
 * trails the scroll back through a door).
 */
export const openAt = (doorZ: number, cameraZ: number) => {
  const x = clamp01((doorZ + DOOR.standoff - cameraZ) / (DOOR.standoff - 1));
  return x >= 1 ? 1 : x * (1.4 - 0.4 * x);
};

/** A door's opening: by the scroll's clock, or the camera's backstop, whichever is further on. */
export const doorOpen = (clock: number, doorZ: number, cameraZ: number) => Math.max(clock, openAt(doorZ, cameraZ));

/**
 * Whether a door still needs its carving: until it is all the way down (`t`, its opening). Then its textures
 * are freed, and painted again if the visitor scrolls back.
 */
export const keepCarving = (t: number) => t < 1;

/** How far a door sinks: its whole height and a little more, so its top settles below the floor. */
export const SINK = DOOR.height + 0.15;
/** The drop as the slab's catches let go, before it starts to sink in earnest. */
export const RELEASE = 0.04;

/**
 * How far the slab has sunk at opening `t`, in metres: a small drop as it is released, then a heavy start,
 * a steady run and a slow settle into its slot.
 */
export function sinkAt(t: number): number {
  const x = clamp01(t);
  const ease = x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const release = RELEASE * Math.min(1, x / 0.04);
  return release + (SINK - RELEASE) * ease;
}

/** The slab's top and foot, in the face frame. */
const TOP = DOOR.height - DOOR_FACE_Y;
const FOOT = -DOOR_FACE_Y;

/**
 * The slab's fittings, in the face frame: two bronze straps across its front (above and below the carved
 * panel), studded; a bronze cap along its top edge; a stone bead round the panel.
 */
export const FITTINGS = {
  /** Centre heights of the straps, from the floor. */
  straps: [0.55, DOOR.height - 0.9],
  strap: { h: 0.24, proud: 0.05 },
  studs: 10,
  stud: 0.045,
  cap: { h: 0.06, over: 0.01 },
  bead: { w: 0.07, proud: 0.035 },
} as const;

/** Keep only the triangles of a non-indexed geometry whose normal does not face `away`. */
function dropFace(g: THREE.BufferGeometry, away: THREE.Vector3) {
  const src = g.toNonIndexed();
  const n = src.attributes.normal;
  const keep: number[] = [];
  for (let t = 0; t < n.count / 3; t++) if (new THREE.Vector3().fromBufferAttribute(n, t * 3).dot(away) < 0.9) keep.push(t);
  const out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"] as const) {
    const a = src.attributes[name];
    const data = new Float32Array(keep.length * 3 * a.itemSize);
    keep.forEach((t, k) => data.set((a.array as Float32Array).subarray(t * 3 * a.itemSize, (t + 1) * 3 * a.itemSize), k * 3 * a.itemSize));
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  src.dispose();
  return out;
}

const merge = (parts: THREE.BufferGeometry[]) => {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const m = mergeGeometries(flat, false)!;
  [...parts, ...flat].forEach((p) => p !== m && p.dispose());
  return m;
};

/**
 * The slab sealing a doorway, cut with its carved panel. Groups: 0 the panel (UVs over [0,1]²), 1 the slab's
 * front (UVs over the whole front, for its painted stone), 2 the rest of its stone (sides, top, back, the
 * bead round the panel), 3 its bronze (straps, studs, the cap on its top edge).
 */
export function slabGeometry(face: Face): THREE.BufferGeometry {
  const W = 2 * DOOR.halfW;
  const D = DOOR.slabDepth;
  const panel = new THREE.PlaneGeometry(face.w, face.h).toNonIndexed().translate(0, 0, 0.003);
  const front = new THREE.PlaneGeometry(W, DOOR.height).toNonIndexed().translate(0, DOOR.height / 2 + FOOT, 0);
  const body = dropFace(new THREE.BoxGeometry(W, DOOR.height, D).translate(0, DOOR.height / 2 + FOOT, -D / 2), new THREE.Vector3(0, 0, 1));

  const { bead } = FITTINGS;
  const bx = face.w / 2 + bead.w / 2;
  const by = face.h / 2 + bead.w / 2;
  const beads = [
    new THREE.BoxGeometry(face.w + 2 * bead.w, bead.w, bead.proud).translate(0, by, bead.proud / 2),
    new THREE.BoxGeometry(face.w + 2 * bead.w, bead.w, bead.proud).translate(0, -by, bead.proud / 2),
    new THREE.BoxGeometry(bead.w, face.h, bead.proud).translate(bx, 0, bead.proud / 2),
    new THREE.BoxGeometry(bead.w, face.h, bead.proud).translate(-bx, 0, bead.proud / 2),
  ];
  const stone = merge([body, ...beads]);

  const { strap, stud, studs, cap } = FITTINGS;
  const bronze: THREE.BufferGeometry[] = [];
  for (const y of FITTINGS.straps) {
    const cy = y + FOOT;
    bronze.push(new THREE.BoxGeometry(W + 0.02, strap.h, strap.proud).translate(0, cy, strap.proud / 2));
    for (let k = 0; k < studs; k++) {
      const x = -W / 2 + ((k + 0.5) / studs) * W;
      bronze.push(new THREE.SphereGeometry(stud, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(x, cy, strap.proud));
    }
  }
  bronze.push(new THREE.BoxGeometry(W + 2 * cap.over, cap.h, D + 2 * cap.over).translate(0, TOP - cap.h / 2 + 0.002, -D / 2));
  const metal = merge(bronze);

  const merged = mergeGeometries([panel, front, stone, metal], true)!;
  [panel, front, stone, metal].forEach((g) => g.dispose());
  return merged;
}

/**
 * The doorway's channels, in world space for a door at `z`: the slot in the floor the slab sinks into and
 * the grooves it rides in, up each jamb and along the lintel's underside. Dark recesses, seen once the
 * slab has gone; a thin line of the floor's slot shows round its foot while it is shut.
 */
export function channelGeometry(z: number): THREE.BufferGeometry {
  const W = 2 * DOOR.halfW;
  const D = DOOR.slabDepth + 0.06;
  const slot = new THREE.PlaneGeometry(W + 0.1, D).rotateX(-Math.PI / 2).translate(0, 0.024, z);
  const lintel = new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2).translate(0, DOOR.height - 0.002, z);
  const jambs = [-1, 1].map((side) =>
    new THREE.PlaneGeometry(D, DOOR.height).rotateY((-side * Math.PI) / 2).translate(side * (DOOR.halfW - 0.002), DOOR.height / 2, z),
  );
  return merge([slot, lintel, ...jambs]);
}

/** The bronze lips either side of the floor's slot, in world space for a door at `z`. */
export function sillGeometry(z: number): THREE.BufferGeometry {
  const W = 2 * DOOR.halfW + 0.1;
  const off = (DOOR.slabDepth + 0.06) / 2 + 0.03;
  return merge([-1, 1].map((side) => new THREE.BoxGeometry(W, 0.03, 0.06).translate(0, 0.02 + 0.015, z + side * off)));
}
