import * as THREE from "three";
import { ATMO } from "./air";
import { LAMP, LAMP_GLSL, LAMP_UNIFORMS_GLSL } from "./lamp";

/**
 * Small shader extensions on three's own Lambert material (so lights, fog
 * and shadows keep working) plus a few bespoke materials. Everything here is
 * a handful of ALU per pixel: detail comes from maths, not textures.
 */

const WORLD_VARYING_VERTEX = [
  "#include <common>",
  "varying vec3 vGzWorld;",
];
const HASH = /* glsl */ `
  float gzHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

/**
 * A photographed texture laid over a surface in world space, as detail: it
 * multiplies the painted colour by the photo divided by its mean colour, so
 * the paint keeps its hue and the photo adds grain, pits and weathering.
 * `scale` is metres per tile; `mix` how strongly it shows close up (it fades
 * to a third of that far away, where tiling would show).
 */
/**
 * Record textures a shader patch binds (in onBeforeCompile, out of the material's own slots), so
 * the warm-up can upload them before the first frame (see upload.ts).
 */
export function patchedTextures(mat: THREE.Material, ...textures: THREE.Texture[]) {
  const list: THREE.Texture[] = (mat.userData.gzTextures ??= []);
  for (const t of textures) if (!list.includes(t)) list.push(t);
}

export type Detail = { map: THREE.Texture; mean: THREE.Color; scale: number; mix: number };

const DETAIL_UNIFORMS_GLSL = /* glsl */ `
  uniform sampler2D uDetail;
  uniform vec3 uDetailMean;
  uniform float uDetailScale;
  uniform float uDetailMix;
  varying vec3 vGzNormalW;
`;

/** Triplanar detail: three projections blended by the world normal. */
const DETAIL_GLSL = /* glsl */ `
  {
    vec3 nw = abs(normalize(vGzNormalW));
    nw = pow(nw, vec3(4.0));
    nw /= (nw.x + nw.y + nw.z);
    vec3 q = vGzWorld / uDetailScale;
    vec3 d = texture2D(uDetail, q.zy).rgb * nw.x + texture2D(uDetail, q.xz).rgb * nw.y + texture2D(uDetail, q.xy).rgb * nw.z;
    float far = 1.0 - 0.66 * smoothstep(25.0, 90.0, length(vGzWorld - cameraPosition));
    diffuseColor.rgb *= mix(vec3(1.0), d / uDetailMean, uDetailMix * far);
  }
`;

function withWorldNormal(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("varying vec3 vGzWorld;", "varying vec3 vGzWorld;\nvarying vec3 vGzNormalW;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vGzNormalW = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
      #else
        vGzNormalW = mat3(modelMatrix) * objectNormal;
      #endif`,
    );
}

function withDetail(shader: THREE.WebGLProgramParametersWithUniforms, detail: Detail) {
  Object.assign(shader.uniforms, {
    uDetail: { value: detail.map },
    uDetailMean: { value: detail.mean },
    uDetailScale: { value: detail.scale },
    uDetailMix: { value: detail.mix },
  });
  withWorldNormal(shader);
  shader.fragmentShader = shader.fragmentShader
    .replace("varying vec3 vGzWorld;", `varying vec3 vGzWorld;\n${DETAIL_UNIFORMS_GLSL}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${DETAIL_GLSL}`);
}

function withWorldPosition(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", WORLD_VARYING_VERTEX.join("\n"))
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vGzWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vGzWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`,
    );
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vGzWorld;\n${HASH}`);
}

/**
 * Desert sand: two sets of wind ripples bent across the dunes (a bump in the
 * lighting, fading with distance so it never shimmers), broad colour drift,
 * and grains that glint at the moon or the sun as the camera moves.
 */
