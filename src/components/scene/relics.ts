import * as THREE from "three";
import { type ArtifactKind, SLOT, SLOT_COUNT } from "./artifacts";

/**
 * The artifacts' materials: three's Phong (so lights, shadows and fog keep
 * working) drawing what the sculpt's mesh is too coarse to hold, in the
 * artifact's own space so it turns with it:
 *
 * - patterns: the nemes' and the wigs' stripes (inlaid glass between gold
 *   cloisons), the beard's braid, the broad collar's rows of beads;
 * - grain: hammer marks and burnish on gold, fur on the jackal, scales on
 *   the crocodile, flecks of gold in the black glass;
 * - the occlusion the sculptor measured at each vertex (attribute `ao`),
 *   darkening crevices and tarnishing gold in them;
 * - a painted reflection of the chamber (dark floor, warm walls, the slit
 *   of light above) for the metal to mirror: Phong has no environment.
 *
 * Every relief here is a height in metres, turned into a normal from its
 * screen derivatives, and fades out where a pixel spans more than its detail.
 */

type Pattern =
  | { kind: "none" }
  /** Bands across y (slope > 0 bends them into chevrons about x = 0): `b` fills `duty` of each period. */
  | { kind: "bands"; period: number; duty: number; slope: number; a: string; b: string; ridge: number }
  /** Strands falling from the crown: `count` round a vertical axis through `centre`, `b` filling `duty` of each. */
  | { kind: "strands"; centre: THREE.Vector3Tuple; count: number; duty: number; a: string; b: string; ridge: number }
  /** Rows of beads in shells round `centre`, from `start`; `colors` cycle row by row. */
  | { kind: "rows"; centre: THREE.Vector3Tuple; start: number; row: number; colors: string[] };

type Grain = "none" | "hammer" | "fur" | "scales" | "glass" | "burnish";

type Spec = {
  color: string;
  specular: string;
  shininess: number;
  /** How much of the painted chamber it mirrors (1: polished metal). */
  metal: number;
  grain: Grain;
  pattern?: Pattern;
  emissive?: string;
};

const GOLD: Spec = { color: "#7d5a1c", specular: "#ffcf73", shininess: 70, metal: 1, grain: "hammer" };
/** Every artifact is black and gold: jet glass, obsidian and onyx for the black, each a little different. */
const JET = "#0f0d0b";
const ONYX = "#1c1713";
const OBSIDIAN_BEAD = "#080808";
const GOLD_ROW = "#b8892f";
const OBSIDIAN: Spec = { color: "#060606", specular: "#d8d8d8", shininess: 160, metal: 0.25, grain: "glass" };
const CALCITE: Spec = { color: "#d6ccb6", specular: "#ffffff", shininess: 140, metal: 0.12, grain: "glass", emissive: "#0e0c09" };
const BLACK_INLAY: Spec = { color: JET, specular: "#d8cdb8", shininess: 130, metal: 0.3, grain: "glass" };
const COLLAR = (centre: THREE.Vector3Tuple, start: number): Spec => ({
  ...GOLD,
  // Strung beads break the light up: a dimmer, broader sheen than sheet gold.
  specular: "#8f6f3c",
  shininess: 50,
  pattern: { kind: "rows", centre, start, row: 0.019, colors: [JET, GOLD_ROW, ONYX, GOLD_ROW, OBSIDIAN_BEAD, GOLD_ROW] },
});

