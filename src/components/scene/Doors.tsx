"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CarvedFace } from "./carve/CarvedFace";
import type { Face } from "./carve/layout";
import type { Carving } from "./carve/paint";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { DOOR, DOOR_Z, gateIgnition } from "./layout";
import type { Materials } from "./materials";
import { createSandMaterial, withTempleShading } from "./shaders";
import { createCrumbleMaterial, crumbleAt, crumbleGeometry, heapScale, keepCarving, slabGeometry, withDissolve } from "./sand/crumble";

const DOORS = SURFACES.filter((s) => s.id.startsWith("door-"));
/** Doors further than this from the camera draw no grains. */
const GRAIN_REACH = 30;
/** Of a door's grains, the share that come off the letters (the rest from the slab). */
const LETTER_SHARE = 0.7;
/** A grain's diameter in metres. */
const GRAIN_M = 0.014;

type Props = { materials: Materials; carve: CarveTier; grains: number; still: boolean };

/**
 * Chapter 4: six slabs sealing the corridor's doors, each carved with its
 * milestone. As the camera walks on from a door's reading spot the slab
 * breaks into sand, letters first, top down, and leaves a heap; scrolling
 * back rebuilds it exactly (everything is a function of camera z).
 */
export function Doors({ materials: m, carve, grains, still }: Props) {
  const dpr = useThree((s) => s.viewport.dpr);
  const height = useThree((s) => s.size.height);
  const sand = useMemo(() => createSandMaterial(m.sandPhoto), [m.sandPhoto]);
  const heap = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      c.set("#9c7c55").lerp(new THREE.Color("#d3b88d"), g.attributes.position.getY(i));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);

  // Per door: the grains' material (its uT drives the slab's dissolve too) and the slab's own stone.
  const doors = useMemo(
    () =>
      DOORS.map((surface, i) => {
        const grainsMat = createCrumbleMaterial("#b98f5c");
        const u = grainsMat.uniforms;
        const slab = withDissolve(
          withTempleShading(new THREE.MeshLambertMaterial({ color: "#dcc6a2" }), { contact: true, detail: m.tabletDetail }),
          u,
          1,
          DOOR.height,
        );
        return {
          surface,
          z: DOOR_Z[i],
          u,
          grainsMat,
          slab,
          createMaterial: () => withDissolve(m.createCarved(), u, 0, DOOR.height),
          stone: { build: (face: Face) => slabGeometry(face), material: slab },
        };
      }),
    [m],
  );
  useEffect(
    () => () => {
      for (const d of doors) {
        d.grainsMat.dispose();
        d.slab.dispose();
      }
      sand.mat.dispose();
      heap.dispose();
    },
    [doors, sand, heap],
  );

  const points = useRef<(THREE.Object3D | null)[]>([]);
  const heaps = useRef<(THREE.Mesh | null)[]>([]);
  const geometries = useRef<(THREE.BufferGeometry | null)[]>([]);

  const letterGrains = Math.round(grains * LETTER_SHARE);
  const onCarving = useCallback(
    (i: number, carving: Carving | null, face: Face) => {
      geometries.current[i]?.dispose();
      geometries.current[i] = carving ? crumbleGeometry(carving.grains, face, 101 + i * 13, grains - letterGrains) : null;
      const p = points.current[i];
      if (p) (p as THREE.Points).geometry = geometries.current[i] ?? new THREE.BufferGeometry();
    },
    [grains, letterGrains],
  );
  useEffect(() => () => geometries.current.forEach((g) => g?.dispose()), []);

  // A door that has crumbled frees its carving's textures; walking back paints it again.
  const [kept, setKept] = useState<readonly boolean[]>(() => DOORS.map(() => true));
  const keptNow = useRef(kept);

  useFrame(({ camera }) => {
    const cz = camera.position.z;
    if (doors.some((d, i) => keepCarving(d.z, cz) !== keptNow.current[i])) {
      keptNow.current = doors.map((d) => keepCarving(d.z, cz));
      setKept(keptNow.current);
    }
    // Pixels per metre at 1 m: grains keep their real size at any fov and resolution.
    const fov = (camera as THREE.PerspectiveCamera).fov;
    const size = (GRAIN_M * height * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    doors.forEach((d, i) => {
      let t = crumbleAt(d.z, cz);
      // Reduced motion: sealed until the camera cuts past, then gone.
      if (still) t = t > 0.5 ? 1 : 0;
      d.u.uT.value = t;
      d.u.uSize.value = size;
      const near = Math.abs(cz - d.z) < GRAIN_REACH;
      const p = points.current[i];
      if (p) p.visible = !still && near && t > 0 && t < 1.02;
      const h = heaps.current[i];
      if (h) {
        const k = heapScale(t);
        h.visible = k > 0.001;
        h.scale.set(DOOR.halfW * (0.75 + 0.25 * k), 0.9 * k, 1.6 * (0.6 + 0.4 * k));
      }
    });
  });

  return (
    <group>
      {doors.map((d, i) => {
        const [rx, ry, rz] = d.surface.rotation;
        return (
          <group key={d.surface.id}>
            <CarvedFace
              surface={d.surface}
              createMaterial={d.createMaterial}
              base={m.tabletPhoto.map.image as ImageBitmap}
              carve={carve}
              paint={kept[i]}
              grainCount={still ? 0 : letterGrains}
              // The carving glows with its lamps: dim while they are unlit, so it never shows through the copy ahead of it.
              glowAt={(cz) => 0.15 + 0.85 * gateIgnition(d.z, cz)}
              onCarving={(c, f) => onCarving(i, c, f)}
              stone={d.stone}
            />
            <group position={d.surface.center} rotation={[rx, ry, rz, "YXZ"]}>
              <points
                ref={(p) => {
                  points.current[i] = p;
                }}
                material={d.grainsMat}
                frustumCulled={false}
                visible={false}
              />
            </group>
            <mesh
              ref={(h) => {
                heaps.current[i] = h;
              }}
              geometry={heap}
              material={sand.mat}
              position={[0, -0.05, d.z + 1.4]}
              visible={false}
            />
          </group>
        );
      })}
    </group>
  );
}
