"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rig } from "./rig";
import { NIGHT_KEY_DIR, SKY, SUN_DIR } from "./Sky";

const INSIDE_FOG = new THREE.Color("#140c07");
const MOON = new THREE.Color("#a9c1ff");
const SUN = new THREE.Color("#ffad66");
const HEMI_NIGHT_SKY = new THREE.Color("#4c6bb8");
const HEMI_DAWN_SKY = new THREE.Color("#ffc99a");
const HEMI_GROUND = new THREE.Color("#5b3f20");

/**
 * Fog and the two big lights follow the journey: cool moonlight and lapis
 * haze in the desert, warm darkness inside the temple (torches take over),
 * then a low gold sun and rose haze at dawn.
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const fog = useMemo(() => new THREE.FogExp2(SKY.nightHorizon.clone(), 0.0016), []);
  const key = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    scene.fog = fog;
    scene.background = null;
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);

  useFrame(() => {
    const { inside, dawn } = rig;
    const outside = 1 - inside;

    fog.color.copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn * 0.75).lerp(INSIDE_FOG, inside);
    fog.density = 0.0016 * outside * (1 - dawn * 0.35) + 0.034 * inside;

    if (key.current) {
      dir.copy(NIGHT_KEY_DIR).lerp(SUN_DIR, dawn).normalize();
      key.current.position.copy(dir).multiplyScalar(200);
      key.current.color.copy(MOON).lerp(SUN, dawn);
      key.current.intensity = (1.9 + dawn * 1.6) * (0.06 + 0.94 * outside);
    }
    if (hemi.current) {
      hemi.current.color.copy(HEMI_NIGHT_SKY).lerp(HEMI_DAWN_SKY, dawn);
      hemi.current.groundColor.copy(HEMI_GROUND);
      hemi.current.intensity = (1.35 + dawn * 1.1) * (0.16 + 0.84 * outside);
    }
  });

  return (
    <>
      <directionalLight ref={key} />
      <hemisphereLight ref={hemi} />
    </>
  );
}