const SPECS: Record<ArtifactKind, Partial<Record<number, Spec>>> = {
  pharaoh: {
    [SLOT.gold]: GOLD,
    [SLOT.stripes]: { ...GOLD, pattern: { kind: "bands", period: 0.034, duty: 0.44, slope: 0, a: "#b58a2c", b: JET, ridge: 0 } },
    [SLOT.braid]: { ...GOLD, pattern: { kind: "bands", period: 0.0115, duty: 0.8, slope: 0.9, a: "#b58a2c", b: JET, ridge: 0.0016 } },
    [SLOT.collar]: COLLAR([0, 0.38, -0.04], 0.1),
    // The face: higher carat, burnished paler and brighter than the rest.
    [SLOT.skin]: { color: "#9b7531", specular: "#ffe2a6", shininess: 110, metal: 1, grain: "burnish" },
    [SLOT.eye]: CALCITE,
    [SLOT.pupil]: OBSIDIAN,
    [SLOT.inlay]: BLACK_INLAY,
  },
  jackal: {
    [SLOT.gold]: GOLD,
    [SLOT.stripes]: { ...GOLD, pattern: { kind: "bands", period: 0.03, duty: 0.5, slope: 0, a: "#b58a2c", b: "#0c0b0a", ridge: 0 } },
    [SLOT.collar]: COLLAR([0, 0.38, -0.04], 0.1),
    // Black resin over wood, worn to a dull sheen.
    [SLOT.skin]: { color: "#15120f", specular: "#7d7266", shininess: 42, metal: 0.5, grain: "fur" },
    [SLOT.eye]: CALCITE,
    [SLOT.pupil]: OBSIDIAN,
    [SLOT.inlay]: BLACK_INLAY,
  },
  crocodile: {
    [SLOT.gold]: GOLD,
    [SLOT.stripes]: { ...GOLD, pattern: { kind: "strands", centre: [0, 0.6, -0.12], count: 110, duty: 0.64, a: "#b58a2c", b: JET, ridge: 0.0012 } },
    [SLOT.collar]: COLLAR([0, 0.38, -0.05], 0.1),
    // Black bronze: the hide in scales, each plate catching the light, darker in their seams.
    [SLOT.skin]: { color: "#1d1915", specular: "#9a8462", shininess: 46, metal: 0.55, grain: "scales" },
    [SLOT.eye]: { color: "#b8862a", specular: "#ffe9b8", shininess: 150, metal: 0.6, grain: "glass", emissive: "#1e1200" },
    [SLOT.pupil]: OBSIDIAN,
    [SLOT.inlay]: BLACK_INLAY,
    [SLOT.teeth]: GOLD,
  },
};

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

const GRAIN_ID: Record<Grain, number> = { none: 0, hammer: 1, fur: 2, scales: 3, glass: 4, burnish: 5 };
const PATTERN_ID = { none: 0, bands: 1, rows: 2, strands: 1 } as const;

