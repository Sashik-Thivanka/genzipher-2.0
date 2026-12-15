import * as THREE from "three";
import { type Metal, SLOT, SLOT_COUNT } from "./trophies";

/**
 * The trophies' materials: three's Phong (so lights, shadows and fog keep
 * working) drawing what the sculpt's mesh is too coarse to hold, in the
 * trophy's own space so it turns with it:
 *
 * - the frieze's cloisons: upright strips of black glass between gold walls;
 * - grain: hammer marks on the gold work, a burnish on the cup, veins in the
 *   onyx, flecks of gold in the black glass;
 * - the occlusion the sculptor measured at each vertex (attribute `ao`),
 *   darkening crevices and tarnishing the metal in them;
 * - a painted reflection of the chamber (dark floor, warm walls, the slit
 *   of light above) for the metal to mirror: Phong has no environment.
 *
 * Every relief here is a height in metres, turned into a normal from its
 * screen derivatives, and fades out where a pixel spans more than its detail.
 */

/** Strips round the vertical axis: `count` in a full turn, `b` (glass) filling `duty` of each, `a` (gold) the rest. */
type Cloisons = { count: number; duty: number; a: string; b: string; ridge: number };

type Grain = "none" | "hammer" | "burnish" | "glass" | "onyx";

type Spec = {
  color: string;
  specular: string;
  shininess: number;
  /** How much of the painted chamber it mirrors (1: polished metal). */
  metal: number;
  grain: Grain;
  cloisons?: Cloisons;
  emissive?: string;
};

/** Worked gold, hammer-marked: the trim on every trophy. */
const GILT: Spec = { color: "#7d5a1c", specular: "#ffcf73", shininess: 70, metal: 1, grain: "hammer" };
const JET = "#0f0d0b";
/** Each prize's metal for its cup, turned and burnished. */
const BODY: Record<Metal, Spec> = {
  // Higher carat than the trim: paler and brighter.
  gold: { color: "#9b7531", specular: "#ffe2a6", shininess: 110, metal: 1, grain: "burnish" },
  // Gold alloyed with silver: pale, cool, a little green in the shadow.
  electrum: { color: "#7f7b68", specular: "#f1ead2", shininess: 100, metal: 1, grain: "burnish" },
  copper: { color: "#7c3d21", specular: "#ffb08a", shininess: 85, metal: 1, grain: "burnish" },
};

const SPECS = (metal: Metal): Record<number, Spec> => ({
  [SLOT.body]: BODY[metal],
  [SLOT.gilt]: GILT,
  [SLOT.frieze]: { ...GILT, cloisons: { count: 132, duty: 0.55, a: "#b58a2c", b: JET, ridge: 0.0006 } },
  // Polished black onyx: a deep gloss, faint pale veins.
  [SLOT.stone]: { color: "#0d0c0b", specular: "#bdb4a6", shininess: 120, metal: 0.3, grain: "onyx" },
  [SLOT.inlay]: { color: JET, specular: "#d8cdb8", shininess: 130, metal: 0.3, grain: "glass" },
  [SLOT.eye]: { color: "#d6ccb6", specular: "#ffffff", shininess: 140, metal: 0.12, grain: "glass", emissive: "#0e0c09" },
  [SLOT.pupil]: { color: "#060606", specular: "#d8d8d8", shininess: 160, metal: 0.25, grain: "glass" },
});

