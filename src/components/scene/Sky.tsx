"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/random";
import { rig } from "./rig";

/** Night and dawn palettes. The horizon colour doubles as the fog colour. */
export const SKY = {
  nightTop: new THREE.Color("#08080a"),
  nightHorizon: new THREE.Color("#2b2b30"),
  dawnTop: new THREE.Color("#38322f"),
  dawnHorizon: new THREE.Color("#d9a56c"),
};

/** Where the sun sits at full dawn; it climbs to here from below the horizon. */
export const SUN_DIR = new THREE.Vector3(-0.04, 0.32, -1).normalize();
/** The sun's direction for a given dawn (0 → 1): it rises out of the horizon between the pyramids. */
export function sunDirAt(dawn: number, out = new THREE.Vector3()) {
  // Between the two great pyramids, right of the finale's centred heading.
  return out.set(0.34, -0.08 + dawn * 0.4, -1).normalize();
}

/**
 * The moon sits in the hero shot's sky, above and left of the temple, and is
 * also the night's key light: the scene is backlit, with long shadows
 * reaching toward the visitor and fire warming the faces in front.
 */
const _sun = new THREE.Vector3();

export const MOON_DIR = new THREE.Vector3(-0.374, 0.292, -0.88).normalize();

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
  uniform sampler2D uSky;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.2, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.62, h), 0.55));
    float s = max(dot(d, uSunDir), 0.0);
    // Sun glow at dawn: a wide warm bloom and a tight core.
    col += vec3(1.0, 0.74, 0.46) * (pow(s, 6.0) * 0.55 + pow(s, 90.0) * 0.9) * uDawn;
    // A pale band hugging the horizon.
    col += vec3(0.1, 0.095, 0.09) * exp(-abs(h) * 26.0) * (1.0 - uDawn * 0.5);

    // Milky Way (R) cut by its dust lane (B); cirrus (G) near the horizon.
    vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec4 tex = texture2D(uSky, uv);
    float night = 1.0 - uDawn;
    col += vec3(0.6, 0.59, 0.57) * tex.r * (1.0 - tex.b * 0.9) * 0.36 * night * smoothstep(-0.02, 0.3, d.y);
    vec3 cloudNight = mix(uHorizon, uTop, 0.35) * 1.25;
    vec3 cloudDawn = vec3(0.96, 0.7, 0.5) * (0.55 + 0.9 * pow(s, 3.0));
    col = mix(col, mix(cloudNight, cloudDawn, uDawn), clamp(tex.g, 0.0, 1.0) * 0.8);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const raysFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p);
    float a = atan(p.y, p.x);
    float rays = 0.5 + 0.5 * sin(a * 23.0 + sin(a * 7.0 + uTime * 0.05) * 2.0);
    rays *= 0.55 + 0.45 * sin(a * 41.0 - uTime * 0.03);
    float fall = smoothstep(0.5, 0.04, r);
    float alpha = rays * fall * fall * uStrength * 0.55 * smoothstep(0.01, 0.05, r);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.54) * alpha, alpha);
  }
`;
const raysVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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

type Props = { stars: number; dpr: number; glow: THREE.Texture; sky: THREE.Texture; moon: THREE.Texture };

/** Sky dome, stars, the moon and the rising sun. All drawn at infinity, none of it fogged. */
export function Sky({ stars, dpr, glow, sky, moon: moonMap }: Props) {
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
          uSunDir: { value: new THREE.Vector3() },
          uDawn: { value: 0 },
          uSky: { value: sky },
        },
      }),
    [sky],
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

  const moonMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: moonMap, color: "#fff6e6", fog: false, transparent: true, toneMapped: false }),
    [moonMap],
  );
  const raysMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: raysVertex,
        fragmentShader: raysFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
      }),
    [],
  );
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glow,
        color: "#e6e0d4",
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    [glow],
  );
  // Additive and untone-mapped: the disc can only brighten its own glow, never sit in it as a grey coin.
  const sunMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#fff6e4",
        fog: false,
        transparent: true,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  );
  const sunHaloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glow,
        color: "#f0c086",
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
      [moonMat, haloMat, sunMat, sunHaloMat, raysMat].forEach((mm) => mm.dispose());
    },
    [dome, starField, moonMat, haloMat, sunMat, sunHaloMat, raysMat],
  );

  useFrame(({ camera }) => {
    const { dawn, time } = rig;
    const u = dome.uniforms;
    (u.uTop.value as THREE.Color).copy(SKY.nightTop).lerp(SKY.dawnTop, dawn);
    (u.uHorizon.value as THREE.Color).copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn);
    u.uDawn.value = dawn;
    sunDirAt(dawn, u.uSunDir.value as THREE.Vector3);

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
      // The sun climbs from below the horizon as dawn breaks, its rays fanning out behind the pyramids.
      sun.current.position.copy(camera.position).addScaledVector(sunDirAt(dawn, _sun), 1500); // beyond the horizon cliffs
      sun.current.lookAt(camera.position);
      sunMat.opacity = Math.min(1, dawn * 1.6);
      sunHaloMat.opacity = 0.9 * dawn;
      raysMat.uniforms.uTime.value = time;
      raysMat.uniforms.uStrength.value = dawn;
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
          <planeGeometry args={[170, 170]} />
        </mesh>
        <mesh material={moonMat}>
          <circleGeometry args={[20, 48]} />
        </mesh>
      </group>
      <group ref={sun} renderOrder={-8}>
        <mesh material={raysMat}>
          <planeGeometry args={[1800, 1800]} />
        </mesh>
        <mesh material={sunHaloMat}>
          <planeGeometry args={[700, 700]} />
        </mesh>
        <mesh material={sunMat}>
          <circleGeometry args={[43, 48]} />
        </mesh>
      </group>
    </group>
  );
}
