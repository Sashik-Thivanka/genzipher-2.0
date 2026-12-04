import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { LAMP, LAMP_UNIFORMS_GLSL } from "../lamp";
import { DOOR, DOOR_FACE_Y, type Face, smooth, type Vec3 } from "../layout";

/**
 * A sealed door breaking into sand. Everything is a pure function of how far
 * the camera has walked past the reading position, so scrolling back rebuilds
 * the door exactly: the carving's letters leave first, then the slab, each
 * from the top down; grains fall under gravity with a little drift and come
 * to rest on the floor, where a heap grows.
 *
 * Coordinates are the door's carved face frame: origin at the face centre,
 * +Z toward the visitor, the floor DOOR_FACE_Y below.
 */

/** 0 sealed → 1 gone: it starts the moment the camera leaves its reading spot, and is done a metre short of the doorway. */
export const crumbleAt = (doorZ: number, cameraZ: number) => {
  // A gentle ease-out: under way at the first step off the spot, yet spread over the whole walk.
  const x = Math.min(1, Math.max(0, (doorZ + DOOR.standoff - cameraZ) / (DOOR.standoff - 1)));
  return x >= 1 ? 1 : x * (1.4 - 0.4 * x);
};

/** When a grain leaves, by its height on the slab (v: 0 top … 1 bottom) and a jitter in [0, 1]. */
export const grainDelay = (v: number, jitter: number) => 0.6 * (0.9 * Math.min(1, Math.max(0, v)) + 0.1 * Math.min(1, Math.max(0, jitter)));

/**
 * Where a grain is at its own progress t (0 on the face → 1 on the floor):
 * it peels off toward the visitor (fast, then slowing), falls under gravity
 * with a little swirl, and fans out sideways so the sand spreads over the
 * floor instead of stacking where it lands. Mirrors the vertex shader below.
 */
export function grainPosition(start: Vec3, seed: number, t: number, floorY: number): Vec3 {
  const peel = 1 - (1 - t) * (1 - t);
  const fall = t * t;
  const swirl = 0.12 * Math.sin(t * 9.42 + seed * 40) * t;
  const spread = (seed - 0.5) * 1.6 * t + swirl;
  const forward = (0.3 + fract(seed * 7.13) * 1.4) * peel;
  return [start[0] + spread, start[1] + (floorY - start[1]) * fall, start[2] + forward];
}
const fract = (v: number) => v - Math.floor(v);

/** The heap on the floor, as a fraction of its full height. */
export const heapScale = (t: number) => smooth(0.15, 1, t);

/** The slab's top and the floor, in the face frame. */
const TOP = DOOR.height - DOOR_FACE_Y;
const FLOOR = -DOOR_FACE_Y;

/**
 * The slab sealing a doorway, cut with its carved panel: group 0 is the
 * panel (UVs over [0,1]²), group 1 the stone around and behind it.
 */
export function slabGeometry(face: Face): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(2 * DOOR.halfW, DOOR.height, DOOR.slabDepth).toNonIndexed();
  body.translate(0, DOOR.height / 2 - DOOR_FACE_Y, -DOOR.slabDepth / 2);
  body.clearGroups();
  const panel = new THREE.PlaneGeometry(face.w, face.h).toNonIndexed();
  panel.translate(0, 0, 0.003);
  const merged = mergeGeometries([panel, body], true)!;
  body.dispose();
  panel.dispose();
  return merged;
}

/**
 * Grains for one door: the carving's letter grains (face metres from the
 * top-left, as paintCarving samples them) and `slabGrains` scattered through
 * the slab. aSeed = (random, kind): kind 0 is a letter, 1 the slab.
 */
export function crumbleGeometry(grains: Float32Array, face: Face, seed: number, slabGrains: number): THREE.BufferGeometry {
  const letters = grains.length / 2;
  const n = letters + slabGrains;
  const start = new Float32Array(n * 3);
  const seeds = new Float32Array(n * 2);
  const rand = rng(seed);
  for (let i = 0; i < letters; i++) {
    start.set([grains[i * 2] - face.w / 2, face.h / 2 - grains[i * 2 + 1], 0.01], i * 3);
    seeds.set([rand(), 0], i * 2);
  }
  for (let i = letters; i < n; i++) {
    start.set([(rand() * 2 - 1) * DOOR.halfW, FLOOR + rand() * DOOR.height, -rand() * DOOR.slabDepth], i * 3);
    seeds.set([rand(), 1], i * 2);
  }
  const g = new THREE.BufferGeometry();
  // `position` only sizes the draw and bounds; the shader moves grains from aStart.
  g.setAttribute("position", new THREE.BufferAttribute(start, 3));
  g.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 2));
  // Grains fall to the floor and drift forward: bound the whole fall, not just the slab.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (TOP + FLOOR) / 2, 0.8), DOOR.height);
  return g;
}

/** Shared timing, in GLSL: when a grain (or a slab pixel) at height v leaves. Letters go first. */
const DELAY_GLSL = /* glsl */ `
  float gzNoiseHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gzValueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gzNoiseHash(i), gzNoiseHash(i + vec2(1.0, 0.0)), f.x), mix(gzNoiseHash(i + vec2(0.0, 1.0)), gzNoiseHash(i + 1.0), f.x), f.y);
  }
  float gzDelay(float v, float jitter, float kind) {
    float d = 0.6 * (0.9 * clamp(v, 0.0, 1.0) + 0.1 * jitter);
    return d * 0.55 + kind * 0.27;
  }
`;

