"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { rng } from "@/lib/random";
import { ATMO } from "./air";
import { rig } from "./rig";
import { oculusBoost } from "./hall";
import { WIND } from "./wind";

const BOX = new THREE.Vector3(56, 18, 56);

const vertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform vec3 uCamera;
  uniform vec3 uBox;
  uniform vec3 uWind;
  uniform float uSize;
  uniform vec3 uLightDir;
  uniform float uGlow;
  varying float vAlpha;
  void main() {
    // Grains live in a box that travels with the camera and wraps around it,
    // so a few hundred points fill the whole journey.
    vec3 p = position + uWind * uTime * (0.6 + aSeed * 0.8);
    p.y += sin(uTime * 0.7 + aSeed * 20.0) * 0.35;
    p = mod(p - uCamera + uBox * 0.5, uBox) - uBox * 0.5 + uCamera;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    // Fade near the lens and toward the box edge.
    vAlpha = smoothstep(0.8, 3.0, dist) * (1.0 - smoothstep(14.0, 27.0, dist));
    // Forward scattering: grains between the eye and the low sun (or the moon) blaze.
    float mu = dot(normalize(p - cameraPosition), uLightDir);
    float g = 0.7;
    float phase = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * mu, 1e-4), 1.5);
    vAlpha *= 1.0 + uGlow * phase * 0.25;
    gl_PointSize = uSize * (0.5 + aSeed) / max(dist, 0.5);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d) * vAlpha * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

const NIGHT_SAND = new THREE.Color("#c8b48c");
const EMBER = new THREE.Color("#ffb060");
const DAWN_SAND = new THREE.Color("#ffd6a0");

/** Drifting grains: blown sand outside, lamp-lit dust motes inside, gold at dawn. */
export function Dust({ count, dpr }: { count: number; dpr: number }) {
  const { geometry, material } = useMemo(() => {
    const rand = rng(33);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([(rand() - 0.5) * BOX.x, rand() * BOX.y * 0.8, (rand() - 0.5) * BOX.z], i * 3);
      seed[i] = rand();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCamera: { value: new THREE.Vector3() },
        uBox: { value: BOX },
        uWind: { value: new THREE.Vector3(...WIND) },
        uSize: { value: 26 * dpr },
        uColor: { value: NIGHT_SAND.clone() },
        uOpacity: { value: 0.5 },
        uLightDir: { value: ATMO.gzLightDir.value },
        uGlow: { value: 0 },
      },
    });
    return { geometry, material };
  }, [count, dpr]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ camera }) => {
    const u = material.uniforms;
    u.uTime.value = rig.still ? 0 : rig.time;
    (u.uCamera.value as THREE.Vector3).copy(camera.position);
    // Wind outside; still air in the temple.
    const calm = rig.inside;
    (u.uWind.value as THREE.Vector3).set(WIND[0] * (1 - calm) + 0.08, WIND[1] + 0.1 * calm, WIND[2] * (1 - calm));
    (u.uColor.value as THREE.Color).copy(NIGHT_SAND).lerp(EMBER, calm).lerp(DAWN_SAND, rig.dawn);
    // Motes thicken in the oculus light while the camera is among the rounds.
    u.uOpacity.value = (0.42 + calm * 0.35) * (1 + (oculusBoost(rig.progress) - 1) * calm);
    u.uGlow.value = (0.6 * (1 - rig.dawn) + 2.4 * rig.dawn) * (1 - calm);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
