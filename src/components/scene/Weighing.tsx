"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import { BALANCE, type Face, STELA } from "./layout";
import type { Materials } from "./materials";
import { rig } from "./rig";
import { withTempleShading } from "./shaders";
import { stelaGeometry } from "./stela";
import { balanceTilt } from "./balance";

const ROUNDS = SURFACES.filter((s) => s.id.startsWith("round-"));
/** How far each pan hangs below its end of the beam. */
const DROP = 1.05;
const PAN_R = 0.42;
const CHAINS = 3;

/** One pan: a shallow gilt dish and its three chains up to the hook. */
function panGeometry() {
  const dish = new THREE.LatheGeometry(
    [new THREE.Vector2(0, -0.05), new THREE.Vector2(PAN_R * 0.7, -0.04), new THREE.Vector2(PAN_R, 0.03), new THREE.Vector2(PAN_R + 0.02, 0.05)],
    28,
  );
  const parts: THREE.BufferGeometry[] = [dish.toNonIndexed()];
  dish.dispose();
  for (let i = 0; i < CHAINS; i++) {
    const a = (i / CHAINS) * Math.PI * 2;
    const from = new THREE.Vector3(Math.cos(a) * PAN_R * 0.95, 0.05, Math.sin(a) * PAN_R * 0.95);
    const to = new THREE.Vector3(0, DROP, 0);
    const len = from.distanceTo(to);
    const chain = new THREE.CylinderGeometry(0.008, 0.008, len, 4, 1, true).toNonIndexed();
    chain.translate(0, len / 2, 0);
    chain.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    chain.translate(from.x, from.y, from.z);
    parts.push(chain);
  }
  return mergeAll(parts);
}

/** The beam across the post's head, with a hook at each end. */
function beamGeometry() {
  const L = BALANCE.armHalf;
  const parts = [
    new THREE.CylinderGeometry(0.045, 0.045, 2 * L, 10).rotateZ(Math.PI / 2),
    new THREE.SphereGeometry(0.09, 12, 8),
    ...[-1, 1].map((s) => new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI * 1.4).rotateZ(Math.PI * 0.8).translate(s * L, -0.05, 0)),
    ...[-1, 1].map((s) => new THREE.SphereGeometry(0.06, 10, 6).translate(s * L, 0, 0)),
  ].map((g) => g.toNonIndexed());
  return mergeAll(parts);
}

/** The post on its stepped plinth, with a lotus finial. */
function postGeometry() {
  const H = BALANCE.height;
  const parts = [
    new THREE.BoxGeometry(1.0, 0.22, 1.0).translate(0, 0.11, 0),
    new THREE.BoxGeometry(0.7, 0.16, 0.7).translate(0, 0.3, 0),
    new THREE.CylinderGeometry(0.06, 0.08, H - 0.38, 12).translate(0, 0.38 + (H - 0.38) / 2, 0),
    new THREE.CylinderGeometry(0.11, 0.05, 0.16, 12).translate(0, H + 0.12, 0),
  ].map((g) => g.toNonIndexed());
  return mergeAll(parts);
}

function mergeAll(parts: THREE.BufferGeometry[]) {
  // Normals and positions only: the gilt and stone take no texture here.
  const n = parts.reduce((k, g) => k + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}

/**
 * Chapter 5: the Hall of Ma'at. The two rounds are carved on stelae either
 * side of the aisle; between them, before Anubis, a balance weighs the heart
 * (round 1) against the feather of Ma'at (round 2), tipping toward whichever
 * round the camera turns to.
 */
export function Weighing({ materials: m, maxTexelsPerM }: { materials: Materials; maxTexelsPerM: number }) {
  const geo = useMemo(
    () => ({
      post: postGeometry(),
      beam: beamGeometry(),
      pan: panGeometry(),
      heart: new THREE.SphereGeometry(1, 16, 12),
      feather: new THREE.SphereGeometry(1, 12, 10),
    }),
    [],
  );
  const mats = useMemo(
    () => ({
      heart: withTempleShading(new THREE.MeshLambertMaterial({ color: "#7c2a1a", emissive: "#2a0804" }), { contact: false }),
      feather: withTempleShading(new THREE.MeshLambertMaterial({ color: "#f0e6cf", emissive: "#2b2416" }), { contact: false }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mats).forEach((mm) => mm.dispose());
    },
    [geo, mats],
  );
  const stones = useMemo(
    () => ROUNDS.map((_, i) => ({ build: (face: Face) => stelaGeometry(face, STELA.depth, 31 + i * 7), material: m.tabletStone })),
    [m.tabletStone],
  );

  const beam = useRef<THREE.Group>(null);
  const pans = useRef<(THREE.Group | null)[]>([]);
  const end = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const tilt = balanceTilt(rig.progress);
    const b = beam.current;
    if (!b) return;
    b.rotation.z = tilt;
    // Pans hang plumb below the beam's ends.
    pans.current.forEach((p, i) => {
      if (!p) return;
      const s = i === 0 ? -1 : 1;
      end.set(s * BALANCE.armHalf * Math.cos(tilt), BALANCE.height + s * BALANCE.armHalf * Math.sin(tilt), 0);
      p.position.set(end.x, end.y - DROP, end.z);
    });
  });

  // The hall is lit by its torches and the oculus alone: the stelae glow a little more than those outside.
  return (
    <group>
      {ROUNDS.map((s, i) => (
        <CarvedFace key={s.id} surface={s} createMaterial={m.createCarved} base={m.tabletPhoto.map.image as ImageBitmap} maxTexelsPerM={maxTexelsPerM} stone={stones[i]} glow={0.75} />
      ))}
      <group position={[BALANCE.x, 0, BALANCE.z]}>
        <mesh geometry={geo.post} material={m.basalt} castShadow receiveShadow />
        <group ref={beam} position={[0, BALANCE.height, 0]}>
          <mesh geometry={geo.beam} material={m.gold} castShadow />
        </group>
        {[0, 1].map((i) => (
          <group
            key={i}
            ref={(g) => {
              pans.current[i] = g;
            }}
            position={[(i === 0 ? -1 : 1) * BALANCE.armHalf, BALANCE.height - DROP, 0]}
          >
            <mesh geometry={geo.pan} material={m.gold} castShadow />
            {i === 0 ? (
              // The heart (round 1): a canopic heart-vessel, squat and dark.
              <mesh geometry={geo.heart} material={mats.heart} position={[0, 0.14, 0]} scale={[0.13, 0.15, 0.11]} castShadow />
            ) : (
              // The feather of Ma'at (round 2): tall, flat, its tip curling over.
              <mesh geometry={geo.feather} material={mats.feather} position={[0, 0.38, 0]} rotation={[0, 0.5, -0.12]} scale={[0.06, 0.36, 0.012]} castShadow />
            )}
          </group>
        ))}
      </group>
    </group>
  );
}