const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec2 aSeed;
  uniform float uT;
  uniform float uTop;
  uniform float uFloorY;
  uniform float uHeight;
  uniform float uHalfW;
  uniform float uTime;
  uniform float uTrickle;
  uniform float uSize;
  uniform vec3 uColor;
  uniform float uLight;
  ${LAMP_UNIFORMS_GLSL}
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  ${DELAY_GLSL}
  float gzFract(float v) { return v - floor(v); }
  void main() {
    float seed = aSeed.x;
    float v = (uTop - aStart.y) / uHeight;
    float g = clamp((uT - gzDelay(v, gzFract(seed * 3.7), aSeed.y)) / 0.4, 0.0, 1.0);
    vec3 s = aStart;
    vAlpha = step(0.0001, g);
    // Hovering a sealed slab: a few slab grains trickle down its edges.
    if (uT < 0.001 && aSeed.y > 0.5 && gzFract(seed * 13.7) > 0.96 && uTrickle > 0.0) {
      g = gzFract(uTime * 0.45 + seed * 3.1);
      s.x = sign(s.x) * uHalfW;
      s.z = 0.05;
      vAlpha = uTrickle;
    }
    // Peel toward the visitor, fall with a swirl, fan out over the floor (grainPosition, in TS).
    float peel = 1.0 - (1.0 - g) * (1.0 - g);
    float fall = g * g;
    float swirl = 0.12 * sin(g * 9.42 + seed * 40.0) * g;
    vec3 p = vec3(
      s.x + (seed - 0.5) * 1.6 * g + swirl,
      s.y + (uFloorY - s.y) * fall,
      s.z + (0.3 + gzFract(seed * 7.13) * 1.4) * peel
    );
    // Some slab grains are crumbs (heavier, larger), and some the dust that billows up where the sand lands.
    float slab = step(0.5, aSeed.y);
    float crumb = slab * step(0.97, gzFract(seed * 29.3));
    float dust = slab * (1.0 - crumb) * step(0.9, gzFract(seed * 17.1)) * step(0.001, uT);
    if (dust > 0.5) {
      float rise = smoothstep(0.0, 1.0, g);
      p = vec3(
        s.x * (1.0 + 0.5 * rise),
        uFloorY + 0.05 + rise * (0.4 + 1.2 * gzFract(seed * 5.3)),
        0.25 + (0.4 + gzFract(seed * 7.13) * 1.6) * rise
      );
      vAlpha *= 0.22 * sin(3.14159 * g);
    }
    vKind = dust;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    float dist = -mv.z;
    float lamp = pow(clamp(1.0 - length(gzLampPos - world.xyz) / gzLampRange, 0.0, 1.0), 2.0);
    vColor = (uColor * (0.55 + 0.45 * gzFract(seed * 5.9)) * uLight + uColor * gzLampColor * lamp * 0.5) * (1.0 - 0.25 * crumb);
    // Fade grains that blow up against the lens.
    vAlpha *= smoothstep(0.9, 2.2, dist);
    float size = uSize * (0.6 + 0.8 * gzFract(seed * 3.3)) * (1.0 + 2.2 * crumb + 7.0 * dust);
    gl_PointSize = vAlpha > 0.0 ? size / max(dist, 0.4) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (vAlpha <= 0.0 || r > 0.5) discard;
    // Grains are hard little discs; dust is a soft puff.
    float a = vKind > 0.5 ? vAlpha * pow(1.0 - 2.0 * r, 2.0) : vAlpha;
    gl_FragColor = vec4(vColor * (1.0 - 0.5 * r * (1.0 - vKind)), a);
    #include <colorspace_fragment>
  }
`;

export type CrumbleUniforms = {
  uT: { value: number };
  uTrickle: { value: number };
  uTime: { value: number };
  uLight: { value: number };
  uSize: { value: number };
};

export function createCrumbleMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial & { uniforms: CrumbleUniforms } {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...LAMP,
      uT: { value: 0 },
      uTop: { value: TOP },
      uFloorY: { value: FLOOR },
      uHeight: { value: DOOR.height },
      uHalfW: { value: DOOR.halfW },
      uTime: { value: 0 },
      uTrickle: { value: 0 },
      uSize: { value: 30 },
      uColor: { value: new THREE.Color(color) },
      uLight: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
  }) as THREE.ShaderMaterial & { uniforms: CrumbleUniforms };
}

/**
 * Let a stone material (already patched by withTempleShading, which gives it
 * vGzWorld and gzHash) dissolve with the door's uT, top down, through a
 * noisy front with a dark rim of sand. `kind` 0 is the carved panel (it goes
 * first), 1 the slab. `topY` is the slab's top in world space.
 */
export function withDissolve<T extends THREE.Material>(mat: T, u: { uT: { value: number } }, kind: 0 | 1, topY: number): T {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uT = u.uT;
    shader.uniforms.uDissolveTop = { value: topY };
    shader.uniforms.uDissolveKind = { value: kind };
    shader.uniforms.uDissolveHeight = { value: DOOR.height };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uT;
        uniform float uDissolveTop;
        uniform float uDissolveKind;
        uniform float uDissolveHeight;
        ${DELAY_GLSL}`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        // A ragged, eroding front: two octaves of smooth noise, so it frays rather than steps.
        float gzN = 0.6 * gzValueNoise(vGzWorld.xy * 7.0) + 0.4 * gzValueNoise(vGzWorld.xy * 29.0 + 3.1);
        float gzGone = gzDelay((uDissolveTop - vGzWorld.y) / uDissolveHeight + (gzN - 0.5) * 0.18, gzN, uDissolveKind) - uT;
        // Just behind the front the stone frays into grains: cells of grain size drop out at random.
        float gzFray = gzNoiseHash(floor(vGzWorld.xy * 160.0) + floor(vGzWorld.z * 160.0));
        if (gzGone < 0.03 * gzFray) discard;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 0.035, gzGone));`,
      );
  };
  mat.customProgramCacheKey = () => `${prevKey()}:dissolve`;
  return mat;
}
