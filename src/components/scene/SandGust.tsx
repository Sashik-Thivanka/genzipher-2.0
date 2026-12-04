"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rng } from "@/lib/random";
import { duneHeight } from "./Desert";
import { groundPoint, WIND } from "./gust";
import { RIVER } from "./layout";
import { rig } from "./rig";

const POOL = 512;
/** Grains per burst, at most one burst per BURST_MS. */
const PER_BURST = 24;
const BURST_MS = 50;
const LIFE = 1.4;
/** Further than this the gust would be a speck: leave it. */
const MAX_DIST = 30;

const vertex = /* glsl */ `
  attribute float aBirth;
  attribute vec3 aKick;
  attribute float aSeed;
  uniform float uTime;
  uniform vec3 uWind;
  uniform float uSize;
  varying float vAlpha;
  void main() {
    float age = uTime - aBirth;
    float live = step(0.0, age) * step(age, ${LIFE.toFixed(2)});
    // Kicked up off the sand, carried off downwind, settling under gravity.
    vec3 p = position + aKick * age + uWind * age * age * 0.6;
    p.y += -2.6 * age * age;
    p.y = max(p.y, position.y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    float life = age / ${LIFE.toFixed(2)};
    vAlpha = live * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.45, 1.0, life)) * smoothstep(0.6, 1.6, dist);
    gl_PointSize = vAlpha > 0.0 ? uSize * (0.5 + aSeed) / max(dist, 0.5) : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(uColor * (1.0 - 0.4 * d), vAlpha * 0.85);
    #include <colorspace_fragment>
  }
`;

const NIGHT = new THREE.Color("#c4ae86");
const DAWN = new THREE.Color("#f0c890");

/**
 * Sand the pointer stirs up outdoors: moving the mouse over the dunes (or
 * dragging a finger across them on a touch screen) kicks a little puff of
 * grains off the ground under it, which the wind carries away. Off inside
 * the temple; World leaves it out under reduced motion.
 */
export function SandGust({ dpr }: { dpr: number }) {
  const camera = useThree((s) => s.camera);
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const pos = new Float32Array(POOL * 3);
    const birth = new Float32Array(POOL).fill(-100);
    const kick = new Float32Array(POOL * 3);
    const seed = new Float32Array(POOL);
    const rand = rng(91);
    for (let i = 0; i < POOL; i++) seed[i] = rand();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aBirth", new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aKick", new THREE.BufferAttribute(kick, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: new THREE.Vector3(...WIND) },
        uSize: { value: 34 * dpr },
        uColor: { value: NIGHT.clone() },
      },
    });
    return { geometry, material };
  }, [dpr]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // The pointer (mouse) or a finger dragging across the screen, in NDC; `fresh` until a burst uses it.
  const pointer = useRef({ x: 0, y: 0, fresh: false });
  useEffect(() => {
    const set = (cx: number, cy: number) => {
      pointer.current = { x: (cx / window.innerWidth) * 2 - 1, y: -(cy / window.innerHeight) * 2 + 1, fresh: true };
    };
    const fine = window.matchMedia("(pointer: fine)").matches;
    const move = (e: PointerEvent) => set(e.clientX, e.clientY);
    // Touch: a drag is also the scroll gesture, so listen to touches, which keep coming while the page scrolls.
    const touch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) set(t.clientX, t.clientY);
    };
    if (fine) window.addEventListener("pointermove", move, { passive: true });
    else window.addEventListener("touchmove", touch, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("touchmove", touch);
    };
  }, []);

  const next = useRef(0);
  const last = useRef(-1);
  const rand = useMemo(() => rng(7), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  useFrame(() => {
    const now = rig.time;
    material.uniforms.uTime.value = now;
    (material.uniforms.uColor.value as THREE.Color).copy(NIGHT).lerp(DAWN, rig.dawn);
    const p = pointer.current;
    if (!p.fresh || rig.inside > 0.5 || now - last.current < BURST_MS / 1000) return;
    p.fresh = false;
    ndc.set(p.x, p.y);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    const hit = groundPoint([o.x, o.y, o.z], [d.x, d.y, d.z], duneHeight, MAX_DIST);
    // Not on the river: water doesn't kick up sand.
    if (!hit || Math.abs(hit[2] - RIVER.z) < RIVER.halfW) return;
    last.current = now;
    const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
    const birth = geometry.getAttribute("aBirth") as THREE.BufferAttribute;
    const kick = geometry.getAttribute("aKick") as THREE.BufferAttribute;
    for (let k = 0; k < PER_BURST; k++) {
      const i = next.current;
      next.current = (next.current + 1) % POOL;
      const a = rand() * Math.PI * 2;
      const r = rand() * 0.25;
      // A little above the analytic ground, which the dune mesh only approximates.
      pos.setXYZ(i, hit[0] + Math.cos(a) * r, hit[1] + 0.06, hit[2] + Math.sin(a) * r);
      birth.setX(i, now + rand() * 0.05);
      kick.setXYZ(i, Math.cos(a) * (0.3 + rand() * 0.6), 0.8 + rand() * 1.4, Math.sin(a) * (0.3 + rand() * 0.6));
    }
    pos.needsUpdate = birth.needsUpdate = kick.needsUpdate = true;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
