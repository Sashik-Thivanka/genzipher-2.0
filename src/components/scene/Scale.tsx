"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Materials } from "./materials";
import { featherTexture } from "./textures";
import { rig } from "./rig";
import { SCALE, smooth } from "./layout";

const BEAM_Y = 8.6;
const ARM = 3.5;
const DROP = 3.5;

const lightVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const lightFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    // Fades at the floor and the oculus; slow vertical streaks of dust.
    float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    float streak = 0.75 + 0.25 * sin(vUv.x * 40.0 + uTime * 0.4) * sin(vUv.x * 17.0 - uTime * 0.25);
    float a = fade * streak * uStrength * 0.16;
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.48) * a, a);
  }
`;

/**
 * The scale of Ma'at under the oculus: a heart against a feather. The heart
 * outweighs the feather until the visitor reaches the prizes chapter, where
 * the beam settles level: the work has been weighed and found true.
 */
export function Scale({ materials: m }: { materials: Materials }) {
  const beam = useRef<THREE.Group>(null);
  const panL = useRef<THREE.Group>(null);
  const panR = useRef<THREE.Group>(null);
  const feather = useRef<THREE.Mesh>(null);

  const featherMat = useMemo(() => {
    const map = featherTexture();
    // Unlit: the feather of truth glows a little in the gloom.
    return new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, color: "#f2e6c8" });
  }, []);
  const shaftMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: lightVertex,
        fragmentShader: lightFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
      }),
    [],
  );
  useEffect(
    () => () => {
      featherMat.map?.dispose();
      featherMat.dispose();
      shaftMat.dispose();
    },
    [featherMat, shaftMat],
  );

  useFrame(({ camera }) => {
    const balance = smooth(4.3, 5.0, rig.progress);
    const tilt = -0.16 * (1 - balance) + Math.sin(rig.time * 0.7) * 0.012 * (rig.still ? 0 : 1);
    if (beam.current) beam.current.rotation.z = tilt;
    // Pans hang plumb whatever the beam does.
    if (panL.current) panL.current.rotation.z = -tilt;
    if (panR.current) panR.current.rotation.z = -tilt;
    // The feather turns to face the visitor (around its own upright axis).
    if (feather.current) {
      const w = feather.current.getWorldPosition(_v);
      feather.current.rotation.y = Math.atan2(camera.position.x - w.x, camera.position.z - w.z);
    }
    shaftMat.uniforms.uTime.value = rig.time;
    shaftMat.uniforms.uStrength.value = rig.inside;
  });

  const pan = (
    <>
      <mesh position={[0, -DROP / 2, 0]} material={m.gold}>
        <cylinderGeometry args={[0.03, 0.03, DROP, 5]} />
      </mesh>
      <mesh position={[0, -DROP, 0]} material={m.gold}>
        <cylinderGeometry args={[1.05, 0.72, 0.18, 20]} />
      </mesh>
    </>
  );

  return (
    <group position={[SCALE.x, 0, SCALE.z]}>
      {/* Plinth and pole */}
      <mesh position={[0, 0.6, 0]} material={m.stone}>
        <boxGeometry args={[3.2, 1.2, 3.2]} />
      </mesh>
      <mesh position={[0, 1.24, 0]} material={m.gold}>
        <boxGeometry args={[3.34, 0.12, 3.34]} />
      </mesh>
      <mesh position={[0, 1.2 + (BEAM_Y - 1.2) / 2, 0]} material={m.gold}>
        <cylinderGeometry args={[0.15, 0.22, BEAM_Y - 1.2, 12]} />
      </mesh>
      <mesh position={[0, BEAM_Y + 0.55, 0]} material={m.gold}>
        <coneGeometry args={[0.32, 0.9, 4]} />
      </mesh>

      <group ref={beam} position={[0, BEAM_Y, 0]}>
        <mesh material={m.gold}>
          <boxGeometry args={[ARM * 2 + 0.3, 0.2, 0.28]} />
        </mesh>
        <group ref={panL} position={[-ARM, 0, 0]}>
          {pan}
          {/* The heart (ib), a carnelian jar-shaped vessel. */}
          <mesh position={[0, -DROP + 0.52, 0]} scale={[1, 1.18, 1]} material={m.carnelian}>
            <icosahedronGeometry args={[0.42, 1]} />
          </mesh>
        </group>
        <group ref={panR} position={[ARM, 0, 0]}>
          {pan}
          <mesh ref={feather} position={[0, -DROP + 1.08, 0]} material={featherMat}>
            <planeGeometry args={[0.5, 2.0]} />
          </mesh>
        </group>
      </group>

      {/* Light falling through the oculus. */}
      <mesh position={[0, 8.6, 0]} material={shaftMat}>
        <cylinderGeometry args={[3.0, 4.4, 17.2, 28, 1, true]} />
      </mesh>
    </group>
  );
}

const _v = new THREE.Vector3();
