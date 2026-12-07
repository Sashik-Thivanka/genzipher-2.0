"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { merge } from "./geometry";
import { BRAZIERS, CHAMBER, DOOR_Z as GATE_Z, gateIgnition, gateLit, OCULUS, PILLARS, SHOT, smooth, TORCHES } from "./layout";
import { oculusBoost } from "./hall";
import type { Materials } from "./materials";
import { journey } from "@/lib/journey";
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

/** Firelight on stone: warm but not orange, so the stone keeps its own colour and the ink reads. */
const FIRE = new THREE.Color("#ffb27a");
const SHAFT = new THREE.Color("#ffd27a");
const BRAZIER_CENTRE = new THREE.Vector3(0, 3.4, BRAZIERS[0][2] + 0.8);
const SHAFT_AT = new THREE.Vector3(OCULUS.x, 15.5, OCULUS.z);
/**
 * The prize chamber's key light, as if through the roof's slit: high and well in front of the pillars,
 * so their shafts and trophies catch it (straight overhead it only grazed them, and the shafts read black).
 */
const SLIT_AT = new THREE.Vector3(0, CHAMBER.height - 4.5, PILLARS[0].z + 7.5);
const SLIT = new THREE.Color("#ffe2b0");

/**
 * Fire. Every flame is a turbulent billboard with a soft halo, and sparks
 * rise above each fire: three draw calls for all of them. Real point lights
 * are expensive, so a small pool follows the camera to the brightest interior
 * torches, fading far ones out before handing a light on so nothing pops.
 * One more light does triple duty: outside it is the braziers washing the
 * pylon in firelight; in the hall it falls through the oculus; in the prize
 * chamber, through the roof's slit onto the pillars and their trophies.
 * Gate torches ignite as you reach them: the moment the page opens that
 * gate's phase (the same scroll point the timeline uses), with a short flare.
 * A pool light stays with its lamp until it has faded out, then moves on, so
 * light always comes from a lamp and never hops from arch to arch.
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
  const weight = useMemo(() => new Float32Array(TORCHES.length), []);
  const ignite = useMemo(() => new Float32Array(GATE_Z.length), []);
  /** When each gate last caught fire (rig.time), for its flare and its claim on a light. */
  const litAt = useMemo(() => new Float32Array(GATE_Z.length).fill(-99), []);
  const forward = useMemo(() => new THREE.Vector3(), []);
  const held = useMemo(() => new Int16Array(lights).fill(-1), [lights]);
  const fade = useMemo(() => new Float32Array(lights), [lights]);
  const wanted = useMemo(() => new Int16Array(lights).fill(-1), [lights]);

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

  useFrame(({ camera }, delta) => {
    const t = rig.time;
    const dt = Math.min(delta, 0.1);
    shared.flame.uniforms.uTime.value = t;

    const lit = shared.g.getAttribute("aLit") as THREE.InstancedBufferAttribute;
    const cz = camera.position.z;
    // A door's lamps light halfway along the walk to it, as the previous door
    // falls (gateLit), flaring up over a moment rather than being scrubbed by
    // the scroll. Before the page reports its doors, fall back to the
    // camera's position.
    const synced = journey.gateShots.length === GATE_Z.length;
    const k = rig.still ? 1 : 1 - Math.exp(-7 * dt);
    GATE_Z.forEach((gz, g) => {
      const want = synced ? (gateLit(g, journey.target, journey.gateShots) ? 1 : 0) : gateIgnition(gz, cz);
      if (want > 0.5 && ignite[g] < 0.05) litAt[g] = t;
      ignite[g] += (want - ignite[g]) * k;
      lit.setX(g * 2, ignite[g]);
      lit.setX(g * 2 + 1, ignite[g]);
    });
    lit.needsUpdate = true;
    // Sparks follow their fire: none above an unlit gate torch.
    const sparkLit = shared.eg.getAttribute("aLit") as THREE.InstancedBufferAttribute;
    shared.sparkFlame.forEach((f, i) => sparkLit.setX(i, lit.getX(f)));
    sparkLit.needsUpdate = true;

    // Each lamp's claim on a pool light: lit, near the camera (a continuous
    // falloff, so nearer always wins), ahead of it rather than behind, and
    // strongest for a gate that has just caught fire: the light goes to the
    // lamps the visitor is walking toward, the moment they ignite.
    const cp = camera.position;
    camera.getWorldDirection(forward);
    const reach = 26;
    TORCHES.forEach(([x, y, z], i) => {
      const dx = x - cp.x;
      const dy = y - cp.y;
      const dz = z - cp.z;
      const d = Math.hypot(dx, dy, dz);
      const ahead = (dx * forward.x + dy * forward.y + dz * forward.z) / Math.max(d, 1e-3);
      const g = i < GATE_Z.length * 2 ? i >> 1 : -1;
      const fresh = g >= 0 ? Math.max(0, 1 - (t - litAt[g]) / 1.5) : 0;
      weight[i] = lit.getX(i) * smooth(reach * 1.6, 0, d) * (0.35 + 0.65 * smooth(-0.2, 0.5, ahead)) * (1 + fresh);
    });
    // The lamps that deserve a light now: the strongest few.
    wanted.fill(-1);
    for (let n = 0; n < wanted.length; n++) {
      let best = -1;
      for (let i = 0; i < weight.length; i++) {
        if (weight[i] > 0.03 && (best < 0 || weight[i] > weight[best]) && !wanted.includes(i)) best = i;
      }
      wanted[n] = best;
    }
    // A light keeps its lamp while that lamp is wanted; otherwise it fades out
    // and, only once dark, moves to a wanted lamp nobody holds.
    const kf = rig.still ? 1 : 1 - Math.exp(-30 * dt);
    pool.current.forEach((light, n) => {
      if (!light) return;
      const i = held[n];
      const keep = i >= 0 && wanted.includes(i);
      fade[n] += ((keep ? 1 : 0) - fade[n]) * kf;
      if (!keep && fade[n] < 0.02) {
        const next = Array.from(wanted).find((w) => w >= 0 && !held.includes(w));
        held[n] = next ?? -1;
        // Start part-lit: the new lamp is flaring as it takes the light, so no dark gap shows.
        fade[n] = 0.35;
        if (held[n] >= 0) {
          const [x, y, z] = TORCHES[held[n]];
          light.position.set(x, y + 0.4, z);
        }
      }
      const j = held[n];
      const flicker = j >= 0 ? 0.85 + 0.15 * Math.sin(t * 11 + j * 3.7) * Math.sin(t * 4.3 + j) : 0;
      // A freshly lit gate flares (its weight carries the boost); the rest burn
      // steady. In the corridor the lamps are the only light.
      light.intensity = j >= 0 ? 46 * flicker * Math.min(weight[j], 1.3) * fade[n] : 0;
    });

    // Outside: the braziers. In the hall: the shaft through the oculus. It never
    // travels through the corridor: it fades out at the braziers as the visitor
    // enters, moves while dark, and fades in under the oculus in the hall, so
    // the corridor is lit by its lamps alone.
    const s = special.current;
    if (s) {
      const p = rig.progress;
      const brazier = 1 - smooth(SHOT.pylon, SHOT.pylon + 0.5, p);
      // Each hand-over happens in the dark: the oculus dims as the camera turns to the chamber door, the slit lights after.
      const oculus = smooth(SHOT.hallEntry - 0.8, SHOT.hallEntry, p) * (1 - smooth(SHOT.chamber - 0.6, SHOT.chamber - 0.25, p)) * oculusBoost(p);
      const slit = smooth(SHOT.chamber - 0.15, SHOT.chamber + 0.4, p) * (1 - smooth(SHOT.eastDoor, SHOT.eastDoor + 0.6, p));
      const inHall = p > SHOT.pylon + 0.85;
      const inChamber = p > SHOT.chamber - 0.2;
      s.position.copy(inChamber ? SLIT_AT : inHall ? SHAFT_AT : BRAZIER_CENTRE);
      s.color.copy(inChamber ? SLIT : inHall ? SHAFT : FIRE);
      s.distance = inChamber ? 24 : inHall ? 30 : 60;
      const fire = 0.86 + 0.14 * Math.sin(t * 9.3) * Math.sin(t * 3.7 + 1.3);
      s.intensity = brazier * 220 * fire + oculus * 170 + slit * 60;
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
          color="#ffbb86"
          distance={26}
          decay={1.7}
          intensity={0}
        />
      ))}
      <pointLight ref={special} color="#ffb27a" distance={60} decay={1.5} intensity={0} />
    </group>
  );
}