const NOISE = /* glsl */ `
  float gzH3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  vec3 gzH33(vec3 p) {
    return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
  }
  float gzNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(gzH3(i), gzH3(i + vec3(1, 0, 0)), f.x), mix(gzH3(i + vec3(0, 1, 0)), gzH3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(gzH3(i + vec3(0, 0, 1)), gzH3(i + vec3(1, 0, 1)), f.x), mix(gzH3(i + vec3(0, 1, 1)), gzH3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  // Cells round random points: (distance to the nearest, to the second nearest, the nearest's id).
  vec3 gzCells(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    float id = 0.0;
    for (int z = -1; z <= 1; z++)
      for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
          vec3 g = vec3(float(x), float(y), float(z));
          vec3 o = gzH33(i + g);
          vec3 r = g + o - f;
          float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; id = gzH3(i + g); }
          else if (d < d2) d2 = d;
        }
    return vec3(sqrt(d1), sqrt(d2), id);
  }
  // A height's surface gradient from its screen derivatives (Mikkelsen), in the space of pos and n.
  vec3 gzSurfGrad(vec3 pos, vec3 n, float h) {
    vec3 dpdx = dFdx(pos);
    vec3 dpdy = dFdy(pos);
    vec3 r1 = cross(dpdy, n);
    vec3 r2 = cross(n, dpdx);
    float det = dot(dpdx, r1);
    return abs(det) < 1e-12 ? vec3(0.0) : (r1 * dFdx(h) + r2 * dFdy(h)) / det;
  }
  // The chamber, painted for the metal to mirror: dark floor, warm walls, the slit of light high in front.
  vec3 gzChamber(vec3 r) {
    vec3 c = mix(vec3(0.05, 0.032, 0.018), vec3(0.2, 0.125, 0.06), smoothstep(-0.35, 0.15, r.y));
    c += vec3(1.0, 0.8, 0.52) * 0.9 * pow(max(dot(r, normalize(vec3(0.0, 0.75, 0.66))), 0.0), 40.0);
    c += vec3(0.85, 0.55, 0.28) * 0.3 * pow(max(r.z, 0.0), 2.0) * smoothstep(-0.2, 0.3, r.y);
    return c;
  }
`;

const GRAIN_ID: Record<Grain, number> = { none: 0, hammer: 1, burnish: 2, glass: 3, onyx: 4 };

/** The cloisons and grain: sets gzBase (colour), gzSpec, gzShine, gzMetal and gzH (relief, metres). */
const SURFACE = /* glsl */ `
  vec3 gzBase = diffuseColor.rgb;
  vec3 gzSpec = specular;
  float gzShine = shininess;
  float gzMetal = uMetal;
  float gzH = 0.0;
  vec3 gzP = vObj;
  // How big a pixel is here, in metres: detail finer than a couple of pixels fades out.
  float gzPx = length(fwidth(gzP));
  #if GZ_CLOISONS == 1
  {
    // Upright strips round the axis: glass fills duty of each, a gold wall the rest.
    float c = atan(gzP.x, gzP.z) * uCount / 6.28318;
    float f = fract(c);
    float aa = max(fwidth(c), 1e-4);
    // The share of a pixel's footprint that is glass (a box filter over the strip).
    float lo = c - aa * 0.5;
    float hi = c + aa * 0.5;
    float glass = ((floor(hi) * uDuty + min(fract(hi), uDuty)) - (floor(lo) * uDuty + min(fract(lo), uDuty))) / aa;
    float detail = 1.0 - smoothstep(0.15, 0.45, aa);
    float streak = gzNoise(gzP * vec3(30.0, 160.0, 30.0));
    gzBase = mix(uA * (0.92 + 0.16 * gzNoise(gzP * 90.0)), uB * (0.85 + 0.3 * streak), glass);
    gzSpec = mix(specular, vec3(0.65, 0.72, 0.85), glass);
    gzShine = mix(shininess, 120.0, glass);
    gzMetal = mix(uMetal, 0.18, glass);
    // The glass set a hair below the gold walls, each strip's face a little domed.
    float inB = step(f, uDuty);
    gzH = detail * (-0.00025 * glass + uRidge * sin(3.14159 * clamp(f / max(uDuty, 1e-3), 0.0, 1.0)) * inB);
  }
  #endif
  #if GZ_GRAIN == 1
  {
    // Hammer marks: soft dents, a sheen that wanders, fine scratches; tarnish in the hollows.
    vec3 cell = gzCells(gzP * 70.0);
    float fade = 1.0 - smoothstep(0.004, 0.012, gzPx);
    gzH += fade * 0.00012 * (cell.x * cell.x);
    gzH += fade * 0.00006 * gzNoise(gzP * vec3(1400.0, 60.0, 1400.0));
    gzBase *= 0.9 + 0.2 * gzNoise(gzP * 14.0);
    gzBase = mix(gzBase, gzBase * vec3(0.55, 0.42, 0.3), (1.0 - vAo) * 0.8);
  }
  #elif GZ_GRAIN == 2
  {
    // Turned and burnished: fine rings from the lathe, a sheen that wanders, tarnish in the hollows.
    float fade = 1.0 - smoothstep(0.0008, 0.003, gzPx);
    float rings = gzNoise(vec3(length(gzP.xz) * 2400.0, gzP.y * 2400.0, 0.0));
    gzH += fade * 0.00002 * rings;
    gzBase *= 0.93 + 0.14 * gzNoise(gzP * 18.0);
    gzBase = mix(gzBase, gzBase * vec3(0.55, 0.42, 0.3), (1.0 - vAo) * 0.8);
  }
  #elif GZ_GRAIN == 3
  {
    // Glass and polished stone: faint swirls, and in the black inlay a few flecks of gold.
    gzBase *= 0.9 + 0.2 * gzNoise(gzP * 120.0);
    float fleck = step(0.993, gzH3(floor(gzP * 900.0)));
    gzBase = mix(gzBase, vec3(0.85, 0.65, 0.3), fleck * uFlecks);
  }
  #elif GZ_GRAIN == 4
  {
    // Onyx: thin pale veins wandering through the black, the polish dulled a little along them.
    float n = gzNoise(gzP * 9.0) + 0.5 * gzNoise(gzP * 23.0);
    float vein = 1.0 - smoothstep(0.0, 0.035, abs(fract(gzP.y * 6.0 + gzP.x * 2.0 + n * 1.6) - 0.5));
    float fade = 1.0 - smoothstep(0.004, 0.02, gzPx);
    gzBase = mix(gzBase, vec3(0.42, 0.38, 0.33), vein * 0.55 * fade);
    gzShine = mix(gzShine, 60.0, vein * fade);
  }
  #endif
  diffuseColor.rgb = gzBase * mix(1.0, vAo, 0.85);
`;

