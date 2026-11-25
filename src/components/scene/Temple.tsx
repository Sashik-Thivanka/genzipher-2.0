"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { site } from "@/content/site";
import { batter, box, columnGeometry, merge, worldUV } from "./geometry";
import type { Materials } from "./materials";
import { numeralTexture, wingedSunTexture } from "./textures";
import {
  CORRIDOR,
  CORRIDOR_COLUMN_Z,
  EAST_DOOR,
  GATE_Z,
  HALL,
  HALL_COLUMN_X,
  HALL_COLUMN_Z,
  PYLON,
  SCALE,
  smooth,
} from "./layout";

const TILE = 8;

/** Pylon, corridor, gates, hall and door frames: everything carved, merged into one mesh. */
function buildStone() {
  const { z, towerW, towerH, depth, door, gateTop } = PYLON;
  const parts: THREE.BufferGeometry[] = [];

  // Pylon: two battered towers either side of the gate, each with a cornice.
  for (const side of [-1, 1]) {
    const x = side * (door / 2 + towerW / 2);
    parts.push(batter(new THREE.BoxGeometry(towerW, towerH, depth), 0.84, 0.78).translate(x, towerH / 2, z));
    parts.push(box(towerW * 0.84 + 0.9, 1.3, depth * 0.78 + 0.9, x, towerH + 0.6, z));
  }
  // The gateway block between the towers, and its cornice.
  parts.push(box(door + 1.8, gateTop - 12, depth - 1, 0, 12 + (gateTop - 12) / 2, z));
  parts.push(box(door + 2.6, 0.9, depth - 0.4, 0, gateTop + 0.4, z));

  // Corridor walls and the architraves over each colonnade.
  const len = CORRIDOR.zStart - CORRIDOR.zEnd;
  const cz = (CORRIDOR.zStart + CORRIDOR.zEnd) / 2;
  for (const side of [-1, 1]) {
    parts.push(box(0.8, CORRIDOR.height, len, side * (CORRIDOR.halfW + 0.4), CORRIDOR.height / 2, cz));
    parts.push(box(1.8, 0.8, len, side * CORRIDOR.columnX, CORRIDOR.height - 0.4, cz));
  }

  // The five gates: jambs, lintel and cornice.
  for (const gz of GATE_Z) {
    for (const side of [-1, 1]) parts.push(box(1.3, 9.4, 1.8, side * 3.45, 4.7, gz));
    parts.push(box(8.2, 1.6, 2.0, 0, 10.2, gz));
    parts.push(box(8.8, 0.45, 2.3, 0, 11.22, gz));
  }

  // Hall: front wall around the corridor opening, back wall around the east door.
  const H = HALL.height;
  const sideW = HALL.halfW + 0.5 - CORRIDOR.halfW - 0.8;
  for (const side of [-1, 1]) {
    parts.push(box(sideW, H, 1, side * (CORRIDOR.halfW + 0.8 + sideW / 2), H / 2, HALL.zStart - 0.5));
    const backW = HALL.halfW + 0.5 - EAST_DOOR.halfW;
    parts.push(box(backW, H, 1, side * (EAST_DOOR.halfW + backW / 2), H / 2, HALL.zEnd - 0.5));
  }
  parts.push(box(2 * (CORRIDOR.halfW + 0.8), H - CORRIDOR.height, 1, 0, (H + CORRIDOR.height) / 2, HALL.zStart - 0.5));
  parts.push(box(2 * EAST_DOOR.halfW, H - EAST_DOOR.height, 1, 0, (H + EAST_DOOR.height) / 2, HALL.zEnd - 0.5));

  // Architraves over the hall's four colonnades.
  const hallColLen = HALL_COLUMN_Z[0] - HALL_COLUMN_Z[HALL_COLUMN_Z.length - 1] + 6;
  const hallColZ = (HALL_COLUMN_Z[0] + HALL_COLUMN_Z[HALL_COLUMN_Z.length - 1]) / 2;
  for (const x of HALL_COLUMN_X) parts.push(box(1.9, H - 11.6 * 1.35, hallColLen, x, (H + 11.6 * 1.35) / 2, hallColZ));

  return worldUV(merge(parts), TILE);
}

/** The hall's side walls carry the procession of gods. */
function buildFrieze() {
  const len = HALL.zStart - HALL.zEnd;
  const cz = (HALL.zStart + HALL.zEnd) / 2;
  const parts = [-1, 1].map((side) => box(1, HALL.height, len, side * (HALL.halfW + 0.5), HALL.height / 2, cz));
  return worldUV(merge(parts), HALL.height / 2);
}