/** The pattern and grain: sets gzBase (colour), gzSpec, gzShine, gzMetal and gzH (relief, metres). */
const SURFACE = /* glsl */ `
  vec3 gzBase = diffuseColor.rgb;
  vec3 gzSpec = specular;
  float gzShine = shininess;
  float gzMetal = uMetal;
  float gzH = 0.0;
  vec3 gzP = vObj;
  // How big a pixel is here, in metres: detail finer than a couple of pixels fades out.
  float gzPx = length(fwidth(gzP));
  #if GZ_PATTERN == 1
  {
    // Bands across (or strands down): b fills duty of each period, gold the rest.
    float c = uCount > 0.0 ? atan(gzP.x - uCentre.x, gzP.z - uCentre.z) * uCount / 6.28318 : (gzP.y + abs(gzP.x) * uSlope) / uPeriod;
    float f = fract(c);
    float aa = max(fwidth(c), 1e-4);
    // The share of a pixel's footprint that is b (a box filter over the stripe).
    float lo = c - aa * 0.5;
    float hi = c + aa * 0.5;
    float glass = ((floor(hi) * uDuty + min(fract(hi), uDuty)) - (floor(lo) * uDuty + min(fract(lo), uDuty))) / aa;
    float detail = 1.0 - smoothstep(0.15, 0.45, aa);
    float streak = gzNoise(gzP * vec3(30.0, 160.0, 30.0));
    gzBase = mix(uA * (0.92 + 0.16 * gzNoise(gzP * 90.0)), uB * (0.85 + 0.3 * streak), glass);
    gzSpec = mix(specular, vec3(0.65, 0.72, 0.85), glass);
    gzShine = mix(shininess, 120.0, glass);
    gzMetal = mix(uMetal, 0.18, glass);
    // The glass set a hair below the gold; a braid's or a strand's rounded ridge.
    float inB = step(f, uDuty);
    gzH = detail * (-0.00025 * glass + uRidge * sin(3.14159 * clamp(f / max(uDuty, 1e-3), 0.0, 1.0)) * inB);
  }
  #elif GZ_PATTERN == 2
  {
    vec3 q = gzP - uCentre;
    float d = length(q);
    float c = (d - uStart) / uRow;
    float row = floor(c);
    float f = fract(c);
    float aa = max(fwidth(c), 1e-4);
    int k = int(mod(row, 6.0));
    vec3 col = k == 0 ? uRow0 : k == 1 ? uRow1 : k == 2 ? uRow2 : k == 3 ? uRow3 : k == 4 ? uRow4 : uRow5;
    bool gold = k == 1 || k == 3 || k == 5;
    // Beads along the row: round gold granules, or the coloured rows' upright tubes of glass and stone.
    float along = atan(q.x, length(q.yz)) * d / (gold ? 0.0075 : 0.0105);
    float g = fract(along);
    float ga = max(fwidth(along), 1e-4);
    float bead = gold
      ? sqrt(max(0.0, 1.0 - pow(2.0 * length(vec2(f - 0.5, g - 0.5)), 2.0)))
      : sin(3.14159 * f) * smoothstep(0.0, 0.14 + ga, g) * (1.0 - smoothstep(0.86 - ga, 1.0, g));
    float detail = (1.0 - smoothstep(0.12, 0.35, ga)) * (1.0 - smoothstep(0.15, 0.4, aa));
    bead = mix(0.6, bead, detail);
    float seam = 1.0 - bead;
    float inRow = step(0.0, c);
    float stone = gold ? 0.0 : inRow;
    gzBase = mix(uA, col * (0.85 + 0.3 * gzH3(vec3(row, floor(along), 3.0))), stone) * (1.0 - 0.45 * seam * inRow);
    gzSpec = mix(specular, vec3(0.22), stone);
    gzShine = mix(shininess, 60.0, stone);
    gzMetal = mix(uMetal, 0.12, stone);
    gzH = 0.0013 * bead * inRow * detail;
  }
  #endif
  #if GZ_GRAIN == 1
  {
    // Hammer marks and burnish: soft dents, a sheen that wanders, fine scratches; tarnish in the hollows.
    vec3 cell = gzCells(gzP * 70.0);
    float fade = 1.0 - smoothstep(0.004, 0.012, gzPx);
    gzH += fade * 0.00012 * (cell.x * cell.x);
    gzH += fade * 0.00006 * gzNoise(gzP * vec3(1400.0, 60.0, 1400.0));
    gzBase *= 0.9 + 0.2 * gzNoise(gzP * 14.0);
    gzBase = mix(gzBase, gzBase * vec3(0.55, 0.42, 0.3), (1.0 - vAo) * 0.8);
  }
  #elif GZ_GRAIN == 2
  {
    // Fur laid back from the muzzle and down the neck, in long fine strands.
    float fade = 1.0 - smoothstep(0.0006, 0.0016, gzPx);
    float strand = gzNoise(vec3(gzP.x * 420.0, gzP.y * 420.0 + gzP.z * 30.0, gzP.z * 40.0));
    gzH += fade * 0.00045 * strand;
    gzBase *= 0.8 + 0.4 * gzNoise(gzP * vec3(60.0, 60.0, 8.0));
    gzSpec *= 0.75 + 0.5 * strand * fade;
  }
  #elif GZ_GRAIN == 3
  {
    // Scales: raised plates in grooved seams, each its own shade of the patina.
    vec3 cell = gzCells(gzP * 85.0);
    float edge = cell.y - cell.x;
    float fade = 1.0 - smoothstep(0.004, 0.012, gzPx);
    float plate = smoothstep(0.0, 0.28, edge);
    gzH += fade * 0.0014 * plate * (0.7 + 0.3 * cell.z);
    vec3 tint = mix(vec3(0.78, 0.76, 0.73), vec3(1.35, 1.24, 1.08), cell.z);
    gzBase *= mix(vec3(0.35), tint, plate) * (0.85 + 0.3 * gzNoise(gzP * 9.0));
    gzSpec *= 0.5 + 0.5 * plate;
  }
  #elif GZ_GRAIN == 5
  {
    // Burnished: no hammer marks, only a sheen that wanders, and tarnish in the hollows.
    gzBase *= 0.93 + 0.14 * gzNoise(gzP * 18.0);
    gzBase = mix(gzBase, gzBase * vec3(0.55, 0.42, 0.3), (1.0 - vAo) * 0.8);
  }
  #elif GZ_GRAIN == 4
  {
    // Glass and polished stone: faint swirls, and in the black inlay a few flecks of gold.
    gzBase *= 0.9 + 0.2 * gzNoise(gzP * 120.0);
    float fleck = step(0.993, gzH3(floor(gzP * 900.0)));
    gzBase = mix(gzBase, vec3(0.85, 0.65, 0.3), fleck * uFlecks);
  }
  #endif
  diffuseColor.rgb = gzBase * mix(1.0, vAo, 0.85);
`;

