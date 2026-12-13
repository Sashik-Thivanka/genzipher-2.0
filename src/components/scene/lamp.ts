import * as THREE from "three";
import { AVENUE_TABLETS, CHAMBER, CORRIDOR, FORMAT_STELAE, HALL, HALL_COLUMN_X, smooth, STELA } from "./layout";

/**
 * The visitor's lamp: a light that exists only in the stone shaders. No
 * three.js light object, no shadow map, no shader permutation to recompile:
 * a distance falloff and a facing term per pixel, revealing carvings where
 * the visitor points (the trick behind relit Gaussian-splat captures, on real
 * geometry with real surface normals).
 *
 * Uniform objects are shared by reference with every patched material.
 */
/**
 * The standing lights before the two round stelae in the hall: the hall's torches light its columns,
 * not the stelae, which would stand black in its dim fill until the lamp found them. Each burns a little
 * out from its stela's face, toward the aisle and above the carving's centre, so it rakes the stone.
 * Fixed, so they live in the shaders with the lamp: no three.js lights, no program changes.
 */
export const FILL = { out: 3, up: 1.2, range: 8, color: new THREE.Color(1.0, 0.62, 0.34).multiplyScalar(1.7) } as const;
export const FILL_AT = FORMAT_STELAE.map(
  (t) => new THREE.Vector3(t.x + Math.sin(t.rotY) * FILL.out, STELA.faceY + FILL.up, t.z + Math.cos(t.rotY) * FILL.out),
);

export const LAMP = {
  gzLampPos: { value: new THREE.Vector3(0, -100, 0) },
  gzLampColor: { value: new THREE.Color(0, 0, 0) },
  /** Range in metres: the light fades to nothing at this distance. */
  gzLampRange: { value: 9 },
  gzFillPos: { value: FILL_AT },
  gzFillColor: { value: FILL.color },
  gzFillRange: { value: FILL.range },
};

/** Fragment code for a Lambert shader with `vGzWorld`, `normal` and `diffuseColor` in scope: the lamp, then the fills. */
export const LAMP_GLSL = /* glsl */ `
  {
    vec3 toLamp = gzLampPos - vGzWorld;
    float d = length(toLamp);
    float atten = pow(clamp(1.0 - d / gzLampRange, 0.0, 1.0), 2.0);
    vec3 lv = normalize((viewMatrix * vec4(toLamp, 0.0)).xyz);
    outgoingLight += diffuseColor.rgb * gzLampColor * max(dot(normal, lv), 0.0) * atten;
    for (int i = 0; i < ${FILL_AT.length}; i++) {
      vec3 toFill = gzFillPos[i] - vGzWorld;
      float fa = pow(clamp(1.0 - length(toFill) / gzFillRange, 0.0, 1.0), 2.0);
      vec3 fv = normalize((viewMatrix * vec4(toFill, 0.0)).xyz);
      outgoingLight += diffuseColor.rgb * gzFillColor * max(dot(normal, fv), 0.0) * fa;
    }
  }
`;

export const LAMP_UNIFORMS_GLSL = /* glsl */ `
  uniform vec3 gzLampPos;
  uniform vec3 gzLampColor;
  uniform float gzLampRange;
  uniform vec3 gzFillPos[${FILL_AT.length}];
  uniform vec3 gzFillColor;
  uniform float gzFillRange;
`;

/** `outdoor`: how strongly the lamp burns out here (0–1); absent indoors, where the temple sets it. */
export type Room = { min: THREE.Vector3; max: THREE.Vector3; outdoor?: number };

/** Within this many metres of an avenue stela, the visitor raises the lamp to read it. */
const TABLET_REACH = 12;

/**
 * The aisle the camera walks down: bounded by the faces of the nearest
 * colonnade rather than the walls behind it, so the lamp stays in front of
 * the columns and lights the faces the visitor sees.
 */
export const AISLE = {
  corridor: CORRIDOR.columnX - 1.1,
  hall: Math.min(...HALL_COLUMN_X.map(Math.abs)) - 1.5,
} as const;

/**
 * The aisle volume the camera is in; outdoors, a shallow box before the
 * nearest avenue stela so the lamp rakes its carving; else null.
 */
export function roomAt(z: number, x = 0): Room | null {
  for (const t of AVENUE_TABLETS) {
    const dist = Math.hypot(x - t.x, z - t.z);
    if (dist > TABLET_REACH) continue;
    // The stela faces mostly across the road: the box runs from its face out over the road.
    const side = Math.sign(Math.sin(t.rotY));
    const face = t.x + side * (STELA.depth / 2) * Math.abs(Math.sin(t.rotY));
    const far = face + side * TABLET_REACH;
    return {
      min: new THREE.Vector3(Math.min(face, far), 0, t.z - 4),
      max: new THREE.Vector3(Math.max(face, far), 7, t.z + 4),
      outdoor: smooth(TABLET_REACH, TABLET_REACH - 4, dist),
    };
  }
  if (z <= CORRIDOR.zStart && z > CORRIDOR.zEnd) {
    return {
      min: new THREE.Vector3(-AISLE.corridor, 0, CORRIDOR.zEnd),
      max: new THREE.Vector3(AISLE.corridor, CORRIDOR.height, CORRIDOR.zStart),
    };
  }
  if (z <= HALL.zStart && z > HALL.zEnd) {
    return { min: new THREE.Vector3(-AISLE.hall, 0, HALL.zEnd), max: new THREE.Vector3(AISLE.hall, HALL.height, HALL.zStart) };
  }
  if (z <= CHAMBER.zStart && z > CHAMBER.zEnd) {
    return {
      min: new THREE.Vector3(-CHAMBER.halfW, 0, CHAMBER.zEnd),
      max: new THREE.Vector3(CHAMBER.halfW, CHAMBER.height, CHAMBER.zStart),
    };
  }
  return null;
}

/**
 * How far along a ray (from inside a room) the lamp should float: just short
 * of the surface the ray meets, so the light rakes across it and carvings
 * cast their relief. Clamped to [min, max] metres.
 */
export function lampDistance(origin: THREE.Vector3, dir: THREE.Vector3, room: Room | null, standoff = 1.4, min = 1.5, max = 9) {
  if (!room) return max;
  let exit = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const d = dir[axis];
    if (Math.abs(d) < 1e-6) continue;
    const bound = d > 0 ? room.max[axis] : room.min[axis];
    const t = (bound - origin[axis]) / d;
    if (t > 0) exit = Math.min(exit, t);
  }
  return Math.min(max, Math.max(min, exit - standoff));
}
