"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/random";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { type Face, PILLAR_TOP, PILLARS } from "./layout";
import type { Materials } from "./materials";
import { usePointerNdc } from "./pointer";
import { rig } from "./rig";
import { pillarRise } from "./rise";
import { createPourMaterial, pourGeometry } from "./sand/pour";
import { withTempleShading } from "./shaders";
import { ARTIFACT_HEIGHT, ARTIFACT_KIND, ARTIFACT_SCALE, type ArtifactParts } from "./artifacts";
import { relicMaterials } from "./relics";

/** The cap and the artifact's plinth on top of each shaft. */
const CAP = PILLAR_TOP.cap;
const PLINTH = PILLAR_TOP.plinth;
/** How far below the floor a buried pillar sinks: shaft, cap, plinth and artifact all out of sight. */
const bury = (height: number) => height + CAP + PLINTH + ARTIFACT_HEIGHT + 0.1;
const HOVER_TURN = THREE.MathUtils.degToRad(15);
/**
 * Each artifact turns slowly to and fro about its heading, never showing the hall its back: the king
 * faces the hall; Anubis and Sobek, either side, turn in toward him, so their muzzles show in profile.
 */
const SWAY = THREE.MathUtils.degToRad(20);
const HEADING: Record<1 | 2 | 3, number> = { 1: 0, 2: THREE.MathUtils.degToRad(32), 3: THREE.MathUtils.degToRad(-32) };

/** The capital band's height, and how far it and each course above it stand out from the shaft. */
const BAND = 0.08;
const BAND_OUT = 0.025;
const COURSES_OUT = [0.05, 0.09, 0.12];

/**
 * A shaft's cap, from the shaft's top (y 0) up to the artifact's plinth (y CAP): a capital band proud of
 * the shaft (group 1: gold on first place's pillar, painted on the others), then three stone courses
 * stepping out to the abacus (group 0).
 */
export function capGeometry(radius: number): THREE.BufferGeometry {
  const box = (out: number, y: number, h: number) => new THREE.BoxGeometry(2 * (radius + out), h, 2 * (radius + out)).translate(0, y + h / 2, 0);
  const course = (CAP - BAND) / COURSES_OUT.length;
  const steps = COURSES_OUT.map((out, i) => box(out, BAND + i * course, course));
  const courses = mergeGeometries(steps, false)!;
  const band = box(BAND_OUT, 0, BAND);
  const merged = mergeGeometries([courses, band], true)!;
  [...steps, courses, band].forEach((g) => g.dispose());
  return merged;
}

/** A shaft with its carved panel (group 0) on the face toward the hall, in that face's frame. Its cap is its own mesh. */
function shaftGeometry(face: Face, radius: number, height: number, faceY: number) {
  const r = radius;
  const body = new THREE.BoxGeometry(2 * r, height, 2 * r).translate(0, height / 2 - faceY, -r);
  const plinth = new THREE.BoxGeometry(1.02, PLINTH, 1.02).translate(0, height - faceY + CAP + PLINTH / 2, -r);
  const stone = mergeGeometries([body, plinth].map((g) => g.toNonIndexed()), false)!;
  const panel = new THREE.PlaneGeometry(face.w, face.h).toNonIndexed().translate(0, 0, 0.003);
  const merged = mergeGeometries([panel, stone], true)!;
  [body, plinth, stone, panel].forEach((g) => g.dispose());
  return merged;
}

