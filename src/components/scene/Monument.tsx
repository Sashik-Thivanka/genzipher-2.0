"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { PARTNER_TIERS } from "./layout";
import type { Materials } from "./materials";
import { capstoneAt, capstoneGeometry, monumentStone, sandCove, sandCoves } from "./masonry";
import { createSandMaterial, withTempleShading } from "./shaders";
import { gildTextures, monumentStoneTextures } from "./textures";

/**
 * Chapter 7: the partners' monument on the dawn terrace. Three courses of dressed sandstone step back
 * toward the pyramids from a low foundation, one block per sponsor slot, each carved on its front with
 * the sponsor's logo, its label and its name: the title partner on top under a gold-leafed pyramidion
 * that catches the sunrise, the pair below it, the categorical partners along the base. The blocks'
 * arrises are worn round and chipped, their stone bedded and pitted by the wind, and sand lies in the
 * corners of the steps.
 */
export function Monument({ materials: m, carve }: { materials: Materials; carve: CarveTier }) {
  const stone = useMemo(() => {
    const tex = monumentStoneTextures(1024);
    const geometry = monumentStone();
    const material = withTempleShading(
      new THREE.MeshLambertMaterial({ map: tex.map, bumpMap: tex.height, bumpScale: 2.5, vertexColors: true }),
      { contact: true, detail: m.tabletDetail },
    );
    return { tex, geometry, material };
  }, [m.tabletDetail]);
  const cap = useMemo(() => {
    const tex = gildTextures(512);
    return {
      tex,
      geometry: capstoneGeometry(),
      material: new THREE.MeshPhongMaterial({ map: tex.map, bumpMap: tex.height, bumpScale: 1.2, specular: "#ffe3a0", shininess: 80, emissive: "#2a1804" }),
    };
  }, []);
  const sand = useMemo(() => createSandMaterial(m.sandPhoto), [m.sandPhoto]);
  const coves = useMemo(() => sandCoves().map((c, i) => ({ ...c, geometry: sandCove(c.length, c.height, c.depth, 7 + i) })), []);
  useEffect(
    () => () => {
      stone.geometry.dispose();
      stone.material.dispose();
      stone.tex.map.dispose();
      stone.tex.height.dispose();
    },
    [stone],
  );
  useEffect(
    () => () => {
      cap.geometry.dispose();
      cap.material.dispose();
      cap.tex.map.dispose();
      cap.tex.height.dispose();
    },
    [cap],
  );
  useEffect(
    () => () => {
      coves.forEach((c) => c.geometry.dispose());
      sand.mat.dispose();
    },
    [coves, sand],
  );
  const surfaces = useMemo(() => PARTNER_TIERS.map((_, i) => SURFACES.find((s) => s.id === `partner-${i}`)!), []);

  return (
    <group>
      <mesh geometry={stone.geometry} material={stone.material} castShadow receiveShadow />
      <mesh geometry={cap.geometry} material={cap.material} position={capstoneAt()} castShadow />
      {surfaces.map((surface) => (
        <CarvedFace key={surface.id} surface={surface} createMaterial={m.createCarved} base={m.tabletPhoto.map.image as ImageBitmap} carve={carve} />
      ))}
      {coves.map((c, i) => (
        <mesh key={i} geometry={c.geometry} material={sand.mat} position={c.at} receiveShadow />
      ))}
    </group>
  );
}
