"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { merge } from "./geometry";
import type { Materials } from "./materials";
import { rig } from "./rig";
import { GATE_Z, SCALE, smooth, TORCHES } from "./layout";

const flameVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aLit;
  uniform float uTime;
  varying vec2 vUv;
  varying float vLit;
  varying float vFlicker;
  void main() {
    vUv = uv;
    vLit = aLit;
    vFlicker = 0.82 + 0.18 * sin(uTime * (9.0 + aSeed * 5.0) + aSeed * 31.0) * sin(uTime * 3.1 + aSeed * 7.0);
    // Billboard: offset the quad in view space so it always faces the camera.
    vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 size = vec2(0.9, 1.45) * (0.35 + 0.65 * aLit) * vFlicker;
    centre.xy += position.xy * size;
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
    vec3 col = mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.86, 0.55), core);
    float a = (body * 0.85 + core) * vLit * vFlicker;
    gl_FragColor = vec4(col * a, a);
  }
`;

type Props = { materials: Materials; lights: number };

/**
 * Every torch is a flickering flame billboard (all of them in one draw call)
 * on a gilded bowl. Real point lights are expensive, so a small pool of them
 * follows the camera and sits on the nearest torches; far torches fade out
 * before a light leaves them, so the hand-off doesn't pop. Gate torches
 * ignite as the camera reaches their gate.
 */
export function Torches({ materials: m, lights }: Props) {
  const count = TORCHES.length;

  const flames = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.42, 0);
    const seed = new Float32Array(count).map((_, i) => (i * 0.6180339) % 1);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
    g.setAttribute("aLit", new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: flameVertex,
      fragmentShader: flameFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
    });
    return { g, mat };
  }, [count]);

  const bowls = useMemo(
    () =>
      merge(
        TORCHES.map(([x, y, z]) =>
          new THREE.CylinderGeometry(0.34, 0.16, 0.36, 10, 1).translate(x, y - 0.22, z),
        ),
      ),
    [],
  );

  const flameMesh = useRef<THREE.InstancedMesh>(null);
  const pool = useRef<(THREE.PointLight | null)[]>([]);
  const shaft = useRef<THREE.PointLight>(null);
  const order = useMemo(() => TORCHES.map((_, i) => i), []);
  const dist = useMemo(() => new Float32Array(count), [count]);

  useEffect(() => {
    const mesh = flameMesh.current;
    if (!mesh) return;
    const m4 = new THREE.Matrix4();
    TORCHES.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(
    () => () => {
      flames.g.dispose();
      flames.mat.dispose();
      bowls.dispose();
    },
    [flames, bowls],
  );

  useFrame(({ camera }) => {
    const t = rig.time;
    flames.mat.uniforms.uTime.value = t;

    // Gate torches (after the pylon pair) ignite as the camera draws level.
    const lit = flames.g.getAttribute("aLit") as THREE.InstancedBufferAttribute;
    const cz = camera.position.z;
    GATE_Z.forEach((gz, g) => {
      const v = smooth(gz + 26, gz + 10, cz);
      lit.setX(2 + g * 2, v);
      lit.setX(3 + g * 2, v);
    });
    lit.needsUpdate = true;

    // Hand the light pool to the nearest torches.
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
      const flicker = 0.88 + 0.12 * Math.sin(t * 11 + i * 3.7) * Math.sin(t * 4.3 + i);
      light.position.set(x, y + 0.4, z);
      light.intensity = 26 * flicker * lit.getX(i) * smooth(reach * 1.6, reach * 0.7, d);
    });

    // Gold light falling through the oculus onto the scale.
    if (shaft.current) shaft.current.intensity = 160 * rig.inside;
  });

  return (
    <group>
      <instancedMesh
        ref={flameMesh}
        args={[flames.g, flames.mat, count]}
        frustumCulled={false}
        renderOrder={5}
      />
      <mesh geometry={bowls} material={m.gold} />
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
      <pointLight ref={shaft} position={[SCALE.x, 15.5, SCALE.z]} color="#ffd27a" distance={30} decay={1.5} intensity={0} />
    </group>
  );
}