/** Cracks in the floor round a pillar's foot: dark, branching lines on a transparent square. */
function crackTexture(seed: number) {
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d")!;
  const rand = rng(seed);
  ctx.strokeStyle = "rgba(20, 12, 6, 0.85)";
  ctx.lineCap = "round";
  const crack = (x: number, y: number, a: number, len: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < len; s += 6) {
      a += (rand() - 0.5) * 0.6;
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      ctx.lineTo(x, y);
      if (rand() < 0.07 && w > 0.8) crack(x, y, a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6), len * 0.45, w * 0.6);
    }
    ctx.stroke();
  };
  // From the shaft's square edge (the middle third of the texture) outward.
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const x = N / 2 + Math.cos(a) * N * 0.2;
    const y = N / 2 + Math.sin(a) * N * 0.2;
    crack(x, y, a, 40 + rand() * 50, 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type Props = {
  materials: Materials;
  carve: CarveTier;
  grains: number;
  still: boolean;
  /** The sculpted artifacts (artifacts.ts), one per place; World owns and disposes them. */
  artifacts: Record<1 | 2 | 3, ArtifactParts>;
};

/**
 * Chapter 6: the prize chamber. Three square pillars rise from its floor as
 * the camera enters, third place first, first place last and tallest in the
 * middle; sand pours off their tops and the floor cracks round their feet.
 * Each carries its prize carved on the face toward the hall and on top an
 * artifact after the great funerary masks (artifacts.ts): the boy king's
 * gold mask for first place, Anubis for second, Sobek for third. Each turns
 * slowly to and fro, and toward a hovering pointer.
 */
export function Pillars({ materials: m, carve, grains, still, artifacts }: Props) {
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);
  const pillars = useMemo(
    () =>
      PILLARS.map((p) => {
        const crack = crackTexture(17 + p.place * 5);
        return {
          p,
          surface: SURFACES.find((s) => s.id === `pillar-${p.place}`)!,
          parts: artifacts[p.place],
          relic: relicMaterials(ARTIFACT_KIND[p.place]),
          cap: capGeometry(p.radius),
          stone: { build: (face: Face) => shaftGeometry(face, p.radius, p.height, p.faceY), material: m.tabletStone },
          crack,
          crackMat: withTempleShading(
            new THREE.MeshLambertMaterial({ map: crack, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
            { contact: false },
          ),
          pour: createPourMaterial("#c9ab7c"),
          pourGeo: pourGeometry(p.radius, grains, 71 + p.place),
          // Each starts at its own point in the sway.
          phase: p.place * 2.1,
          hover: 0,
        };
      }),
    [m.tabletStone, grains, artifacts],
  );
  useEffect(
    () => () => {
      for (const x of pillars) {
        x.relic.forEach((r) => r.dispose());
        x.cap.dispose();
        x.crack.dispose();
        x.crackMat.dispose();
        x.pour.dispose();
        x.pourGeo.dispose();
      }
    },
    [pillars],
  );

  const band = useMemo(() => withTempleShading(new THREE.MeshLambertMaterial({ color: "#8a4a2c" }), { contact: false }), []);
  // First place's capital band is gilt.
  const gilt = useMemo(() => new THREE.MeshPhongMaterial({ color: "#c9982c", specular: "#ffe7a8", shininess: 70, emissive: "#3b2405" }), []);
  useEffect(
    () => () => {
      band.dispose();
      gilt.dispose();
    },
    [band, gilt],
  );

  const lifts = useRef<(THREE.Group | null)[]>([]);
  const relics = useRef<(THREE.Group | null)[]>([]);
  const pointer = usePointerNdc();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const sphere = useMemo(() => new THREE.Sphere(), []);
  const ndc = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    const fov = (camera as THREE.PerspectiveCamera).fov;
    const size = (0.012 * height * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    if (pointer.current) ray.setFromCamera(pointer.current, camera);
    pillars.forEach((x, i) => {
      const rise = pillarRise(x.p.place, rig.progress);
      const lift = lifts.current[i];
      if (lift) {
        lift.position.y = -(1 - rise) * bury(x.p.height);
        lift.visible = rise > 0.001;
      }
      x.crackMat.opacity = THREE.MathUtils.smoothstep(rise, 0, 0.12);
      // Sand pours while the pillar moves.
      const moving = rise > 0 && rise < 1 ? Math.min(1, rise / 0.08, (1 - rise) / 0.15) : 0;
      x.pour.uniforms.uOn.value = still ? 0 : moving;
      x.pour.uniforms.uTop.value = Math.max(0, (lift?.position.y ?? 0) + x.p.height + CAP);
      x.pour.uniforms.uTime.value = rig.time;
      x.pour.uniforms.uSize.value = size;

      const t = relics.current[i];
      if (!t) return;
      // Hovered: turn up to 15° toward the pointer, then drift back to the slow sway.
      let want = 0;
      if (pointer.current && rise > 0.99) {
        sphere.set(t.getWorldPosition(ndc).setY(ndc.y + ARTIFACT_HEIGHT * 0.5), ARTIFACT_HEIGHT * 0.55);
        if (ray.ray.intersectsSphere(sphere)) {
          const centre = ndc.project(camera).x;
          want = THREE.MathUtils.clamp((pointer.current.x - centre) * 8, -1, 1) * HOVER_TURN;
        }
      }
      x.hover += (want - x.hover) * Math.min(1, delta * 6);
      if (!still && !(want !== 0)) x.phase += delta * 0.32;
      t.rotation.y = HEADING[x.p.place] + (still ? 0 : Math.sin(x.phase) * SWAY) + x.hover;
    });
  });

  return (
    <group>
      {pillars.map((x, i) => (
        <group key={x.p.place}>
          <group
            ref={(g) => {
              lifts.current[i] = g;
            }}
          >
            <CarvedFace surface={x.surface} createMaterial={m.createCarved} base={m.tabletPhoto.map.image as ImageBitmap} carve={carve} stone={x.stone} />
            {/* Gold stays the honour colour: first place's capital band is gilt, the others' painted. */}
            <mesh geometry={x.cap} material={[m.tabletStone, x.p.place === 1 ? gilt : band]} position={[x.p.x, x.p.height, x.p.z]} castShadow receiveShadow />
            <group
              ref={(t) => {
                relics.current[i] = t;
              }}
              position={[x.p.x, x.p.height + CAP + PLINTH, x.p.z]}
              scale={ARTIFACT_SCALE}
            >
              {x.parts.map((g, s) => (g ? <mesh key={s} geometry={g} material={x.relic[s]} castShadow receiveShadow /> : null))}
            </group>
          </group>
          <mesh material={x.crackMat} position={[x.p.x, 0.02, x.p.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[x.p.radius * 5, x.p.radius * 5]} />
          </mesh>
          <points geometry={x.pourGeo} material={x.pour} position={[x.p.x, 0, x.p.z]} frustumCulled={false} />
        </group>
      ))}
    </group>
  );
}
