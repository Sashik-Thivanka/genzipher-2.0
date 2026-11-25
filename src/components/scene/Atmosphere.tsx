"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rig } from "./rig";
import { MOON_DIR, SKY, sunDirAt } from "./Sky";

const INSIDE_FOG = new THREE.Color("#120a05");
const MOON = new THREE.Color("#9fb8ff");
const SUN = new THREE.Color("#ffa35c");
const HEMI_NIGHT_SKY = new THREE.Color("#3d5aa6");
const HEMI_DAWN_SKY = new THREE.Color("#ffbf8f");
const HEMI_GROUND = new THREE.Color("#4a3018");

type Props = { shadows: boolean };

/**
 * Fog, the key light and exposure follow the journey. At night the moon is
 * the key: it stands behind the temple, so stone and sculpture are rimmed in
 * cold light, shadows run long toward the visitor, and the braziers' fire
 * warms the faces in front. Inside, firelight and moonbeams only. At dawn the
 * low sun backlights the pyramids across the Nile.
 *
 * Shadows (high tier) come from one directional shadow map that re-renders
 * only when the light actually moves (the dawn transition), never per frame.
 */
export function Atmosphere({ shadows }: Props) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const fog = useMemo(() => new THREE.FogExp2(SKY.nightHorizon.clone(), 0.0016), []);
  const target = useMemo(() => new THREE.Object3D(), []);
  const key = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const tmp = useMemo(() => ({ dir: new THREE.Vector3(), sun: new THREE.Vector3(), last: new THREE.Vector3(), at: -1 }), []);

  useEffect(() => {
    scene.fog = fog;
    scene.background = null;
    target.position.set(0, 0, -200);
    scene.add(target);
    return () => {
      scene.fog = null;
      scene.remove(target);
    };
  }, [scene, fog, target]);

  useFrame(() => {
    const { inside, dawn } = rig;
    const outside = 1 - inside;

    fog.color.copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn * 0.75).lerp(INSIDE_FOG, inside);
    fog.density = 0.0016 * outside * (1 - dawn * 0.35) + 0.03 * inside;

    const l = key.current;
    if (l) {
      tmp.dir.copy(MOON_DIR).lerp(sunDirAt(dawn, tmp.sun), dawn).normalize();
      l.position.copy(target.position).addScaledVector(tmp.dir, 700);
      l.color.copy(MOON).lerp(SUN, dawn);
      l.intensity = (2.4 + dawn * 2.2) * (shadows ? 0.35 + 0.65 * outside : 0.06 + 0.94 * outside);
      if (shadows && (tmp.at < 0 || (tmp.dir.angleTo(tmp.last) > 0.004 && rig.time - tmp.at > 0.2))) {
        gl.shadowMap.needsUpdate = true;
        tmp.last.copy(tmp.dir);
        tmp.at = rig.time;
      }
    }
    if (hemi.current) {
      hemi.current.color.copy(HEMI_NIGHT_SKY).lerp(HEMI_DAWN_SKY, dawn);
      hemi.current.groundColor.copy(HEMI_GROUND);
      hemi.current.intensity = (1.1 + dawn * 1.0) * (0.1 + 0.9 * outside);
    }
    // A touch more exposure in the firelit interior; a touch less in the glare of dawn.
    gl.toneMappingExposure = (1.05 + 0.25 * inside) * (1 - 0.08 * dawn);
  });

  return (
    <>
      <directionalLight
        ref={key}
        target={target}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-470}
        shadow-camera-right={470}
        shadow-camera-top={470}
        shadow-camera-bottom={-470}
        shadow-camera-near={50}
        shadow-camera-far={1500}
        shadow-bias={-0.0005}
        shadow-normalBias={0.6}
      />
      <hemisphereLight ref={hemi} />
    </>
  );
}