function buildCeilings() {
  const parts: THREE.BufferGeometry[] = [];
  const len = CORRIDOR.zStart - CORRIDOR.zEnd;
  parts.push(box(2 * CORRIDOR.halfW + 1.6, 0.8, len, 0, CORRIDOR.height + 0.4, (CORRIDOR.zStart + CORRIDOR.zEnd) / 2));

  // Hall ceiling with an open oculus over the scale.
  const { halfW, height, oculus, zStart, zEnd } = HALL;
  const hz = (zStart + zEnd) / 2;
  const hl = zStart - zEnd;
  const y = height + 0.4;
  const sz = SCALE.z;
  for (const side of [-1, 1]) {
    const w = halfW + 0.5 - oculus;
    parts.push(box(w, 0.8, hl, side * (oculus + w / 2), y, hz));
  }
  const front = zStart - (sz + oculus);
  const back = sz - oculus - zEnd;
  parts.push(box(2 * oculus, 0.8, front, 0, y, zStart - front / 2));
  parts.push(box(2 * oculus, 0.8, back, 0, y, zEnd + back / 2));
  return worldUV(merge(parts), 4);
}

function buildFloors() {
  const parts = [
    box(7, 0.3, 76, 0, -0.14, -2), // avenue paving
    box(36, 0.3, 14, 0, -0.14, -33), // pylon forecourt
    box(2 * CORRIDOR.halfW + 1.6, 0.4, CORRIDOR.zStart - CORRIDOR.zEnd + 4, 0, -0.18, (CORRIDOR.zStart + CORRIDOR.zEnd) / 2),
    box(2 * HALL.halfW + 1, 0.4, HALL.zStart - HALL.zEnd, 0, -0.18, (HALL.zStart + HALL.zEnd) / 2),
    box(18, 0.4, 26, 0, -0.18, -166), // dawn terrace
  ];
  return worldUV(merge(parts), 4);
}

/** Column transforms: the corridor's two colonnades, then the hall's four (larger). */
function columnMatrices() {
  const out: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  for (const z of CORRIDOR_COLUMN_Z) {
    for (const side of [-1, 1]) out.push(m.clone().makeTranslation(side * CORRIDOR.columnX, 0, z));
  }
  const s = new THREE.Matrix4().makeScale(1.35, 1.35, 1.35);
  for (const x of HALL_COLUMN_X) {
    for (const z of HALL_COLUMN_Z) out.push(new THREE.Matrix4().makeTranslation(x, 0, z).multiply(s));
  }
  return out;
}

type Props = { materials: Materials; radial: number };

export function Temple({ materials: m, radial }: Props) {
  const geo = useMemo(
    () => ({
      stone: buildStone(),
      frieze: buildFrieze(),
      ceilings: buildCeilings(),
      floors: buildFloors(),
      column: columnGeometry(radial),
    }),
    [radial],
  );
  const columns = useMemo(() => columnMatrices(), []);
  const columnMesh = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = columnMesh.current;
    if (!mesh) return;
    columns.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [columns]);

  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  return (
    <group>
      <mesh geometry={geo.stone} material={m.stone} />
      <mesh geometry={geo.frieze} material={m.frieze} />
      <mesh geometry={geo.ceilings} material={m.ceiling} />
      <mesh geometry={geo.floors} material={m.floor} />
      <instancedMesh ref={columnMesh} args={[geo.column, m.stone, columns.length]} frustumCulled={false} />
      <WingedSuns />
      <GatePlates />
    </group>
  );
}

/** Winged sun discs over the pylon gate and both faces of the east door. */
function WingedSuns() {
  const tex = useMemo(() => wingedSunTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, color: "#e8c26a", fog: true }),
    [tex],
  );
  return (
    <group>
      <mesh position={[0, 14.2, PYLON.z + (PYLON.depth - 1) / 2 + 0.02]} material={mat}>
        <planeGeometry args={[6.2, 1.16]} />
      </mesh>
      <mesh position={[0, 15.1, HALL.zEnd + 0.02]} material={mat}>
        <planeGeometry args={[8.6, 1.6]} />
      </mesh>
      <mesh position={[0, 15.1, HALL.zEnd - 1.02]} rotation={[0, Math.PI, 0]} material={mat}>
        <planeGeometry args={[8.6, 1.6]} />
      </mesh>
    </group>
  );
}

/**
 * Each gate's numeral plate. It glows brighter as the camera approaches,
 * the 3D side of the timeline lighting up.
 */
function GatePlates() {
  const plates = useMemo(
    () =>
      site.timeline.phases.map((p) => {
        const map = numeralTexture(p.numeral);
        return { map, mat: new THREE.MeshBasicMaterial({ map, color: new THREE.Color(0.3, 0.3, 0.3) }) };
      }),
    [],
  );
  useEffect(
    () => () =>
      plates.forEach((p) => {
        p.map.dispose();
        p.mat.dispose();
      }),
    [plates],
  );

  useFrame(({ camera }) => {
    plates.forEach((p, i) => {
      const open = smooth(GATE_Z[i] + 22, GATE_Z[i] + 6, camera.position.z);
      p.mat.color.setScalar(0.3 + open * 0.95);
    });
  });

  return (
    <group>
      {plates.map((p, i) => (
        <mesh key={i} position={[0, 10.2, GATE_Z[i] + 1.02]} material={p.mat}>
          <planeGeometry args={[2.3, 1.15]} />
        </mesh>
      ))}
    </group>
  );
}
