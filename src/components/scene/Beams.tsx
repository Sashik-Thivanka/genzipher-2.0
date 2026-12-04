"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { merge } from "./geometry";
import { CORRIDOR, MOONBEAMS, OCULUS } from "./layout";
import { rig } from "./rig";
import { oculusBoost } from "./balance";
import { createBeamMaterial, createPoolMaterial } from "./shaders";

/** Moonlight falls steeply through slits in the corridor roof. */
const BEAM_DIR = new THREE.Vector3(0.22, -0.92, 0.32).normalize();
const UP = new THREE.Vector3(0, 1, 0);

/** Two crossed planes along a ray read as a volume of light from any angle. */
function beamGeometry(top: THREE.Vector3, bottom: THREE.Vector3, width: number) {
  const axis = new THREE.Vector3().subVectors(top, bottom);
  const len = axis.length();
  const align = new THREE.Quaternion().setFromUnitVectors(UP, axis.normalize());
  const mid = new THREE.Vector3().addVectors(top, bottom).multiplyScalar(0.5);
  return [0, Math.PI / 2].map((spin) =>
    new THREE.PlaneGeometry(width, len)
      .rotateY(spin)
      .applyQuaternion(align)
      .translate(mid.x, mid.y, mid.z),
  );
}

/**
 * Light you can see: cool moonbeams cutting through the warm, torchlit
 * corridor, the pools they leave on the floor, and the gold pool under the
 * hall's oculus. All additive, two draw calls for the beams and one for the
 * pools.
 */
export function Beams() {
  const { beams, pools, slits } = useMemo(() => {
    const beamParts: THREE.BufferGeometry[] = [];
    const poolParts: THREE.BufferGeometry[] = [];
    const slitParts: THREE.BufferGeometry[] = [];
    const ceiling = CORRIDOR.height - 0.02;
    for (const [x, z] of MOONBEAMS) {
      const top = new THREE.Vector3(x, ceiling, z);
      const bottom = top.clone().addScaledVector(BEAM_DIR, ceiling / -BEAM_DIR.y);
      beamParts.push(...beamGeometry(top, bottom, 1.15));
      poolParts.push(new THREE.PlaneGeometry(3.4, 2.0).rotateX(-Math.PI / 2).translate(bottom.x, 0.05, bottom.z));
      slitParts.push(new THREE.PlaneGeometry(1.5, 0.55).rotateX(Math.PI / 2).translate(x, ceiling - 0.01, z));
    }
    return { beams: merge(beamParts), pools: merge(poolParts), slits: merge(slitParts) };
  }, []);

  const mats = useMemo(
    () => ({
      beam: createBeamMaterial("#cfc8ba", 0.5),
      pool: createPoolMaterial("#cbc3b3", 0.42),
      slit: createPoolMaterial("#ece5d6", 1.2),
      oculus: createPoolMaterial("#ecc48c", 0.55),
    }),
    [],
  );

  useEffect(
    () => () => {
      [beams, pools, slits].forEach((g) => g.dispose());
      Object.values(mats).forEach((mm) => mm.dispose());
    },
    [beams, pools, slits, mats],
  );

  useFrame(() => {
    const on = rig.inside * (1 - rig.dawn);
    mats.beam.uniforms.uTime.value = rig.time;
    mats.beam.uniforms.uOn.value = on;
    mats.pool.uniforms.uOn.value = on;
    mats.slit.uniforms.uOn.value = on;
    // The weighing: the oculus brightens while the balance moves.
    mats.oculus.uniforms.uOn.value = rig.inside * oculusBoost(rig.progress);
  });

  return (
    <group>
      <mesh geometry={beams} material={mats.beam} renderOrder={3} />
      <mesh geometry={pools} material={mats.pool} renderOrder={2} />
      <mesh geometry={slits} material={mats.slit} renderOrder={2} />
      <mesh position={[OCULUS.x, 0.05, OCULUS.z]} rotation={[-Math.PI / 2, 0, 0]} material={mats.oculus} renderOrder={2}>
        <planeGeometry args={[10, 10]} />
      </mesh>
    </group>
  );
}
