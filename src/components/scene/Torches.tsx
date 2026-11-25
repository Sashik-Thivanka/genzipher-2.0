"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { merge } from "./geometry";
import { BRAZIERS, GATE_Z, gateIgnition, SCALE, smooth, TORCHES } from "./layout";
import type { Materials } from "./materials";
import { rig } from "./rig";

const flameVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aLit;
  attribute float aSize;
  uniform float uTime;
  uniform vec2 uQuad;
  varying vec2 vUv;
  varying float vLit;
  varying float vFlicker;
  varying float vSeed;
  void main() {
    vUv = uv;
    vLit = aLit;
    vSeed = aSeed;
    vFlicker = 0.82 + 0.18 * sin(uTime * (9.0 + aSeed * 5.0) + aSeed * 31.0) * sin(uTime * 3.1 + aSeed * 7.0);
    // Billboard: offset the quad in view space so it always faces the camera.
    vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    centre.xy += position.xy * uQuad * aSize * (0.35 + 0.65 * aLit) * vFlicker;
    gl_Position = projectionMatrix * centre;
  }
`;

const NOISE = /* glsl */ `
  float gzH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gzN(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gzH(i), gzH(i + vec2(1.0, 0.0)), f.x), mix(gzH(i + vec2(0.0, 1.0)), gzH(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float gzFbm(vec2 p) { return 0.55 * gzN(p) + 0.3 * gzN(p * 2.1 + 3.1) + 0.15 * gzN(p * 4.3 + 7.7); }
`;

/*
 * Turbulent flame, after Athenaion's fire (MIT, see THIRD_PARTY_NOTICES.md):
 * slow noise bends the whole flame, ridged noise tears it into licking
 * tongues, and a black-body ramp runs from a white-hot core to red tips.
 */
const flameFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vLit;
  varying float vFlicker;
  varying float vSeed;
  ${NOISE}
  vec3 fireRamp(float k) {
    vec3 c = mix(vec3(0.6, 0.07, 0.005), vec3(1.0, 0.25, 0.02), smoothstep(0.0, 0.35, k));
    c = mix(c, vec3(1.0, 0.42, 0.05), smoothstep(0.3, 0.7, k));
    c = mix(c, vec3(1.0, 0.74, 0.36), smoothstep(0.66, 0.95, k));
    return mix(c, vec3(1.0, 0.9, 0.7), smoothstep(0.95, 1.0, k));
  }
  void main() {
    float t = uTime * 1.1 + vSeed * 17.0;
    float y = clamp((vUv.y - 0.06) / 0.94, 0.0, 1.0);
    float x = vUv.x - 0.5;
    float n1 = gzFbm(vec2(x * 2.6, y * 1.8 - t * 2.0) + vSeed * 7.1);
    float xx = x - (n1 - 0.5) * 0.42 * y - 0.03 * sin(y * 6.0 - t * 3.0) * y;
    float n2 = gzFbm(vec2(xx * 7.0, y * 4.2 - t * 3.6) + vec2(3.7, vSeed * 5.3));
    float w = 0.4 * pow(max(1.0 - y, 0.0), 0.9) * smoothstep(0.0, 0.1, y);
    float inside = 1.0 - abs(xx) / max(w, 1e-3);
    float ridged = 1.0 - abs(n2 * 2.0 - 1.0);
    float m = inside - (1.0 - ridged) * (0.12 + 0.8 * y) - y * y * 0.3;
    float I = smoothstep(-0.02, 0.2, m) * smoothstep(0.0, 0.05, y);
    float depth = smoothstep(0.05, 0.75, m);
    float temp = clamp(0.2 + 0.72 * depth * (1.0 - 0.75 * y), 0.0, 1.0) * I;
    vec3 col = fireRamp(temp) * mix(1.0, 3.0, pow(temp, 2.2)) * I * vLit * vFlicker;
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Embers: sparks that rise, swirl, shrink and fade above every fire. */
const emberVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute float aSeed;
  attribute float aSize;
  attribute float aLit;
  uniform float uTime;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float rate = 0.45 + 0.5 * fract(aSeed * 7.13);
    float life = fract(uTime * rate + aSeed * 3.7);
    vec3 drift = vec3(sin(aSeed * 31.0 + life * 6.0 + uTime * 1.3), 0.0, cos(aSeed * 17.0 + life * 5.0 - uTime * 1.1)) * 0.3 * aSize * life;
    vec3 c = aBase + vec3(0.0, aSize * (0.4 + 2.8 * life), 0.0) + drift;
    vec4 mv = viewMatrix * vec4(c, 1.0);
    mv.xy += position.xy * 0.045 * aSize * (1.0 - life * 0.6);
    vAlpha = pow(1.0 - life, 1.6) * smoothstep(0.0, 0.08, life) * aLit * (1.0 - smoothstep(30.0, 70.0, -mv.z));
    vUv = uv;
    gl_Position = projectionMatrix * mv;
  }
`;
const emberFragment = /* glsl */ `
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float m = smoothstep(1.0, 0.0, length(vUv - 0.5) * 2.0);
    gl_FragColor = vec4(vec3(1.0, 0.5, 0.12) * m * vAlpha * 2.6, 1.0);
  }
`;

const haloFragment = /* glsl */ `
  varying vec2 vUv;
  varying float vLit;
  varying float vFlicker;
  void main() {
    // The glow a flame throws into smoky air: a wide, soft, warm disc.
    float d = length(vUv - vec2(0.5, 0.45)) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 2.2) * 0.32 * vLit * vFlicker;
    gl_FragColor = vec4(vec3(1.0, 0.52, 0.18) * a, a);
  }
`;

type Props = { materials: Materials; lights: number };

const FIRE = new THREE.Color("#ff8a3a");
const SHAFT = new THREE.Color("#ffd27a");
const BRAZIER_CENTRE = new THREE.Vector3(0, 3.4, BRAZIERS[0][2] + 0.8);
const OCULUS = new THREE.Vector3(SCALE.x, 15.5, SCALE.z);

/**
 * Fire. Every flame is a turbulent billboard with a soft halo, and sparks
 * rise above each fire: three draw calls for all of them. Real point lights
 * are expensive, so a small pool follows the camera to the nearest interior
 * torches, fading far ones out before handing a light on so nothing pops.
 * One more light does double duty: outside it is the braziers washing the
 * pylon in firelight; inside it falls through the oculus onto the scale.
 * Gate torches ignite as you reach them.
 */
export function Torches({ materials: m, lights }: Props) {
  const flames = useMemo(() => [...TORCHES, ...BRAZIERS], []);
  const count = flames.length;

  const shared = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(count).map((_, i) => (i * 0.6180339) % 1), 1));
    g.setAttribute("aLit", new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
    g.setAttribute(
      "aSize",
      new THREE.InstancedBufferAttribute(new Float32Array(count).map((_, i) => (i < TORCHES.length ? 1 : 2.4)), 1),
    );
    const common = {
      vertexShader: flameVertex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    };
    const flame = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: flameFragment,
      uniforms: { uTime: { value: 0 }, uQuad: { value: new THREE.Vector2(1.0, 1.7) } },
    });
    const halo = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: haloFragment,
      uniforms: { uTime: flame.uniforms.uTime, uQuad: { value: new THREE.Vector2(5.5, 5.5) } },
    });
    // Embers: one instanced quad per spark, more above the braziers.
    const sparks: { base: readonly number[]; size: number; flame: number }[] = [];
    [...TORCHES, ...BRAZIERS].forEach((p, i) => {
      const brazier = i >= TORCHES.length;
      for (let k = 0; k < (brazier ? 18 : 6); k++) sparks.push({ base: p, size: brazier ? 2.2 : 1, flame: i });
    });
    const eg = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    eg.index = quad.index;
    eg.setAttribute("position", quad.attributes.position);
    eg.setAttribute("uv", quad.attributes.uv);
    eg.setAttribute("aBase", new THREE.InstancedBufferAttribute(new Float32Array(sparks.flatMap((s) => [...s.base])), 3));
    eg.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(sparks.map((_, i) => (i * 0.7548777) % 1)), 1));
    eg.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(sparks.map((s) => s.size)), 1));
    eg.setAttribute("aLit", new THREE.InstancedBufferAttribute(new Float32Array(sparks.length).fill(1), 1));
    eg.instanceCount = sparks.length;
    const ember = new THREE.ShaderMaterial({
      vertexShader: emberVertex,
      fragmentShader: emberFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: flame.uniforms.uTime },
    });
    const sparkFlame = sparks.map((s) => s.flame);
    return { g, flame, halo, eg, ember, sparkFlame };
  }, [count]);

  const metal = useMemo(
    () =>
      merge([
        ...TORCHES.map(([x, y, z]) => new THREE.CylinderGeometry(0.34, 0.16, 0.36, 10, 1).translate(x, y - 0.22, z)),
        ...BRAZIERS.flatMap(([x, y, z]) => [
          new THREE.CylinderGeometry(0.85, 0.4, 0.6, 14, 1).translate(x, y - 0.3, z),
          new THREE.CylinderGeometry(0.12, 0.22, y - 0.55, 8, 1).translate(x, (y - 0.55) / 2, z),
          new THREE.CylinderGeometry(0.6, 0.7, 0.18, 12, 1).translate(x, 0.09, z),
        ]),
      ]),
    [],
  );

  const flameMesh = useRef<THREE.InstancedMesh>(null);
  const haloMesh = useRef<THREE.InstancedMesh>(null);
  const pool = useRef<(THREE.PointLight | null)[]>([]);
  const special = useRef<THREE.PointLight>(null);
  const order = useMemo(() => TORCHES.map((_, i) => i), []);
  const dist = useMemo(() => new Float32Array(TORCHES.length), []);

  useEffect(() => {
    const m4 = new THREE.Matrix4();
    for (const mesh of [flameMesh.current, haloMesh.current]) {
      if (!mesh) continue;
      flames.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m4.makeTranslation(x, y, z)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [flames]);

  useEffect(
    () => () => {
      shared.g.dispose();
      shared.flame.dispose();
      shared.halo.dispose();
      shared.eg.dispose();
      shared.ember.dispose();
      metal.dispose();
    },
    [shared, metal],
  );

  useFrame(({ camera }) => {
    const t = rig.time;
    shared.flame.uniforms.uTime.value = t;

    const lit = shared.g.getAttribute("aLit") as THREE.InstancedBufferAttribute;
    const cz = camera.position.z;
    GATE_Z.forEach((gz, g) => {
      const v = gateIgnition(gz, cz);
      lit.setX(g * 2, v);
      lit.setX(g * 2 + 1, v);
    });
    lit.needsUpdate = true;
    // Sparks follow their fire: none above an unlit gate torch.
    const sparkLit = shared.eg.getAttribute("aLit") as THREE.InstancedBufferAttribute;
    shared.sparkFlame.forEach((f, i) => sparkLit.setX(i, lit.getX(f)));
    sparkLit.needsUpdate = true;

    // Hand the light pool to the nearest interior torches.
    const cp = camera.position;
    TORCHES.forEach(([x, y, z], i) => {
      dist[i] = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2;
    });
    order.sort((a, b) => dist[a] - dist[b]);
    const reach = 26;
    pool.current.forEach((light, k) => {
      if (!light) return;
      const i = order[k];
      const [x, y, z] = TORCHES[i];
      const d = Math.sqrt(dist[i]);
      const flicker = 0.85 + 0.15 * Math.sin(t * 11 + i * 3.7) * Math.sin(t * 4.3 + i);
      light.position.set(x, y + 0.4, z);
      light.intensity = 34 * flicker * lit.getX(i) * smooth(reach * 1.6, reach * 0.7, d) * (0.25 + 0.75 * rig.inside);
    });

    // Outside: the braziers. Inside: the oculus over the scale.
    const s = special.current;
    if (s) {
      const k = rig.inside;
      s.position.copy(BRAZIER_CENTRE).lerp(OCULUS, k);
      s.color.copy(FIRE).lerp(SHAFT, k);
      s.distance = 60 - 30 * k;
      const fire = 0.86 + 0.14 * Math.sin(t * 9.3) * Math.sin(t * 3.7 + 1.3);
      s.intensity = (1 - k) * 220 * fire + k * 170;
    }
  });

  return (
    <group>
      <instancedMesh ref={haloMesh} args={[shared.g, shared.halo, count]} frustumCulled={false} renderOrder={4} />
      <instancedMesh ref={flameMesh} args={[shared.g, shared.flame, count]} frustumCulled={false} renderOrder={5} />
      <mesh geometry={shared.eg} material={shared.ember} frustumCulled={false} renderOrder={6} />
      <mesh geometry={metal} material={m.gold} castShadow />
      {Array.from({ length: lights }, (_, k) => (
        <pointLight
          key={k}
          ref={(l) => {
            pool.current[k] = l;
          }}
          color="#ff9a45"
          distance={26}
          decay={1.7}
          intensity={0}
        />
      ))}
      <pointLight ref={special} color="#ff8a3a" distance={60} decay={1.5} intensity={0} />
    </group>
  );
}
