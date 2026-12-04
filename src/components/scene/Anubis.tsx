"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { ANUBIS_EYES } from "./geometry";
import { ANUBIS } from "./layout";
import type { Materials } from "./materials";
import { rig } from "./rig";
import type { Statues } from "./statues";
import { eyeGlint } from "./balance";

type Props = { materials: Materials; /** The sculpted statue (statues.ts owns and disposes it). */ geo: Statues["anubis"] };

const glintVertex = /* glsl */ `
  uniform float uGlint;
  uniform float uSize;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uGlint > 0.001 ? uSize * uGlint / max(-mv.z, 1.0) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;
const glintFragment = /* glsl */ `
  uniform float uGlint;
  void main() {
    // A small four-pointed star: a hot core and two thin flares.
    vec2 d = abs(gl_PointCoord - 0.5) * 2.0;
    float core = smoothstep(0.35, 0.0, length(d));
    float flare = smoothstep(0.08, 0.0, min(d.x, d.y)) * (1.0 - max(d.x, d.y));
    float a = (core + flare * 0.7) * uGlint;
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * a, a);
  }
`;

/**
 * Anubis in the Hall of Ma'at: the jackal recumbent on his shrine, standing
 * in the shaft of light from the oculus where the hearts were weighed. Three
 * draw calls: dark stone, gilding and the carved chest; his inlaid eyes
 * catch the light as the camera faces him (eyeGlint), one more.
 */
export function Anubis({ materials: m, geo }: Props) {
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);
  const glint = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ANUBIS_EYES.flat()), 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: glintVertex,
      fragmentShader: glintFragment,
      uniforms: { uGlint: { value: 0 }, uSize: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { g, mat };
  }, []);
  useEffect(
    () => () => {
      glint.g.dispose();
      glint.mat.dispose();
    },
    [glint],
  );
  useFrame(() => {
    glint.mat.uniforms.uGlint.value = eyeGlint(rig.progress) * rig.inside;
    glint.mat.uniforms.uSize.value = 0.0045 * height * dpr * 40;
  });

  return (
    <group position={[ANUBIS.x, 0, ANUBIS.z]} scale={ANUBIS.scale}>
      <mesh geometry={geo.jackal} material={m.basalt} castShadow receiveShadow />
      <mesh geometry={geo.gold} material={m.gold} castShadow />
      <mesh geometry={geo.chest} material={m.frieze} castShadow receiveShadow />
      <points geometry={glint.g} material={glint.mat} renderOrder={4} />
    </group>
  );
}
