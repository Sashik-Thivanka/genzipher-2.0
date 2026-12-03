"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import type { Face } from "./layout";
import { STELA } from "./layout";
import type { Materials } from "./materials";
import { createSandMaterial } from "./shaders";
import { STELA_RIM, stelaGeometry } from "./stela";

/** Ground level along the avenue. */
const GROUND = -0.25;
const AVENUE = SURFACES.filter((s) => s.id === "about" || s.id === "chapter");

/** A low drift of sand: a squashed dome, paler on its crest. */
function driftGeometry() {
  const g = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const crest = new THREE.Color("#d8bd92");
  const foot = new THREE.Color("#a5845c");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(foot).lerp(crest, pos.getY(i));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * Chapters 1–2: two stelae beside the avenue of sphinxes, turned to the road,
 * the about copy carved into each, sand drifted against their feet.
 */
export function Tablets({ materials: m, maxTexelsPerM }: { materials: Materials; maxTexelsPerM: number }) {
  const sand = useMemo(() => createSandMaterial(m.sandPhoto), [m.sandPhoto]);
  const drift = useMemo(() => driftGeometry(), []);
  const stones = useMemo(
    () =>
      AVENUE.map((_, i) => ({
        build: (face: Face) => stelaGeometry(face, STELA.depth, 11 + i * 7),
        material: m.tabletStone,
      })),
    [m.tabletStone],
  );
  const base = m.tabletPhoto.map.image as ImageBitmap;

  return (
    <group>
      {AVENUE.map((s, i) => {
        const [rx, ry, rz] = s.rotation;
        const halfW = s.faces.wide.w / 2 + STELA_RIM;
        const groundY = GROUND - s.center[1];
        return (
          <group key={s.id}>
            <CarvedFace surface={s} createMaterial={m.createCarved} base={base} maxTexelsPerM={maxTexelsPerM} stone={stones[i]} />
            {/* Drifts banked against the front and back of the stela. */}
            <group position={s.center} rotation={[rx, ry, rz, "YXZ"]}>
              <mesh geometry={drift} material={sand.mat} position={[0, groundY, 0.35]} scale={[halfW + 0.9, 0.55, 1.1]} />
              <mesh geometry={drift} material={sand.mat} position={[0.4, groundY, -STELA.depth - 0.2]} scale={[halfW + 0.6, 0.4, 0.9]} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