function uniformsFor(spec: Spec) {
  const k = spec.cloisons;
  const c = (hex: string) => new THREE.Color(hex);
  return {
    uMetal: { value: spec.metal },
    uFlecks: { value: spec.color === JET ? 1 : 0 },
    uCount: { value: k?.count ?? 1 },
    uDuty: { value: k?.duty ?? 0.5 },
    uRidge: { value: k?.ridge ?? 0 },
    uA: { value: c(k?.a ?? "#b58a2c") },
    uB: { value: c(k?.b ?? JET) },
  };
}

function metalMaterial(spec: Spec) {
  const mat = new THREE.MeshPhongMaterial({
    color: spec.color,
    specular: spec.specular,
    shininess: spec.shininess,
    emissive: spec.emissive ?? "#000000",
  });
  const cloisons = spec.cloisons ? 1 : 0;
  const grain = GRAIN_ID[spec.grain];
  const uniforms = uniformsFor(spec);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.defines = { ...shader.defines, GZ_CLOISONS: cloisons, GZ_GRAIN: grain };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float ao;\nvarying float vAo;\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = ao;\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vAo;
        varying vec3 vObj;
        uniform float uMetal, uFlecks, uDuty, uRidge, uCount;
        uniform vec3 uA, uB;
        ${NOISE}`,
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n${SURFACE}`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal = normalize(normal - gzSurfGrad(-vViewPosition, normal, gzH));`,
      )
      .replace(
        "#include <lights_phong_fragment>",
        `#include <lights_phong_fragment>
        material.specularColor = gzSpec;
        material.specularShininess = gzShine;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 v = normalize(vViewPosition);
          vec3 r = inverseTransformDirection(reflect(-v, normal), viewMatrix);
          float fres = 0.6 + 0.4 * pow(1.0 - max(dot(normal, v), 0.0), 4.0);
          outgoingLight += gzChamber(r) * gzSpec * gzMetal * fres * mix(0.35, 1.0, vAo);
        }
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `gzMetal:${cloisons}:${grain}`;
  return mat;
}

/** One material per slot for a trophy in the given metal. */
export function metalMaterials(metal: Metal): THREE.MeshPhongMaterial[] {
  const specs = SPECS(metal);
  return Array.from({ length: SLOT_COUNT }, (_, i) => metalMaterial(specs[i]));
}