export function createSandMaterial(photo?: { map: THREE.Texture; height: THREE.Texture; mean: THREE.Color }) {
  const uniforms = {
    uGlint: { value: new THREE.Color(0, 0, 0) },
    uSand: { value: photo?.map ?? null },
    uSandH: { value: photo?.height ?? null },
    uSandMean: { value: photo?.mean ?? new THREE.Color(1, 1, 1) },
  };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.defines = photo ? { GZ_SAND_PHOTO: "" } : {};
  if (photo) patchedTextures(mat, photo.map, photo.height);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    withWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uGlint;\nuniform sampler2D uSand;\nuniform sampler2D uSandH;\nuniform vec3 uSandMean;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 gzP = vGzWorld.xz;
        float gzDrift = 0.5 + 0.25 * sin(gzP.x * 0.021 + sin(gzP.y * 0.017) * 2.0) + 0.25 * sin(gzP.y * 0.027 + sin(gzP.x * 0.011) * 1.6);
        diffuseColor.rgb *= 0.86 + 0.24 * gzDrift;
        #ifdef GZ_SAND_PHOTO
        {
          // The photographed sand, 3.2 m a tile close up and a second, larger scale further out to break the repeat.
          float dist = length(vGzWorld - cameraPosition);
          vec3 near = texture2D(uSand, gzP / 3.2).rgb;
          vec3 wide = texture2D(uSand, gzP / 23.0 + 0.37).rgb;
          vec3 photo = mix(near, wide, smoothstep(12.0, 60.0, dist));
          diffuseColor.rgb *= mix(vec3(1.0), photo / uSandMean, 0.8 * (1.0 - 0.6 * smoothstep(40.0, 160.0, dist)));
        }
        #endif`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float dist = length(vGzWorld - cameraPosition);
          // Ripples curve around the dunes: the phase is bent by two slow swirls.
          float warp = sin(gzP.x * 0.043 + sin(gzP.y * 0.031) * 2.0) * 3.4 + sin(gzP.y * 0.057 + gzP.x * 0.011) * 2.2
            + sin(gzP.x * 0.17 + gzP.y * 0.09) * 0.6;
          vec2 dirA = vec2(0.86, 0.51);
          // Ripple strength wanders across the dunes so the pattern never reads as stripes.
          float gzPatch = 0.35 + 0.65 * smoothstep(-0.4, 0.8, sin(gzP.x * 0.013 + gzP.y * 0.021) * sin(gzP.y * 0.017 - gzP.x * 0.009 + 1.3));
          // Asymmetric profile (gentle windward slope, steep lee face) like real wind ripples.
          float ph = dot(gzP, dirA) * 2.3 + warp;
          float a = (cos(ph) + 0.55 * cos(2.0 * ph)) * 0.13 * gzPatch * (1.0 - smoothstep(30.0, 180.0, dist));
          vec2 dirB = vec2(0.55, 0.83);
          float b = cos(dot(gzP, dirB) * 6.8 + warp * 1.7) * 0.07 * gzPatch * (1.0 - smoothstep(8.0, 48.0, dist));
          vec3 bumpW = vec3(dirA.x * a + dirB.x * b, 0.0, dirA.y * a + dirB.y * b);
          #ifdef GZ_SAND_PHOTO
          {
            // Grain relief from the photo's height map, close up only.
            vec2 uv = gzP / 3.2;
            float e = 1.0 / 1024.0;
            float h0 = texture2D(uSandH, uv).r;
            float hx = texture2D(uSandH, uv + vec2(e, 0.0)).r;
            float hz = texture2D(uSandH, uv + vec2(0.0, e)).r;
            float k = 0.9 * (1.0 - smoothstep(6.0, 30.0, dist));
            bumpW += vec3(hx - h0, 0.0, hz - h0) / (e * 3.2) * 0.02 * k;
          }
          #endif
          normal = normalize(normal - (viewMatrix * vec4(bumpW, 0.0)).xyz);
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          float dist = length(vGzWorld - cameraPosition);
          vec2 cell = floor(gzP * 40.0);
          vec3 v = normalize(cameraPosition - vGzWorld);
          float twinkle = gzHash(cell + floor(v.xz * 60.0));
          float g = step(0.9975, gzHash(cell)) * step(0.5, twinkle) * (1.0 - smoothstep(3.0, 26.0, dist));
          outgoingLight += uGlint * g;
        }
        #include <opaque_fragment>`,
      );
  };
  return { mat, uniforms };
}

