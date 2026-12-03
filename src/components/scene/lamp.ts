import * as THREE from "three";
import { CHAMBER, CORRIDOR, HALL, HALL_COLUMN_X } from "./layout";

/**
 * The visitor's lamp: a light that exists only in the stone shaders. No
 * three.js light object, no shadow map, no shader permutation to recompile:
 * a distance falloff and a facing term per pixel, revealing carvings where
 * the visitor points (the trick behind relit Gaussian-splat captures, on real
 * geometry with real surface normals).
 *
 * Uniform objects are shared by reference with every patched material.
 */
export const LAMP = {
  gzLampPos: { value: new THREE.Vector3(0, -100, 0) },
  gzLampColor: { value: new THREE.Color(0, 0, 0) },
  /** Range in metres: the light fades to nothing at this distance. */
  gzLampRange: { value: 9 },
};

/** Fragment code for a Lambert shader with `vGzWorld`, `normal` and `diffuseColor` in scope. */
export const LAMP_GLSL = /* glsl */ `
  {
    vec3 toLamp = gzLampPos - vGzWorld;
    float d = length(toLamp);
    float atten = pow(clamp(1.0 - d / gzLampRange, 0.0, 1.0), 2.0);
    vec3 lv = normalize((viewMatrix * vec4(toLamp, 0.0)).xyz);
    outgoingLight += diffuseColor.rgb * gzLampColor * max(dot(normal, lv), 0.0) * atten;
  }
`;

export const LAMP_UNIFORMS_GLSL = /* glsl */ `
  uniform vec3 gzLampPos;
  uniform vec3 gzLampColor;
  uniform float gzLampRange;
`;

export type Room = { min: THREE.Vector3; max: THREE.Vector3 };

/**
 * The aisle the camera walks down: bounded by the faces of the nearest
 * colonnade rather than the walls behind it, so the lamp stays in front of
 * the columns and lights the faces the visitor sees.
 */
export const AISLE = {
  corridor: CORRIDOR.columnX - 1.1,
  hall: Math.min(...HALL_COLUMN_X.map(Math.abs)) - 1.5,
} as const;

/** The aisle volume the camera is in, or null outside the temple. */
export function roomAt(z: number): Room | null {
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
