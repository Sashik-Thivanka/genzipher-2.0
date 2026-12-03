"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LAMP, lampDistance, roomAt } from "./lamp";
import { rig } from "./rig";

const OIL_LAMP = new THREE.Color(1.0, 0.6, 0.3);

/**
 * The lamp the visitor carries through the temple. With a mouse it goes
 * where the pointer points; on touch screens it sits just below the centre
 * of the view. Each frame a ray from the camera finds the wall, floor or
 * ceiling it meets and the lamp floats just short of it, so its light rakes
 * across the carvings. It eases after the pointer like a hand-held flame and
 * fades out in the open air, where the moon and the braziers take over.
 */
export function VisitorLamp() {
  const camera = useThree((s) => s.camera);
  const state = useMemo(
    () => ({
      ndc: new THREE.Vector2(0, -0.15),
      ray: new THREE.Raycaster(),
      target: new THREE.Vector3(),
      pos: new THREE.Vector3(0, -100, 0),
      placed: false,
    }),
    [],
  );

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      state.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [state]);

  useFrame((_, dt) => {
    state.ray.setFromCamera(state.ndc, camera);
    const { origin, direction } = state.ray.ray;
    const room = roomAt(origin.z, origin.x);
    // Inside the temple, and outdoors where a carved stela stands to be read.
    const strength = Math.max(rig.inside, room?.outdoor ?? 0);
    if (strength <= 0.001) {
      (LAMP.gzLampColor.value as THREE.Color).setRGB(0, 0, 0);
      state.placed = false;
      return;
    }

    state.target.copy(origin).addScaledVector(direction, lampDistance(origin, direction, room));

    // Ease toward the target (snap on the first frame indoors).
    const k = state.placed ? 1 - Math.exp(-6 * Math.min(dt, 0.1)) : 1;
    state.pos.lerp(state.target, k);
    state.placed = true;
    LAMP.gzLampPos.value.copy(state.pos);

    const t = rig.time;
    const flicker = rig.still ? 1 : 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.7);
    (LAMP.gzLampColor.value as THREE.Color).copy(OIL_LAMP).multiplyScalar(4.5 * strength * flicker);
  });

  return null;
}