/**
 * Pyramid stone: 1.4 m courses with staggered joints close up, weathered
 * bands from afar, and the surviving pale casing near the summit.
 */
export function createPyramidMaterial(casingFrom: number) {
  const mat = new THREE.MeshLambertMaterial({ color: "#d3ad74", flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCasing = { value: casingFrom };
    withWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCasing;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float dist = length(vGzWorld - cameraPosition);
          float y = vGzWorld.y;
          float near = 1.0 - smoothstep(140.0, 380.0, dist);
          float row = floor(y / 1.4);
          float c = fract(y / 1.4);
          float joint = smoothstep(0.0, 0.09, c) * smoothstep(1.0, 0.88, c);
          float along = (vGzWorld.x + vGzWorld.z) / 2.6 + gzHash(vec2(row, 3.0));
          float b = fract(along);
          float vjoint = smoothstep(0.0, 0.05, b) * smoothstep(1.0, 0.95, b);
          float tint = 0.86 + 0.26 * gzHash(vec2(row, floor(along)));
          float far = 0.9 + 0.1 * sin(y * 0.31 + sin((vGzWorld.x - vGzWorld.z) * 0.04) * 2.0);
          diffuseColor.rgb *= mix(far, tint * mix(0.58, 1.0, joint * vjoint), near);
          float cap = smoothstep(uCasing - 5.0, uCasing + 2.0, y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.87, 0.72), cap * 0.7);
        }`,
      );
  };
  return mat;
}

/** Reflects the sky gradient, the moon and a glittering path under the rising sun. */
export function createWaterMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uTop: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3(0, 0.2, -1) },
          uMoonDir: { value: new THREE.Vector3(0, 0.3, -1) },
          uDawn: { value: 0 },
        },
      ]),
      ...ATMO,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec3 transformed = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uDawn;
      varying vec3 vWorld;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 v = normalize(vWorld - cameraPosition);
        vec2 p = vWorld.xz;
        float t = uTime;
        // Five wave trains crossing at odd angles: chop, not stripes. Fine waves fade with distance.
        float fine = 1.0 - smoothstep(60.0, 260.0, length(vWorld - cameraPosition));
        vec2 grad = vec2(0.0);
        grad += normalize(vec2(1.0, 0.22)) * 0.025 * cos(dot(p, normalize(vec2(1.0, 0.22))) * 0.21 + t * 0.6);
        grad += normalize(vec2(0.3, 1.0)) * 0.022 * cos(dot(p, normalize(vec2(0.3, 1.0))) * 0.37 - t * 0.8);
        grad += normalize(vec2(-0.7, 0.6)) * 0.019 * cos(dot(p, normalize(vec2(-0.7, 0.6))) * 0.63 + t * 1.1);
        grad += normalize(vec2(0.8, -0.5)) * 0.016 * fine * cos(dot(p, normalize(vec2(0.8, -0.5))) * 1.1 - t * 1.5);
        grad += normalize(vec2(-0.2, -1.0)) * 0.015 * fine * cos(dot(p, normalize(vec2(-0.2, -1.0))) * 1.9 + t * 2.1);
        vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
        vec3 r = reflect(v, n);
        float h = clamp(r.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.6, h), 0.55));
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
        vec3 col = mix(vec3(0.015, 0.04, 0.05), sky, fres);
        col += vec3(1.0, 0.72, 0.42) * pow(max(dot(r, uSunDir), 0.0), 180.0) * 7.0 * uDawn;
        col += vec3(0.75, 0.82, 1.0) * pow(max(dot(r, uMoonDir), 0.0), 380.0) * 2.5 * (1.0 - uDawn);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * The far horizon: two rings of mesa cliffs. Unlit and unfogged; their
 * colour is set per frame so they read as layered silhouettes at night and
 * catch rose light at dawn. `aFar` (0 near ring, 1 far ring) and `aLit`
 * (0 foot, 1 rim) shade each vertex.
 */
export function createHorizonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNear: { value: new THREE.Color() },
      uFar: { value: new THREE.Color() },
      uRim: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      attribute float aFar;
      attribute float aLit;
      varying float vFar;
      varying float vLit;
      void main() {
        vFar = aFar;
        vLit = aLit;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear;
      uniform vec3 uFar;
      uniform vec3 uRim;
      varying float vFar;
      varying float vLit;
      void main() {
        vec3 col = mix(uNear, uFar, vFar);
        col += uRim * pow(vLit, 6.0);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Pennants: streamers that ripple along their length in the wind. Lit by a per-frame tint. */
export function createPennantMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) } }]),
      ...ATMO,
    },
    vertexShader: /* glsl */ `
      attribute float aAlong;
      attribute float aPhase;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      varying float vShade;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        float w = sin(aAlong * 7.0 - uTime * 3.2 + aPhase) * aAlong;
        p.z += w * 0.55;
        p.y += -aAlong * aAlong * 0.6 + sin(aAlong * 4.0 - uTime * 2.1 + aPhase) * 0.12 * aAlong;
        vColor = color;
        vShade = 0.72 + 0.28 * cos(aAlong * 7.0 - uTime * 3.2 + aPhase);
        vec3 transformed = p;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      varying vec3 vColor;
      varying float vShade;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(vColor * uLight * vShade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * A shaft of light: additive, fading at both ends and toward its edges, with
 * slow drifting dust. `uv.y` runs along the beam, `uv.x` across it.
 */
export function createBeamMaterial(color: THREE.ColorRepresentation, strength: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uOn;
      varying vec2 vUv;
      void main() {
        float along = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float across = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float dust = 0.7 + 0.3 * sin(vUv.y * 38.0 - uTime * 0.6 + sin(vUv.x * 9.0) * 2.0);
        float a = along * across * dust * uStrength * uOn;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

/** A soft pool of light on the floor where a beam lands. */
export function createPoolMaterial(color: THREE.ColorRepresentation, strength: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uOn;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.2, length(p)) * uStrength * uOn;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
}

/**
 * Shading for architecture and sculpture:
 *
 * - contact shading (optional): stone darkens toward the ground it stands on
 *   and, indoors, toward the ceiling it carries. A cheap stand-in for ambient
 *   occlusion that keeps the firelit interior in chiaroscuro. Ceiling heights
 *   follow the corridor and hall in layout.ts.
 * - the visitor's lamp: a shader-only light (see lamp.ts) that rakes across
 *   carvings wherever the visitor points.
 */
export function withTempleShading<T extends THREE.Material>(mat: T, opts: { contact: boolean; detail?: Detail }) {
  if (opts.detail) patchedTextures(mat, opts.detail.map);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, LAMP);
    withWorldPosition(shader);
    if (opts.detail) withDetail(shader, opts.detail);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${LAMP_UNIFORMS_GLSL}`);
    if (opts.contact) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 w = vGzWorld;
          float ground = mix(0.5, 1.0, smoothstep(0.0, 2.6, w.y));
          float ceil = w.z < -43.5 && w.z > -110.0 ? 12.4 : (w.z <= -110.0 && w.z > -152.0 ? 17.2 : (w.z <= -152.0 && w.z > -176.0 ? 13.0 : 1e4));
          float roof = mix(0.62, 1.0, smoothstep(0.0, 3.0, ceil - w.y));
          diffuseColor.rgb *= ground * roof;
        }`,
      );
    }
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `${LAMP_GLSL}\n#include <opaque_fragment>`);
  };
  // Contact shading changes the program; the lamp alone does not need a separate key.
  mat.customProgramCacheKey = () => `gzTemple:${opts.contact ? 1 : 0}:${opts.detail ? 1 : 0}`;
  return mat;
}
