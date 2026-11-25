"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { obeliskGeometry, pyramidionGeometry, sphinxGeometry } from "./geometry";
import type { Materials } from "./materials";
import { OBELISKS, PYRAMIDS, SPHINX_X, SPHINX_Z } from "./layout";

const ridge = (v: number) => 1 - Math.abs(Math.sin(v));

/** Dune height at (x, z): wind-sharpened ridges over long swells, flattened where the temple stands. */
export function duneHeight(x: number, z: number) {
  const h =
    5.2 * ridge(x * 0.011 + z * 0.006) * (0.65 + 0.35 * Math.sin(z * 0.004 + x * 0.002)) +
    2.1 * Math.sin(x * 0.031 - z * 0.019 + 1.7) +
    0.8 * Math.sin(x * 0.07 + z * 0.05);
  // Distance from the built area (avenue, temple, terrace) ramps the dunes in.
  const dx = Math.max(Math.abs(x) - 26, 0);
  const dz = Math.max(z - 44, -182 - z, 0);
  const d = Math.hypot(dx, dz);
  const t = Math.min(1, d / 46);
  const mask = t * t * (3 - 2 * t);
  return (h - 1.4) * mask - 0.25;
}

function buildDunes(segments: number) {
  const g = new THREE.PlaneGeometry(1500, 1500, segments, segments).rotateX(-Math.PI / 2).translate(0, 0, -260);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const crest = new THREE.Color("#e2bf86");
  const trough = new THREE.Color("#9a7445");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = duneHeight(x, z);
    pos.setY(i, y);
    const k = Math.min(1, Math.max(0, (y + 1.5) / 6.5));
    c.copy(trough).lerp(crest, k * 0.85 + 0.15 * Math.sin(x * 0.3 + z * 0.17) ** 2);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

type Props = { materials: Materials; segments: number };

export function Desert({ materials: m, segments }: Props) {
  const dunes = useMemo(() => buildDunes(segments), [segments]);
  const sand = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const pyramidMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#c49c62", flatShading: true }), []);

  const sphinx = useMemo(() => sphinxGeometry(), []);
  const sphinxRef = useRef<THREE.InstancedMesh>(null);
  const obelisk = useMemo(() => ({ shaft: obeliskGeometry(16), tip: pyramidionGeometry(16) }), []);
  const shaftRef = useRef<THREE.InstancedMesh>(null);
  const tipRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const m4 = new THREE.Matrix4();
    const flip = new THREE.Matrix4().makeRotationY(Math.PI);
    let i = 0;
    for (const z of SPHINX_Z) {
      sphinxRef.current?.setMatrixAt(i++, m4.makeTranslation(-SPHINX_X, 0, z));
      sphinxRef.current?.setMatrixAt(i++, new THREE.Matrix4().makeTranslation(SPHINX_X, 0, z).multiply(flip));
    }
    OBELISKS.forEach(([x, z, h], j) => {
      const mat = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeScale(1, h / 16, 1));
      shaftRef.current?.setMatrixAt(j, mat);
      tipRef.current?.setMatrixAt(j, mat);
    });
    [sphinxRef, shaftRef, tipRef].forEach((r) => {
      if (!r.current) return;
      r.current.instanceMatrix.needsUpdate = true;
      r.current.computeBoundingSphere();
    });
  }, []);

  useEffect(
    () => () => {
      [dunes, sphinx, obelisk.shaft, obelisk.tip].forEach((g) => g.dispose());
      sand.dispose();
      pyramidMat.dispose();
    },
    [dunes, sphinx, obelisk, sand, pyramidMat],
  );

  return (
    <group>
      <mesh geometry={dunes} material={sand} />
      {PYRAMIDS.map(([x, z, r, h]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <mesh position={[0, h / 2 - 2, 0]} material={pyramidMat}>
            <coneGeometry args={[r, h, 4, 1]} />
          </mesh>
          {/* Gilded capstone: catches the moon at night and the sun first at dawn. */}
          <mesh position={[0, h - 2 - h * 0.035, 0]} material={m.gold}>
            <coneGeometry args={[r * 0.072, h * 0.072, 4, 1]} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={sphinxRef} args={[sphinx, m.stone, SPHINX_Z.length * 2]} />
      <instancedMesh ref={shaftRef} args={[obelisk.shaft, m.stone, OBELISKS.length]} />
      <instancedMesh ref={tipRef} args={[obelisk.tip, m.gold, OBELISKS.length]} />
    </group>
  );
}
