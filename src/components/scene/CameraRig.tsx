"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { journey, setGateShots, shotForChapter } from "@/lib/journey";
import { rig } from "./rig";
import { aspectFix, DOOR, DOOR_Z, SHOT, SHOTS, smooth, zones } from "./layout";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Frame-rate independent exponential approach. */
const damp = (from: number, to: number, lambda: number, dt: number) => from + (to - from) * (1 - Math.exp(-lambda * dt));

const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _d = new THREE.Vector3();
const _tt = new THREE.Vector3();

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

  const curves = useMemo(() => {
    const p = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.p)), false, "catmullrom", 0.42);
    const t = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.t)), false, "catmullrom", 0.42);
    const tTall = new THREE.CatmullRomCurve3(
      SHOTS.map((s) => new THREE.Vector3(...(s.tTall ?? s.t))),
      false,
      "catmullrom",
      0.42,
    );
    return { p, t, tTall };
  }, []);

  // Tell the page where the camera stands before each gate, so scrolling to
  // phase N of the timeline brings the camera to gate N as its torches light.
  useEffect(() => {
    const N = SHOTS.length - 1;
    const at = new THREE.Vector3();
    const shots = DOOR_Z.map((gz) => {
      for (let p = SHOT.journey; p <= SHOT.hallEntry; p += 0.002) {
        if (curves.p.getPoint(p / N, at).z <= gz + DOOR.standoff) return p;
      }
      return SHOT.journey;
    });
    setGateShots(shots);
    return () => setGateShots([]);
  }, [curves]);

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

    // Position along the path; chapter i lands exactly on shot i.
    const N = SHOTS.length - 1;
    const u = clamp(rig.progress / N, 0, 1);
    curves.p.getPoint(u, _p);
    curves.t.getPoint(u, _t);
    const i = clamp(Math.floor(rig.progress), 0, N - 1);
    const f = clamp(rig.progress - i, 0, 1);
    let fov = SHOTS[i].fov + (SHOTS[i + 1].fov - SHOTS[i].fov) * f;
    const back = SHOTS[i].back + (SHOTS[i + 1].back - SHOTS[i].back) * f;

    // Tall screens: centre the subject, step back along the view axis, widen the lens.
    const nf = aspectFix(size.width / size.height);
    if (nf > 0) {
      curves.tTall.getPoint(u, _tt);
      _t.lerp(_tt, nf);
      _d.subVectors(_p, _t).normalize();
      _p.addScaledVector(_d, nf * back);
      fov *= 1 + nf * 0.36;
    }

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
