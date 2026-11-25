import * as THREE from "three";

/**
 * Aerial perspective for every lit material, replacing three's fog chunks:
 *
 * - chromatic extinction: distance tints toward the sky, blue first;
 * - forward scattering: haze glows toward the light (Henyey–Greenstein), so
 *   the air around a low sun or the moon blazes and backlit dust reads;
 * - a low mist layer (exponential in height) that pools in dune hollows and
 *   over the river.
 *
 * The approach and the optical-depth / phase functions are adapted from
 * Athenaion by Leon Lin (MIT, see THIRD_PARTY_NOTICES.md), cut down to one
 * haze layer plus mist and no extra textures: a few exponentials per pixel.
 *
 * Uniform objects are shared by reference: patchAtmosphere() injects them
 * into each material, so changing ATMO.x.value updates every material.
 */
export const ATMO = {
  /** Unit vector toward the light that scatters (moon at night, sun at dawn). */
  gzLightDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  gzLightColor: { value: new THREE.Color(1, 1, 1) },
  /** x density at base height (1/m), y scale height (m), z base height (m). */
  gzHaze: { value: new THREE.Vector3(0.0016, 140, 0) },
  gzHazeColor: { value: new THREE.Color() },
  /** Per-channel extinction weights: blue fades first. */
  gzExtinction: { value: new THREE.Vector3(0.75, 0.9, 1.15) },
  /** Low mist: x density, y scale height, z base height. */
  gzMist: { value: new THREE.Vector3(0, 5, -1.5) },
  gzMistColor: { value: new THREE.Color() },
  /** x Mie anisotropy g, y glow strength in haze, z glow strength in mist. */
  gzMie: { value: new THREE.Vector3(0.75, 0.5, 0.7) },
};

const GLSL = /* glsl */ `
uniform vec3 gzLightDir;
uniform vec3 gzLightColor;
uniform vec3 gzHaze;
uniform vec3 gzHazeColor;
uniform vec3 gzExtinction;
uniform vec3 gzMist;
uniform vec3 gzMistColor;
uniform vec3 gzMie;

// Optical depth of an exponential height-density layer along a ray.
float gzOD(float y0, float dy, float dist, float dens, float H, float h0) {
  float a = dens * exp(clamp(-(y0 - h0) / H, -60.0, 60.0));
  float k = dy * dist / H;
  float f = abs(k) > 1e-3 ? (1.0 - exp(-clamp(k, -60.0, 60.0))) / k : 1.0 - 0.5 * k;
  return a * dist * f;
}
float gzHG(float mu, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5));
}
vec3 gzAtmo(vec3 col, vec3 wp) {
  vec3 V = wp - cameraPosition;
  float dist = length(V);
  vec3 dir = V / max(dist, 1e-4);
  float mu = dot(dir, gzLightDir);
  float phase = gzHG(mu, gzMie.x) * 4.0 * 3.14159265;
  vec3 TH = exp(-gzOD(cameraPosition.y, dir.y, dist, gzHaze.x, gzHaze.y, gzHaze.z) * gzExtinction);
  col = col * TH + (gzHazeColor + gzLightColor * gzMie.y * phase * 0.25) * (1.0 - TH);
  float TM = exp(-gzOD(cameraPosition.y, dir.y, dist, gzMist.x, gzMist.y, gzMist.z));
  col = col * TM + (gzMistColor + gzLightColor * gzMie.z * phase * 0.2) * (1.0 - TM);
  return col;
}
`;

const FOG_PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vGzAtmoWorld;
#endif
`;
const FOG_VERTEX = /* glsl */ `
#ifdef USE_FOG
  {
    vec4 gzWP = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      gzWP = batchingMatrix * gzWP;
    #endif
    #ifdef USE_INSTANCING
      gzWP = instanceMatrix * gzWP;
    #endif
    vGzAtmoWorld = (modelMatrix * gzWP).xyz;
  }
#endif
`;
const FOG_PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vGzAtmoWorld;
  ${GLSL}
#endif
`;
const FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = gzAtmo(gl_FragColor.rgb, vGzAtmoWorld);
#endif
`;

let installed = false;
/** Swap three's fog chunks for the atmosphere. Call before any material compiles. */
export function installAtmosphere() {
  if (installed) return;
  THREE.ShaderChunk.fog_pars_vertex = FOG_PARS_VERTEX;
  THREE.ShaderChunk.fog_vertex = FOG_VERTEX;
  THREE.ShaderChunk.fog_pars_fragment = FOG_PARS_FRAGMENT;
  THREE.ShaderChunk.fog_fragment = FOG_FRAGMENT;
  installed = true;
}

const PATCHED = Symbol("gzAtmo");

/**
 * Give every fogged built-in material in the scene the shared atmosphere
 * uniforms. Keeps each material's own program cache key, so materials with
 * different shader patches never share a program.
 */
export function patchAtmosphere(scene: THREE.Scene) {
  scene.traverse((obj) => {
    const mats = (obj as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      const mat = m as THREE.Material & { fog?: boolean; [PATCHED]?: true };
      if (!mat.fog || mat[PATCHED] || (mat as THREE.ShaderMaterial).isShaderMaterial) continue;
      const before = mat.onBeforeCompile.bind(mat);
      const key = mat.customProgramCacheKey();
      mat.onBeforeCompile = (shader, renderer) => {
        before(shader, renderer);
        Object.assign(shader.uniforms, ATMO);
      };
      mat.customProgramCacheKey = () => `${key}|gzAtmo`;
      mat[PATCHED] = true;
    }
  });
}

/**
 * Sun colour for an elevation (degrees): warmer and dimmer near the horizon,
 * from relative air mass (Kasten–Young) and per-channel extinction. Adapted
 * from Athenaion (MIT), with optical depths re-tuned for an Egyptian dawn.
 */
export function sunColorForElevation(elevationDeg: number, out = new THREE.Color()) {
  const e = Math.max(0.5, elevationDeg);
  const s = Math.sin((e * Math.PI) / 180);
  const airMass = Math.min(6, 1 / (s + 0.50572 * Math.pow(e + 6.07995, -1.6364)));
  const k = [0.02, 0.12, 0.3];
  const c = k.map((ki) => Math.exp(-ki * (airMass - 1)));
  const max = Math.max(...c);
  return out.setRGB(c[0] / max, c[1] / max, c[2] / max);
}
