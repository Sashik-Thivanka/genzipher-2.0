"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { rng } from "@/lib/random";
import { obeliskGeometry, palmGeometry, pyramidionGeometry, worldUV } from "./geometry";
import { OBELISKS, PYRAMIDS, RIVER, SPHINX_X, SPHINX_Z, smooth } from "./layout";
import type { Materials } from "./materials";
import type { Statues } from "./statues";
import { rig } from "./rig";
import { createHorizonMaterial, createPyramidMaterial, createSandMaterial, createWaterMaterial } from "./shaders";
import { MOON_DIR, SKY, sunDirAt } from "./Sky";

const ridge = (v: number) => 1 - Math.abs(Math.sin(v));

/**
 * Ground height at (x, z): wind-sharpened ridges over long swells, flattened
 * where the temple stands, and cut by the Nile's channel.
 */
export function duneHeight(x: number, z: number) {
  const h =
    5.6 * ridge(x * 0.011 + z * 0.006) * (0.65 + 0.35 * Math.sin(z * 0.004 + x * 0.002)) +
    2.3 * Math.sin(x * 0.031 - z * 0.019 + 1.7) +
    0.9 * Math.sin(x * 0.07 + z * 0.05) +
    0.35 * Math.sin(x * 0.19 - z * 0.13);
  const dx = Math.max(Math.abs(x) - 26, 0);
  const dz = Math.max(z - 44, -206 - z, 0);
  const t = Math.min(1, Math.hypot(dx, dz) / 46);
  const ground = (h - 1.4) * t * t * (3 - 2 * t) - 0.25;
  // The river: a flat bed with banks that slope up over a few metres.
  const bank = smooth(RIVER.halfW * 1.5, RIVER.halfW * 0.75, Math.abs(z - RIVER.z));
  return ground + (RIVER.bed - ground) * bank;
}

function buildDunes(segments: number) {
  const g = new THREE.PlaneGeometry(1600, 1600, segments, segments).rotateX(-Math.PI / 2).translate(0, 0, -280);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const crest = new THREE.Color("#dcc298");
  const trough = new THREE.Color("#93734f");
  const mud = new THREE.Color("#3f3127");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = duneHeight(x, z);
    pos.setY(i, y);
    const k = Math.min(1, Math.max(0, (y + 1.5) / 7));
    c.copy(trough).lerp(crest, k * 0.85 + 0.15 * Math.sin(x * 0.3 + z * 0.17) ** 2);
    // Dark, damp silt along the riverbanks.
    c.lerp(mud, smooth(RIVER.halfW * 1.35, RIVER.halfW * 0.8, Math.abs(z - RIVER.z)) * 0.85);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Two rings of mesa cliffs on the horizon (as on the Theban west bank): the
 * desert reads as a basin, and the far ring catches the first light of dawn.
 */
function buildHorizon() {
  const rings = [
    { r: 980, base: 34, amp: 26, far: 0, seed: 1 },
    { r: 1260, base: 62, amp: 38, far: 1, seed: 2 },
  ];
  const N = 220;
  const positions: number[] = [];
  const far: number[] = [];
  const lit: number[] = [];
  const index: number[] = [];
  let offset = 0;
  for (const ring of rings) {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const t =
        Math.sin(a * 3.1 + ring.seed) + 0.6 * Math.sin(a * 7.3 + 1 + ring.seed * 2) + 0.35 * Math.sin(a * 17.0 + ring.seed);
      // Flat-topped mesas with steep scarps.
      const mesa = smooth(-0.25, 0.25, t);
      const top = ring.base + ring.amp * mesa + 3 * Math.sin(a * 41 + ring.seed);
      const x = Math.sin(a) * ring.r;
      const z = -280 - Math.cos(a) * ring.r;
      positions.push(x, -30, z, x, top, z);
      far.push(ring.far, ring.far);
      lit.push(0, 1);
    }
    for (let i = 0; i < N; i++) {
      const a = offset + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    offset += (N + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("aFar", new THREE.Float32BufferAttribute(far, 1));
  g.setAttribute("aLit", new THREE.Float32BufferAttribute(lit, 1));
  g.setIndex(index);
  return g;
}

/** Palm groves: one by the temple, a line along each bank of the Nile. */
function palmMatrices() {
  const rand = rng(77);
  const out: THREE.Matrix4[] = [];
  const add = (x: number, z: number) => {
    const s = 0.8 + rand() * 0.5;
    out.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, duneHeight(x, z) - 0.3, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0)),
        new THREE.Vector3(s, s * (0.9 + rand() * 0.3), s),
      ),
    );
  };
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    add(side * (21 + rand() * 26), -6 - rand() * 60);
  }
  for (let i = 0; i < 22; i++) {
    const x = (rand() - 0.5) * 380;
    if (Math.abs(x) < 14) continue;
    add(x, RIVER.z + RIVER.halfW * (1.05 + rand() * 0.35));
  }
  for (let i = 0; i < 14; i++) {
    add((rand() - 0.5) * 420, RIVER.z - RIVER.halfW * (1.05 + rand() * 0.4));
  }
  return out;
}

