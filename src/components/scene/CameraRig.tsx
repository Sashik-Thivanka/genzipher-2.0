"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { journey, setGateShots, shotForChapter } from "@/lib/journey";
import { rig } from "./rig";
import { DOOR_SHOTS, smooth, zones } from "./layout";
import { pathPose } from "./path";

/** Frame-rate independent exponential approach. */
const damp = (from: number, to: number, lambda: number, dt: number) => from + (to - from) * (1 - Math.exp(-lambda * dt));

const _p = new THREE.Vector3();
const _t = new THREE.Vector3();

type Props = {
  /** Reduced motion: cut between shots instead of travelling. */
  still: boolean;
  /** Jump straight to the scroll position with no opening dolly (review screenshots). */
  instant: boolean;
};

/**
 * Drives the camera along one continuous path through the shots.
 * Scroll sets the target progress; the rig eases toward it, so wheel ticks
 * and flicks become a glide. Adds a slow opening dolly, a little pointer
 * parallax on desktop, and steps back on tall screens so subjects stay in
 * frame.
 */
export function CameraRig({ still, instant }: Props) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  // Tell the page where the camera stands before each door, so scrolling to
  // milestone N brings the camera to door N as its torches light.
  useEffect(() => {
    setGateShots([...DOOR_SHOTS]);
    return () => setGateShots([]);
  }, []);

  const state = useMemo(() => ({ intro: instant || still ? 1 : 0, mx: 0, my: 0, tmx: 0, tmy: 0 }), [instant, still]);

  useEffect(() => {
    rig.still = still;
    if (still) rig.shot = shotForChapter(journey.active);
    if (instant || still) rig.progress = still ? rig.shot : journey.target;
  }, [instant, still]);

  // Pointer parallax for mouse and trackpad only.
  useEffect(() => {
    if (still || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      state.tmx = (e.clientX / window.innerWidth) * 2 - 1;
      state.tmy = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [still, state]);

  useFrame((_, dt) => {
    const delta = Math.min(dt, 0.1);
    rig.time += delta;

    const target = still ? rig.shot : journey.target;
    const before = rig.progress;
    rig.progress = still ? target : damp(rig.progress, target, 3.2, delta);
    rig.moving = Math.abs(rig.progress - target) > 0.0005 || Math.abs(before - rig.progress) > 0.0001 || state.intro < 1;

    const z = zones(rig.progress);
    rig.inside = z.inside;
    rig.dawn = z.dawn;

    // The composed pose along the path, built for this viewport (reading shots fitted; see path.ts).
    const pose = pathPose(rig.progress, { w: size.width, h: size.height });
    _p.set(...pose.p);
    _t.set(...pose.t);
    let fov = pose.fov;

    // Opening dolly: a long lens easing in from further back.
    if (state.intro < 1) {
      state.intro = Math.min(1, state.intro + delta / 3.2);
      const io = 1 - smooth(0, 1, state.intro);
      _p.z += io * 9;
      _p.y += io * 1.6;
      fov += io * 6;
    }

    // Hand-held drift that follows the pointer; quieter once indoors.
    state.mx = damp(state.mx, state.tmx, 2.2, delta);
    state.my = damp(state.my, state.tmy, 2.2, delta);
    const par = 1 - rig.inside * 0.6;
    _p.x += state.mx * 0.7 * par;
    _p.y -= state.my * 0.35 * par;

    camera.position.copy(_p);
    camera.lookAt(_t);
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, -1);

  return null;
}
