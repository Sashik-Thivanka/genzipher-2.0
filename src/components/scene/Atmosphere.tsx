"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ATMO, sunColorForElevation } from "./air";
import { rig } from "./rig";
import { MOON_DIR, SKY, sunDirAt } from "./Sky";

const INSIDE_HAZE = new THREE.Color("#140a04");
const MOON = new THREE.Color("#c9c4ba");
const HEMI_NIGHT_SKY = new THREE.Color("#4c4c53");
/** Indoors the fill is the moon through the roof's openings: cool, against the torches' warmth. */
const HEMI_INDOOR_SKY = new THREE.Color("#5a5f6e");
const HEMI_DAWN_SKY = new THREE.Color("#f0c99c");
const HEMI_GROUND = new THREE.Color("#4a3018");
const NIGHT_MIST = new THREE.Color("#323236");
const DAWN_MIST = new THREE.Color("#e3bf94");
const AMBER = new THREE.Color(1.0, 0.62, 0.4);

type Props = { shadows: boolean };

/**
 * The air and the two big lights follow the journey. At night the moon is
 * the key: it stands behind the temple, so stone is rimmed in cold light,
 * shadows run toward the visitor, the haze glows around the moon and a thin
 * mist lies in the dune hollows. Inside: warm, dark, still air; firelight and
 * moonbeams only. At dawn the low sun, its colour set by the air mass it
 * shines through, backlights the pyramids and sets the haze and the river
 * mist alight.
 *
 * Shadows (high tier) come from one directional shadow map that re-renders
 * only when the light actually moves (the dawn transition), never per frame.
 */
export function Atmosphere({ shadows }: Props) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const target = useMemo(() => new THREE.Object3D(), []);
  const key = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const tmp = useMemo(
    () => ({
      dir: new THREE.Vector3(),
      sun: new THREE.Vector3(),
      sunColor: new THREE.Color(),
      inside: new THREE.Vector3(0.026, 1e4, 0),
      last: new THREE.Vector3(),
      at: -1,
    }),
    [],
  );

  useEffect(() => {
    // Only defines USE_FOG for the materials; the atmosphere chunk ignores its values.
    scene.fog = new THREE.Fog(0xffffff, 1, 2);
    scene.background = null;
    target.position.set(0, 0, -200);
    scene.add(target);
    return () => {
      scene.fog = null;
      scene.remove(target);
    };
  }, [scene, target]);

  useFrame(() => {
    const { inside, dawn } = rig;
    const outside = 1 - inside;
    const night = 1 - dawn;

    // The sun's colour from its elevation: deep amber at the horizon, golden higher up.
    sunDirAt(dawn, tmp.sun);
    sunColorForElevation((Math.asin(THREE.MathUtils.clamp(tmp.sun.y, -1, 1)) * 180) / Math.PI, tmp.sunColor);

    // Air: haze and mist, and the light they scatter.
    const A = ATMO;
    A.gzLightDir.value.copy(MOON_DIR).lerp(tmp.sun, dawn).normalize();
    // Scattered sunlight reads amber, not yellow: a pure sun colour added after
    // tone mapping turns greenish against the rose sky.
    A.gzLightColor.value
      .copy(MOON)
      .multiplyScalar(0.3 * night)
      .lerp(tmp.sunColor.clone().multiply(AMBER), dawn)
      .multiplyScalar(outside);
    A.gzHaze.value.set(0.0017 * night + 0.0012 * dawn, 160, 0).lerp(tmp.inside, inside);
    A.gzHazeColor.value.copy(SKY.nightHorizon).lerp(SKY.dawnHorizon, dawn * 0.85).lerp(INSIDE_HAZE, inside);
    A.gzMist.value.set((0.007 * night + 0.016 * dawn) * outside, 3.5 + 1.5 * night, -1.8);
    A.gzMistColor.value.copy(NIGHT_MIST).lerp(DAWN_MIST, dawn);
    A.gzMie.value.set(0.76, 0.45 + 0.2 * dawn, 0.6 + 0.25 * dawn);

    const l = key.current;
    if (l) {
      tmp.dir.copy(MOON_DIR).lerp(tmp.sun, dawn).normalize();
      l.position.copy(target.position).addScaledVector(tmp.dir, 700);
      l.color.copy(MOON).lerp(tmp.sunColor, dawn);
      l.intensity = (2.4 + dawn * 2.4) * (shadows ? 0.35 + 0.65 * outside : 0.06 + 0.94 * outside);
      if (shadows && (tmp.at < 0 || (tmp.dir.angleTo(tmp.last) > 0.004 && rig.time - tmp.at > 0.2))) {
        gl.shadowMap.needsUpdate = true;
        tmp.last.copy(tmp.dir);
        tmp.at = rig.time;
      }
    }
    if (hemi.current) {
      hemi.current.color.copy(HEMI_NIGHT_SKY).lerp(HEMI_INDOOR_SKY, inside).lerp(HEMI_DAWN_SKY, dawn);
      hemi.current.groundColor.copy(HEMI_GROUND);
      // Indoors the fill drops to a cool glow: firelight and moonbeams carry the scene, but nothing goes black.
      hemi.current.intensity = (1.1 + dawn * 1.0) * (0.22 + 0.78 * outside);
    }
    gl.toneMappingExposure = (1.05 + 0.3 * inside) * (1 - 0.08 * dawn);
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
