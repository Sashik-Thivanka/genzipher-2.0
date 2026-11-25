"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/random";
import { rig } from "./rig";

/** Night and dawn palettes. The horizon colour doubles as the fog colour. */
export const SKY = {
  nightTop: new THREE.Color("#030817"),
  nightHorizon: new THREE.Color("#16295a"),
  dawnTop: new THREE.Color("#2e2a5c"),
  dawnHorizon: new THREE.Color("#e7975a"),
};

export const SUN_DIR = new THREE.Vector3(-0.04, 0.16, -1).normalize();
const _sun = new THREE.Vector3();

/** Placed to sit in the hero shot's sky, above and left of the temple. */
export const MOON_DIR = new THREE.Vector3(-0.374, 0.292, -0.88).normalize();
/** The key light at night: a cheat from front-left so faces toward the visitor read. */
export const NIGHT_KEY_DIR = new THREE.Vector3(-0.55, 0.55, 0.62).normalize();

const domeVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
  }
`;

const domeFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform float uDawn;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y, -0.2, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.62, h), 0.55));
    // Sun glow at dawn: a wide warm bloom and a tight core.
    float s = max(dot(normalize(vDir), uSunDir), 0.0);
    col += vec3(1.0, 0.62, 0.32) * (pow(s, 6.0) * 0.55 + pow(s, 90.0) * 0.9) * uDawn;
    // A pale band hugging the horizon.
    col += vec3(0.08, 0.1, 0.16) * exp(-abs(h) * 26.0) * (1.0 - uDawn * 0.5);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const starVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uSize;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
    gl_PointSize = uSize * (0.6 + aSeed * 0.9);
  }
`;

const starFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.96, 0.88), a * vTwinkle * uOpacity);
  }
`;

type Props = { stars: number; dpr: number; glow: THREE.Texture };

/** Sky dome, stars, the moon and the rising sun. All drawn at infinity, none of it fogged. */
export function Sky({ stars, dpr, glow }: Props) {
  const dome = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: domeVertex,
        fragmentShader: domeFragment,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: SKY.nightTop.clone() },
          uHorizon: { value: SKY.nightHorizon.clone() },
          uSunDir: { value: SUN_DIR },
          uDawn: { value: 0 },
        },
      }),
    [],
  );

  const starField = useMemo(() => {
    const rand = rng(21);
    const pos = new Float32Array(stars * 3);
    const seed = new Float32Array(stars);
    for (let i = 0; i < stars; i++) {
      // Upper hemisphere, denser near the zenith.
      const y = Math.pow(rand(), 0.7) * 0.98 + 0.02;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900], i * 3);
      seed[i] = rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: starVertex,
      fragmentShader: starFragment,
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uSize: { value: 2.2 * dpr }, uOpacity: { value: 1 } },
    });
    return { g, mat };
  }, [stars, dpr]);

  const moonMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f4ead2", fog: false, transparent: true }), []);
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glow,
        color: "#c9d6ff",
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    [glow],
  );
  // Untone-mapped so the disc is the brightest thing in the sky, not a grey coin on its own glow.
  const sunMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#fff6e4", fog: false, transparent: true, toneMapped: false }),
    [],
  );
  const sunHaloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glow,
        color: "#ffb470",
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    [glow],
  );

  const domeMesh = useRef<THREE.Mesh>(null);
  const starPoints = useRef<THREE.Points>(null);
  const moon = useRef<THREE.Group>(null);
  const sun = useRef<THREE.Group>(null);

  useEffect(
    () => () => {
      dome.dispose();
      starField.g.dispose();
      starField.mat.dispose();
      [moonMat, haloMat, sunMat, sunHaloMat].forEach((mm) => mm.dispose());
    },
    [dome, starField, moonMat, haloMat, sunMat, sunHaloMat],
  );

  useFrame(({ camera }) => {
    const { dawn, time } = rig;
    const u = dome.uniforms;
    (u.uTop.value as THREE.Color).copy(SKY.nightTop).lerp(SKY.dawnTop, dawn);
    (u.uHorizon.value as THREE.Color).copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn);
    u.uDawn.value = dawn;

    // The sky is centred on the camera, so the horizon never drifts as it travels.
    domeMesh.current?.position.copy(camera.position);
    starPoints.current?.position.copy(camera.position);
    starField.mat.uniforms.uTime.value = time;
    starField.mat.uniforms.uOpacity.value = 1 - Math.min(1, dawn * 1.4);

    // Moon and sun ride with the camera so they stay at infinity.
    if (moon.current) {
      moon.current.position.copy(camera.position).addScaledVector(MOON_DIR, 800);
      moon.current.lookAt(camera.position);
      moonMat.opacity = 1 - dawn;
      haloMat.opacity = 0.42 * (1 - dawn);
      moon.current.visible = dawn < 0.99;
    }
    if (sun.current) {
      // The sun climbs from below the horizon as dawn breaks.
      const rise = -0.08 + dawn * 0.4;
      sun.current.position.copy(camera.position).add(_sun.set(SUN_DIR.x * 800, rise * 800, -800));
      sun.current.lookAt(camera.position);
      sunMat.opacity = Math.min(1, dawn * 1.6);
      sunHaloMat.opacity = 0.9 * dawn;
      sun.current.visible = dawn > 0.01;
    }
  });

  return (
    <group>
      <mesh ref={domeMesh} material={dome} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1000, 32, 16]} />
      </mesh>
      <points ref={starPoints} geometry={starField.g} material={starField.mat} renderOrder={-9} frustumCulled={false} />
      <group ref={moon} renderOrder={-8}>
        <mesh material={haloMat}>
          <planeGeometry args={[150, 150]} />
        </mesh>
        <mesh material={moonMat}>
          <circleGeometry args={[19, 48]} />
        </mesh>
      </group>
      <group ref={sun} renderOrder={-8}>
        <mesh material={sunHaloMat}>
          <planeGeometry args={[420, 420]} />
        </mesh>
        <mesh material={sunMat}>
          <circleGeometry args={[26, 48]} />
        </mesh>
      </group>
    </group>
  );
}