function uniformsFor(spec: Spec) {
  const p = spec.pattern ?? { kind: "none" };
  const c = (hex: string) => new THREE.Color(hex);
  const rows = p.kind === "rows" ? p.colors.map(c) : [];
  return {
    uMetal: { value: spec.metal },
    uFlecks: { value: spec.color === JET ? 1 : 0 },
    uPeriod: { value: p.kind === "bands" ? p.period : 1 },
    uCount: { value: p.kind === "strands" ? p.count : 0 },
    uDuty: { value: p.kind === "bands" || p.kind === "strands" ? p.duty : 0.5 },
    uSlope: { value: p.kind === "bands" ? p.slope : 0 },
    uRidge: { value: p.kind === "bands" || p.kind === "strands" ? p.ridge : 0 },
    uA: { value: c(p.kind === "bands" || p.kind === "strands" ? p.a : "#b58a2c") },
    uB: { value: c(p.kind === "bands" || p.kind === "strands" ? p.b : JET) },
    uCentre: { value: new THREE.Vector3(...(p.kind === "rows" || p.kind === "strands" ? p.centre : [0, 0, 0])) },
    uStart: { value: p.kind === "rows" ? p.start : 0 },
    uRow: { value: p.kind === "rows" ? p.row : 1 },
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`uRow${i}`, { value: rows[i] ?? c("#b58a2c") }])),
  };
}

function relicMaterial(spec: Spec) {
  const mat = new THREE.MeshPhongMaterial({
    color: spec.color,
    specular: spec.specular,
    shininess: spec.shininess,
    emissive: spec.emissive ?? "#000000",
  });
  const pattern = PATTERN_ID[spec.pattern?.kind ?? "none"];
  const grain = GRAIN_ID[spec.grain];
  const uniforms = uniformsFor(spec);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.defines = { ...shader.defines, GZ_PATTERN: pattern, GZ_GRAIN: grain };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float ao;\nvarying float vAo;\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = ao;\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vAo;
        varying vec3 vObj;
        uniform float uMetal, uFlecks, uPeriod, uDuty, uSlope, uRidge, uStart, uRow, uCount;
        uniform vec3 uA, uB, uCentre, uRow0, uRow1, uRow2, uRow3, uRow4, uRow5;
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
  mat.customProgramCacheKey = () => `gzRelic:${pattern}:${grain}`;
  return mat;
}

/** One material per slot for an artifact (slots it doesn't use get plain gold). */
export function relicMaterials(kind: ArtifactKind): THREE.MeshPhongMaterial[] {
  const specs = SPECS[kind];
  return Array.from({ length: SLOT_COUNT }, (_, i) => relicMaterial(specs[i] ?? GOLD));
}