/** Fallen blocks and toppled column drums, half sunk in the sand around the ruins. */
function ruinMatrices() {
  const rand = rng(91);
  const blocks: THREE.Matrix4[] = [];
  const drums: THREE.Matrix4[] = [];
  const place = (x: number, z: number, sx: number, sy: number, sz: number, sink: number) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, duneHeight(x, z) + sy * 0.5 - sink, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.5, rand() * Math.PI, (rand() - 0.5) * 0.4)),
      new THREE.Vector3(sx, sy, sz),
    );
  for (let i = 0; i < 46; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (11 + rand() * 34);
    const z = 40 - rand() * 90;
    const s = 0.7 + rand() * 1.6;
    blocks.push(place(x, z, s * (1.2 + rand()), s * (0.6 + rand() * 0.5), s, s * 0.3));
  }
  for (let i = 0; i < 14; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (12 + rand() * 18);
    const z = -14 - rand() * 30;
    drums.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, duneHeight(x, z) + 0.6, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, rand() * Math.PI, 0)),
        new THREE.Vector3(1, 0.8 + rand() * 0.6, 1),
      ),
    );
  }
  return { blocks, drums };
}

function instance(mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[]) {
  if (!mesh) return;
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

const H_NIGHT_NEAR = new THREE.Color("#161518");
const H_NIGHT_FAR = new THREE.Color("#232227");
const H_DAWN_NEAR = new THREE.Color("#4d3b30");
const H_DAWN_FAR = new THREE.Color("#9f7c5e");
const RIM_NIGHT = new THREE.Color("#38373d");
const RIM_DAWN = new THREE.Color("#f0c38c");

type Props = { materials: Materials; segments: number; /** The sculpted sphinx (statues.ts owns and disposes it). */ sphinx: Statues["sphinx"] };

export function Desert({ materials: m, segments, sphinx }: Props) {
  const dunes = useMemo(() => buildDunes(segments), [segments]);
  const sand = useMemo(() => createSandMaterial(m.sandPhoto), [m.sandPhoto]);
  const horizon = useMemo(() => ({ g: buildHorizon(), mat: createHorizonMaterial() }), []);
  const water = useMemo(() => createWaterMaterial(), []);
  const pyramidMats = useMemo(() => PYRAMIDS.map(([, , , h]) => createPyramidMaterial(h * 0.8 - 2)), []);

  const geo = useMemo(() => {
    const palm = palmGeometry();
    return {
      shaft: obeliskGeometry(16),
      tip: pyramidionGeometry(16),
      trunk: palm.trunk,
      fronds: palm.fronds,
      block: rubbleGeometry(7),
      drum: new THREE.CylinderGeometry(1.0, 1.0, 1.1, 14),
    };
  }, []);

  const palms = useMemo(() => palmMatrices(), []);
  const ruins = useMemo(() => ruinMatrices(), []);
  const sphinxRef = useRef<THREE.InstancedMesh>(null);
  const sphinxClothRef = useRef<THREE.InstancedMesh>(null);
  const sphinxBandRef = useRef<THREE.InstancedMesh>(null);
  const shaftRef = useRef<THREE.InstancedMesh>(null);
  const tipRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const frondRef = useRef<THREE.InstancedMesh>(null);
  const blockRef = useRef<THREE.InstancedMesh>(null);
  const drumRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const flip = new THREE.Matrix4().makeRotationY(Math.PI);
    const sph: THREE.Matrix4[] = [];
    for (const z of SPHINX_Z) {
      sph.push(new THREE.Matrix4().makeTranslation(-SPHINX_X, 0, z));
      sph.push(new THREE.Matrix4().makeTranslation(SPHINX_X, 0, z).multiply(flip));
    }
    instance(sphinxRef.current, sph);
    instance(sphinxClothRef.current, sph);
    instance(sphinxBandRef.current, sph);
    const obelisks = OBELISKS.map(([x, z, h]) =>
      new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeScale(1, h / 16, 1)),
    );
    instance(shaftRef.current, obelisks);
    instance(tipRef.current, obelisks);
    instance(trunkRef.current, palms);
    instance(frondRef.current, palms);
    instance(blockRef.current, ruins.blocks);
    instance(drumRef.current, ruins.drums);
  }, [palms, ruins]);

  useEffect(
    () => () => {
      [dunes, horizon.g, ...Object.values(geo)].forEach((g) => g.dispose());
      [sand.mat, horizon.mat, water, ...pyramidMats].forEach((mm) => mm.dispose());
    },
    [dunes, horizon, geo, sand, water, pyramidMats],
  );

  useFrame(() => {
    const { dawn, inside, time } = rig;
    const night = 1 - dawn;
    // Grains glint in moonlight, brighter in the low sun; nothing indoors.
    sand.uniforms.uGlint.value
      .setRGB(0.4 * night + 1.4 * dawn, 0.45 * night + 1.0 * dawn, 0.62 * night + 0.55 * dawn)
      .multiplyScalar(1 - inside);

    const u = horizon.mat.uniforms;
    (u.uNear.value as THREE.Color).copy(H_NIGHT_NEAR).lerp(H_DAWN_NEAR, dawn);
    (u.uFar.value as THREE.Color).copy(H_NIGHT_FAR).lerp(H_DAWN_FAR, dawn);
    (u.uRim.value as THREE.Color).copy(RIM_NIGHT).lerp(RIM_DAWN, dawn).multiplyScalar(0.5);

    const w = water.uniforms;
    w.uTime.value = time;
    (w.uTop.value as THREE.Color).copy(SKY.nightTop).lerp(SKY.dawnTop, dawn);
    (w.uHorizon.value as THREE.Color).copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn);
    w.uDawn.value = dawn;
    sunDirAt(dawn, w.uSunDir.value as THREE.Vector3);
    (w.uMoonDir.value as THREE.Vector3).copy(MOON_DIR);
  });

  return (
    <group>
      <mesh geometry={dunes} material={sand.mat} receiveShadow castShadow />
      <mesh geometry={horizon.g} material={horizon.mat} frustumCulled={false} renderOrder={-5} />
      <mesh position={[0, RIVER.level, RIVER.z]} rotation={[-Math.PI / 2, 0, 0]} material={water}>
        <planeGeometry args={[2400, RIVER.halfW * 2.4]} />
      </mesh>
      {PYRAMIDS.map(([x, z, r, h], i) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <mesh position={[0, h / 2 - 2, 0]} material={pyramidMats[i]} castShadow receiveShadow>
            <coneGeometry args={[r, h, 4, 1]} />
          </mesh>
          {/* Gilded capstone: catches the moon at night and the sun first at dawn. */}
          <mesh position={[0, h - 2 - h * 0.035, 0]} material={m.gold}>
            <coneGeometry args={[r * 0.072, h * 0.072, 4, 1]} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={sphinxRef} args={[sphinx.stone, m.statue, SPHINX_Z.length * 2]} castShadow receiveShadow />
      <instancedMesh ref={sphinxClothRef} args={[sphinx.nemes, m.nemes, SPHINX_Z.length * 2]} castShadow receiveShadow />
      <instancedMesh ref={sphinxBandRef} args={[sphinx.band, m.frieze, SPHINX_Z.length * 2]} castShadow receiveShadow />
      <instancedMesh ref={shaftRef} args={[geo.shaft, m.obelisk, OBELISKS.length]} castShadow receiveShadow />
      <instancedMesh ref={tipRef} args={[geo.tip, m.gold, OBELISKS.length]} />
      <instancedMesh ref={trunkRef} args={[geo.trunk, m.trunk, palms.length]} castShadow receiveShadow />
      <instancedMesh ref={frondRef} args={[geo.fronds, m.frond, palms.length]} castShadow receiveShadow />
      <instancedMesh ref={blockRef} args={[geo.block, m.statue, ruins.blocks.length]} castShadow receiveShadow />
      <instancedMesh ref={drumRef} args={[geo.drum, m.stone, ruins.drums.length]} castShadow receiveShadow />
    </group>
  );
}

/** Jitter of a rubble block's points, as a share of its size. */
const WEATHER = 0.04;

/**
 * A rubble block: a unit box with rounded edges (radius 0.08, two segments), its points pushed up to
 * WEATHER of its size by a hash of where they sit, so points shared by two faces move together and
 * the block stays closed. Each seed weathers differently.
 */
export function rubbleGeometry(seed: number): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
  const pos = g.attributes.position;
  const hash = (x: number, y: number, z: number, k: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.31 + k * 53.17) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < pos.count; i++) {
    // Rounded so that points meeting on two faces hash alike.
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((c) => Math.round(c * 1e5) / 1e5);
    pos.setXYZ(i, x + (hash(x, y, z, 1) * 2 - 1) * WEATHER, y + (hash(x, y, z, 2) * 2 - 1) * WEATHER, z + (hash(x, y, z, 3) * 2 - 1) * WEATHER);
  }
  g.computeBoundingSphere();
  return worldUV(g, 2);
}
