"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { merge } from "./geometry";
import { BRAZIERS, GATE_Z, SCALE, smooth, TORCHES } from "./layout";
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
  void main() {
    vUv = uv;
    vLit = aLit;
    vFlicker = 0.82 + 0.18 * sin(uTime * (9.0 + aSeed * 5.0) + aSeed * 31.0) * sin(uTime * 3.1 + aSeed * 7.0);
    // Billboard: offset the quad in view space so it always faces the camera.
    vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    centre.xy += position.xy * uQuad * aSize * (0.35 + 0.65 * aLit) * vFlicker;
    gl_Position = projectionMatrix * centre;
  }
`;

const flameFragment = /* glsl */ `
  varying vec2 vUv;
  varying float vLit;
  varying float vFlicker;
  void main() {
    // A teardrop: wide at the base, licking upward.
    vec2 p = vUv - vec2(0.5, 0.32);
    p.x *= 1.0 + p.y * 1.6;
    float d = length(p * vec2(1.0, 0.62));
    float core = smoothstep(0.22, 0.0, d);
    float body = smoothstep(0.5, 0.05, d);
    vec3 col = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.88, 0.6), core);
    float a = (body * 0.85 + core * 1.3) * vLit * vFlicker;
    gl_FragColor = vec4(col * a, a);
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
 * Fire. Every flame is a flickering billboard with a soft halo (two draw
 * calls for all of them). Real point lights are expensive, so a small pool
 * follows the camera to the nearest interior torches, fading far ones out
 * before handing a light on so nothing pops. One more light does double duty:
 * outside it is the braziers washing the pylon in firelight; inside it falls
 * through the oculus onto the scale. Gate torches ignite as you reach them.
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
      uniforms: { uTime: { value: 0 }, uQuad: { value: new THREE.Vector2(0.9, 1.45) } },
    });
    const halo = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: haloFragment,
      uniforms: { uTime: flame.uniforms.uTime, uQuad: { value: new THREE.Vector2(5.5, 5.5) } },
    });
    return { g, flame, halo };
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
      const v = smooth(gz + 26, gz + 10, cz);
      lit.setX(g * 2, v);
      lit.setX(g * 2 + 1, v);
    });
    lit.needsUpdate = true;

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
