import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { LAMP, LAMP_UNIFORMS_GLSL } from "../lamp";
import { DOOR, DOOR_FACE_Y, type Face, smooth, type Vec3 } from "../layout";

/**
 * A sealed door breaking into sand. Everything is a pure function of how far
 * the camera has walked past the reading position, so scrolling back rebuilds
 * the door exactly: the carving's letters erode first, then the slab, each
 * from the top down along a frayed front. Each grain leaves the moment the
 * stone it came from erodes, swirls toward the visitor, falls, and fades as
 * it lands, where a heap grows.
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

/**
 * Whether a door still needs its carving: until it has crumbled away. Then its textures are freed,
 * and painted again if the visitor scrolls back.
 */
export const keepCarving = (doorZ: number, cameraZ: number) => crumbleAt(doorZ, cameraZ) < 1;

/** How long, in crumble progress, a grain takes from the stone to the floor. */
export const GRAIN_LIFE = 0.3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const fract = (v: number) => v - Math.floor(v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * The crumble progress at which the stone at a point erodes, and the grain
 * there leaves: by its height (v: 0 the slab's top … 1 the floor), pushed up
 * or down by the noise n in [0, 1] that frays the front, the carving (kind 0)
 * before the slab (kind 1). The slab's shader and the grains' share this
 * (EROSION_GLSL), so sand comes off exactly where stone disappears.
 */
export function erodeAt(v: number, n: number, kind: 0 | 1): number {
  const h = clamp01(v + (n - 0.5) * 0.18);
  return 0.6 * (0.9 * h + 0.1 * n) * 0.55 + kind * 0.27;
}

/** A grain's opacity over its flight g (0 leaving … 1 landed): it fades as it lands, where the heap takes over. */
export const grainAlpha = (g: number) => (g < 0 ? 0 : 1 - smoothstep(0.7, 1, g));

/**
 * Where a grain is at its own flight progress g (0 on the stone → 1 on the
 * floor): it peels off toward the visitor (fast, then slowing), lifts a
 * little before it falls, fans out sideways, and is carried round in a
 * swirl: the curl of a stream function, so the flow neither bunches the
 * grains up nor thins them out, and it is zero as the grain leaves and as it
 * lands. Mirrors the vertex shader below.
 */
export function grainPosition(start: Vec3, seed: number, g: number, floorY: number): Vec3 {
  const [r1, r2, r3] = [fract(seed * 7.13), fract(seed * 3.71), fract(seed * 5.27)];
  const peel = 1 - (1 - g) * (1 - g);
  const qx = start[0] * 1.3 + seed * 6;
  const qy = start[1] * 0.9 + g * 2;
  // ψ = sin(qx)·cos(qy); curl ψ = (∂ψ/∂qy, −∂ψ/∂qx).
  const cx = -Math.sin(qx) * Math.sin(qy);
  const cz = -Math.cos(qx) * Math.cos(qy);
  const swirl = 0.35 * Math.sin(Math.PI * g);
  const lift = (0.15 + 0.3 * r3) * Math.sin(Math.PI * g) * (1 - g);
  return [
    start[0] + (r2 - 0.5) * 1.4 * g + swirl * cx,
    start[1] + lift + (floorY - start[1]) * g * g,
    start[2] + (0.25 + 1.1 * r1) * peel + swirl * cz,
  ];
}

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
    // Most near the face, where the erosion shows.
    start.set([(rand() * 2 - 1) * DOOR.halfW, FLOOR + rand() * DOOR.height, -(rand() ** 3) * DOOR.slabDepth], i * 3);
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

/**
 * When the stone at a world point erodes (erodeAt, in TS): shared by the
 * slab's dissolve and the grains, so each grain leaves the moment the stone
 * it came from disappears. Needs uniforms uErodeTop (the slab's top, world y)
 * and uErodeHeight.
 */
const EROSION_GLSL = /* glsl */ `
  uniform float uErodeTop;
  uniform float uErodeHeight;
  float gzNoiseHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gzValueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gzNoiseHash(i), gzNoiseHash(i + vec2(1.0, 0.0)), f.x), mix(gzNoiseHash(i + vec2(0.0, 1.0)), gzNoiseHash(i + 1.0), f.x), f.y);
  }
  // Two octaves of smooth noise, so the front frays rather than steps.
  float gzErodeNoise(vec2 xy) { return 0.6 * gzValueNoise(xy * 7.0) + 0.4 * gzValueNoise(xy * 29.0 + 3.1); }
  float gzErode(vec2 xy, float kind) {
    float n = gzErodeNoise(xy);
    float h = clamp((uErodeTop - xy.y) / uErodeHeight + (n - 0.5) * 0.18, 0.0, 1.0);
    return 0.6 * (0.9 * h + 0.1 * n) * 0.55 + kind * 0.27;
  }
`;

const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec2 aSeed;
  uniform float uT;
  uniform float uFloorY;
  uniform float uSize;
  uniform vec3 uColor;
  uniform float uLight;
  ${LAMP_UNIFORMS_GLSL}
  ${EROSION_GLSL}
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  void main() {
    float seed = aSeed.x;
    float r1 = fract(seed * 7.13);
    float r2 = fract(seed * 3.71);
    float r3 = fract(seed * 5.27);
    // Leave when the stone here erodes (the slab's shader uses the same front).
    vec2 at = (modelMatrix * vec4(aStart, 1.0)).xy;
    float g = (uT - gzErode(at, aSeed.y)) / ${GRAIN_LIFE.toFixed(2)};
    vAlpha = g < 0.0 ? 0.0 : 1.0 - smoothstep(0.7, 1.0, g);
    g = clamp(g, 0.0, 1.0);
    // Peel toward the visitor, lift, fan out and fall, carried round a curl-noise swirl (grainPosition, in TS).
    vec3 s = aStart;
    float peel = 1.0 - (1.0 - g) * (1.0 - g);
    vec2 q = vec2(s.x * 1.3 + seed * 6.0, s.y * 0.9 + g * 2.0);
    vec2 curl = vec2(-sin(q.x) * sin(q.y), -cos(q.x) * cos(q.y));
    float swirl = 0.35 * sin(3.14159265 * g);
    float lift = (0.15 + 0.3 * r3) * sin(3.14159265 * g) * (1.0 - g);
    vec3 p = vec3(
      s.x + (r2 - 0.5) * 1.4 * g + swirl * curl.x,
      s.y + lift + (uFloorY - s.y) * g * g,
      s.z + (0.25 + 1.1 * r1) * peel + swirl * curl.y
    );
    // Some slab grains are crumbs (heavier, larger, darker); some the dust that billows where the sand lands.
    float slab = step(0.5, aSeed.y);
    float crumb = slab * step(0.97, fract(seed * 29.3));
    float dust = slab * (1.0 - crumb) * step(0.92, fract(seed * 17.1));
    if (dust > 0.5) {
      float rise = smoothstep(0.0, 1.0, g);
      p = vec3(
        s.x * (1.0 + 0.6 * rise) + swirl * curl.x,
        uFloorY + 0.05 + rise * (0.5 + 1.3 * fract(seed * 5.3)),
        0.3 + (0.5 + fract(seed * 7.13) * 1.8) * rise
      );
      vAlpha = g > 0.0 ? 0.16 * sin(3.14159265 * g) : 0.0;
    }
    vKind = dust;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    float dist = -mv.z;
    float lamp = pow(clamp(1.0 - length(gzLampPos - world.xyz) / gzLampRange, 0.0, 1.0), 2.0);
    // Grains vary from shadowed to sunlit sand; the lamp warms the near ones, never to white.
    vec3 tint = uColor * (0.55 + 0.45 * r3);
    vColor = min(tint * uLight + tint * gzLampColor * lamp * 0.2, vec3(1.0)) * (1.0 - 0.3 * crumb);
    // Fade grains that would blow up against the lens, and keep the near ones grain-sized.
    vAlpha *= smoothstep(1.4, 3.2, dist);
    float size = uSize * (0.6 + 0.8 * fract(seed * 3.3)) * (1.0 + 2.2 * crumb + 8.0 * dust);
    gl_PointSize = vAlpha > 0.0 ? size / max(dist, 1.6) : 0.0;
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
    // Grains are small soft-edged discs, shaded toward one side; dust is a soft puff.
    float edge = vKind > 0.5 ? pow(1.0 - 2.0 * r, 2.0) : smoothstep(0.5, 0.3, r);
    float shade = vKind > 0.5 ? 1.0 : 1.0 - 0.45 * clamp(gl_PointCoord.y - 0.25, 0.0, 1.0);
    gl_FragColor = vec4(vColor * shade, vAlpha * edge);
    #include <colorspace_fragment>
  }
`;

export type CrumbleUniforms = {
  uT: { value: number };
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
      uErodeTop: { value: DOOR.height },
      uErodeHeight: { value: DOOR.height },
      uFloorY: { value: FLOOR },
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
 * vGzWorld) erode with the door's uT along the front the grains share
 * (EROSION_GLSL): just ahead of the front the stone turns to loose sand,
 * paler and grainy, and frays away in grain-sized cells. `kind` 0 is the
 * carved panel (it goes first), 1 the slab. `topY` is the slab's top in
 * world space.
 */
export function withDissolve<T extends THREE.Material>(mat: T, u: { uT: { value: number } }, kind: 0 | 1, topY: number): T {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uT = u.uT;
    shader.uniforms.uErodeTop = { value: topY };
    shader.uniforms.uErodeHeight = { value: DOOR.height };
    shader.uniforms.uDissolveKind = { value: kind };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uT;
        uniform float uDissolveKind;
        ${EROSION_GLSL}`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        float gzGone = gzErode(vGzWorld.xy, uDissolveKind) - uT;
        // Just behind the front the stone frays into grains: grain-sized cells drop out at random.
        float gzFray = gzNoiseHash(floor(vGzWorld.xy * 140.0) + floor(vGzWorld.z * 140.0));
        if (gzGone < 0.025 * gzFray) discard;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Ahead of the front the stone loosens into sand: paler, warmer and speckled with grain.
        float gzLoose = 1.0 - smoothstep(0.0, 0.05, gzGone);
        vec3 gzSand = vec3(0.62, 0.42, 0.21) * (0.8 + 0.4 * gzFray);
        diffuseColor.rgb = mix(diffuseColor.rgb, gzSand, gzLoose * 0.8);`,
      );
  };
  mat.customProgramCacheKey = () => `${prevKey()}:dissolve`;
  return mat;
}
