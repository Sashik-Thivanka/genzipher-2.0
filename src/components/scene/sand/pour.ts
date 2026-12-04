import * as THREE from "three";
import { rng } from "@/lib/random";

/**
 * Sand sliding off a rising pillar: grains spill from the shaft's top edges
 * and fall to the floor on a loop, and a low plume puffs out round its foot.
 * Strength (uOn) follows how fast the pillar is moving; at rest, nothing.
 * Coordinates: the pillar's foot centre on the floor.
 */
const vertex = /* glsl */ `
  attribute vec3 aStart;
  attribute vec2 aSeed;
  uniform float uTop;
  uniform float uOn;
  uniform float uTime;
  uniform float uSize;
  uniform vec3 uColor;
  varying vec3 vColor;
  varying float vAlpha;
  float gzFract(float v) { return v - floor(v); }
  void main() {
    float seed = aSeed.x;
    float g = gzFract(uTime * (0.55 + 0.3 * seed) + seed * 7.3);
    vec3 p;
    if (aSeed.y < 0.5) {
      // Spill: from the top edge, out a little and down to the floor.
      vec3 out2 = normalize(vec3(aStart.x, 0.0, aStart.z) + 1e-4);
      p = vec3(aStart.x, uTop * (1.0 - g * g), aStart.z) + out2 * (0.05 + 0.25 * g * gzFract(seed * 3.1));
      vAlpha = uOn * (1.0 - smoothstep(0.85, 1.0, g));
    } else {
      // Plume: out from the foot and up, thinning as it spreads.
      vec3 out2 = normalize(vec3(aStart.x, 0.0, aStart.z) + 1e-4);
      p = aStart + out2 * (0.9 * g) + vec3(0.0, 0.7 * g * (0.4 + gzFract(seed * 5.7)), 0.0);
      vAlpha = uOn * 0.5 * (1.0 - g);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    vColor = uColor * (0.6 + 0.4 * gzFract(seed * 9.1));
    gl_PointSize = vAlpha > 0.001 ? uSize * (0.6 + 0.9 * gzFract(seed * 4.7)) * (aSeed.y > 0.5 ? 2.5 : 1.0) / max(dist, 0.5) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (vAlpha <= 0.001 || r > 0.5) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.2, r));
    #include <colorspace_fragment>
  }
`;

export type PourUniforms = { uTop: { value: number }; uOn: { value: number }; uTime: { value: number }; uSize: { value: number } };

export function createPourMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial & { uniforms: PourUniforms } {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    uniforms: { uTop: { value: 0 }, uOn: { value: 0 }, uTime: { value: 0 }, uSize: { value: 30 }, uColor: { value: new THREE.Color(color) } },
  }) as THREE.ShaderMaterial & { uniforms: PourUniforms };
}

/** Grains for one square shaft `half` metres from centre to face: spill along its top edges, plume round its foot. */
export function pourGeometry(half: number, count: number, seed: number): THREE.BufferGeometry {
  const rand = rng(seed);
  const start = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const plume = i % 3 === 0;
    // A point on the square's perimeter.
    const side = Math.floor(rand() * 4);
    const t = rand() * 2 - 1;
    const r = half + (plume ? 0.05 : 0.01);
    const [x, z] = side === 0 ? [t * r, r] : side === 1 ? [r, t * r] : side === 2 ? [t * r, -r] : [-r, t * r];
    start.set([x, plume ? 0.05 : 0, z], i * 3);
    seeds.set([rand(), plume ? 1 : 0], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(start, 3));
  g.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 2));
  return g;
}
