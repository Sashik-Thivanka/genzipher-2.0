"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { bandUV, batter, box, colossusGeometry, columnGeometry, merge, strut, worldUV } from "./geometry";
import {
  COLOSSI,
  CORRIDOR,
  CORRIDOR_COLUMN_Z,
  CHAMBER,
  DOOR_Z as GATE_Z,
  EAST_DOOR,
  HALL_DOOR,
  HALL,
  HALL_COLUMN_X,
  HALL_COLUMN_Z,
  MAST_X,
  gateIgnition,
  OCULUS,
  PYLON,
} from "./layout";
import type { Materials } from "./materials";
import { rig } from "./rig";
import { createPennantMaterial } from "./shaders";
import { numeralTexture, wingedSunTexture } from "./textures";

const TILE = 8;
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const TOP_X = 0.84;
const TOP_Z = 0.78;
const towerX = (side: number) => side * (PYLON.door / 2 + PYLON.towerW / 2);

/** Pylon, corridor, gates, hall and door frames: everything carved, merged into one mesh. */
function buildStone() {
  const { z, towerW, towerH, depth, door, gateTop } = PYLON;
  const parts: THREE.BufferGeometry[] = [];
  const v = (x: number, y: number, zz: number) => new THREE.Vector3(x, y, zz);

  for (const side of [-1, 1]) {
    const x = towerX(side);
    parts.push(batter(new THREE.BoxGeometry(towerW, towerH, depth), TOP_X, TOP_Z).translate(x, towerH / 2, z));
    // Torus moulding: a stone roll up every battered edge and along the top.
    const hw = towerW / 2;
    const hd = depth / 2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.push(strut(v(x + sx * hw, 0, z + sz * hd), v(x + sx * hw * TOP_X, towerH, z + sz * hd * TOP_Z), 0.3, 0.3, 6));
      }
    }
    const tx = hw * TOP_X;
    const td = hd * TOP_Z;
    const y = towerH - 0.25;
    parts.push(strut(v(x - tx, y, z + td), v(x + tx, y, z + td), 0.3, 0.3, 6));
    parts.push(strut(v(x - tx, y, z - td), v(x + tx, y, z - td), 0.3, 0.3, 6));
    parts.push(strut(v(x - tx, y, z - td), v(x - tx, y, z + td), 0.3, 0.3, 6));
    parts.push(strut(v(x + tx, y, z - td), v(x + tx, y, z + td), 0.3, 0.3, 6));
  }
  parts.push(box(door + 1.8, gateTop - 12, depth - 1, 0, 12 + (gateTop - 12) / 2, z));

  const len = CORRIDOR.zStart - CORRIDOR.zEnd;
  const cz = (CORRIDOR.zStart + CORRIDOR.zEnd) / 2;
  for (const side of [-1, 1]) {
    parts.push(box(0.8, CORRIDOR.height, len, side * (CORRIDOR.halfW + 0.4), CORRIDOR.height / 2, cz));
    parts.push(box(1.8, 0.8, len, side * CORRIDOR.columnX, CORRIDOR.height - 0.4, cz));
  }

  for (const gz of GATE_Z) {
    for (const side of [-1, 1]) parts.push(box(1.3, 9.4, 1.8, side * 3.45, 4.7, gz));
    parts.push(box(8.2, 1.6, 2.0, 0, 10.2, gz));
  }

  const H = HALL.height;
  const sideW = HALL.halfW + 0.5 - CORRIDOR.halfW - 0.8;
  for (const side of [-1, 1]) {
    parts.push(box(sideW, H, 1, side * (CORRIDOR.halfW + 0.8 + sideW / 2), H / 2, HALL.zStart - 0.5));
    const backW = HALL.halfW + 0.5 - HALL_DOOR.halfW;
    parts.push(box(backW, H, 1, side * (HALL_DOOR.halfW + backW / 2), H / 2, HALL.zEnd - 0.5));
    // The chamber door's jambs stand proud of the wall, inside and out.
    parts.push(box(1.1, HALL_DOOR.height, 1.8, side * (HALL_DOOR.halfW + 0.55), HALL_DOOR.height / 2, HALL.zEnd - 0.5));
    // The prize chamber: side walls, and its back wall around the east door.
    const CH = CHAMBER.height;
    const clen = CHAMBER.zStart - CHAMBER.zEnd;
    parts.push(box(1, CH, clen, side * (CHAMBER.halfW + 0.5), CH / 2, (CHAMBER.zStart + CHAMBER.zEnd) / 2 - 0.5));
    const eastW = CHAMBER.halfW + 1 - EAST_DOOR.halfW;
    parts.push(box(eastW, CH, 1, side * (EAST_DOOR.halfW + eastW / 2), CH / 2, CHAMBER.zEnd - 0.5));
    parts.push(box(1.1, EAST_DOOR.height, 1.8, side * (EAST_DOOR.halfW + 0.55), EAST_DOOR.height / 2, CHAMBER.zEnd - 0.5));
  }
  parts.push(box(2 * EAST_DOOR.halfW, CHAMBER.height - EAST_DOOR.height, 1, 0, (CHAMBER.height + EAST_DOOR.height) / 2, CHAMBER.zEnd - 0.5));
  parts.push(box(2 * (CORRIDOR.halfW + 0.8), H - CORRIDOR.height, 1, 0, (H + CORRIDOR.height) / 2, HALL.zStart - 0.5));
  parts.push(box(2 * HALL_DOOR.halfW, H - HALL_DOOR.height, 1, 0, (H + HALL_DOOR.height) / 2, HALL.zEnd - 0.5));

  const hallColLen = HALL_COLUMN_Z[0] - HALL_COLUMN_Z[HALL_COLUMN_Z.length - 1] + 6;
  const hallColZ = (HALL_COLUMN_Z[0] + HALL_COLUMN_Z[HALL_COLUMN_Z.length - 1]) / 2;
  for (const x of HALL_COLUMN_X) parts.push(box(1.9, H - 11.6 * 1.35, hallColLen, x, (H + 11.6 * 1.35) / 2, hallColZ));

  return worldUV(merge(parts), TILE);
}

/** A cavetto cornice: a band that flares outward to its lip, painted with palm-leaf stripes. */
function cornice(w: number, h: number, d: number, flareX: number, flareZ: number, x: number, y: number, z: number) {
  return bandUV(batter(new THREE.BoxGeometry(w, h, d), flareX, flareZ).translate(x, y, z), 4);
}

/** Every cornice in the temple, in one mesh with the painted material. */
function buildCornices() {
  const { z, towerW, towerH, depth, door, gateTop } = PYLON;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(cornice(towerW * TOP_X + 0.3, 1.9, depth * TOP_Z + 0.3, 1.12, 1.28, towerX(side), towerH + 0.95, z));
  }
  parts.push(cornice(door + 2.0, 1.3, depth - 0.8, 1.1, 1.24, 0, gateTop + 0.65, z));
  for (const gz of GATE_Z) parts.push(cornice(8.4, 0.75, 2.1, 1.07, 1.3, 0, 11.38, gz));
  // Along the top of the hall's back wall, and the chamber's east facade seen from the dawn terrace.
  parts.push(cornice(2 * HALL.halfW + 2, 1.5, 1.4, 1.0, 1.7, 0, HALL.height + 0.75, HALL.zEnd - 0.9));
  parts.push(cornice(2 * CHAMBER.halfW + 3, 1.3, 1.4, 1.0, 1.6, 0, CHAMBER.height + 0.65, CHAMBER.zEnd - 0.9));
  return merge(parts);
}

function buildCeilings() {
  const parts: THREE.BufferGeometry[] = [];
  const len = CORRIDOR.zStart - CORRIDOR.zEnd;
  parts.push(box(2 * CORRIDOR.halfW + 1.6, 0.8, len, 0, CORRIDOR.height + 0.4, (CORRIDOR.zStart + CORRIDOR.zEnd) / 2));
  const { halfW, height, oculus, zStart, zEnd } = HALL;
  const hz = (zStart + zEnd) / 2;
  const hl = zStart - zEnd;
  const y = height + 0.4;
  for (const side of [-1, 1]) {
    const w = halfW + 0.5 - oculus;
    parts.push(box(w, 0.8, hl, side * (oculus + w / 2), y, hz));
  }
  const front = zStart - (OCULUS.z + oculus);
  const back = OCULUS.z - oculus - zEnd;
  parts.push(box(2 * oculus, 0.8, front, 0, y, zStart - front / 2));
  parts.push(box(2 * oculus, 0.8, back, 0, y, zEnd + back / 2));
  // The chamber's roof, open in a slit across the pillars so light falls on the trophies.
  const cy = CHAMBER.height + 0.4;
  const cw = 2 * CHAMBER.halfW + 2;
  const slit = { from: -162.6, to: -166.6 };
  parts.push(box(cw, 0.8, CHAMBER.zStart - slit.from, 0, cy, (CHAMBER.zStart + slit.from) / 2));
  parts.push(box(cw, 0.8, slit.to - CHAMBER.zEnd, 0, cy, (slit.to + CHAMBER.zEnd) / 2));
  return worldUV(merge(parts), 4);
}

function buildFloors() {
  const parts = [
    box(7, 0.3, 80, 0, -0.14, 2),
    box(38, 0.3, 16, 0, -0.14, -30),
    box(2 * CORRIDOR.halfW + 1.6, 0.4, CORRIDOR.zStart - CORRIDOR.zEnd + 4, 0, -0.18, (CORRIDOR.zStart + CORRIDOR.zEnd) / 2),
    box(2 * HALL.halfW + 1, 0.4, HALL.zStart - HALL.zEnd, 0, -0.18, (HALL.zStart + HALL.zEnd) / 2),
    box(2 * CHAMBER.halfW + 1, 0.4, CHAMBER.zStart - CHAMBER.zEnd, 0, -0.18, (CHAMBER.zStart + CHAMBER.zEnd) / 2),
    box(7, 0.3, 30, 0, -0.14, CHAMBER.zEnd - 15),
  ];
  return worldUV(merge(parts), 4);
}

/** Cedar masts in the pylon's niches, held by gilded clamps. */
function buildMasts() {
  const wood: THREE.BufferGeometry[] = [];
  const clamps: THREE.BufferGeometry[] = [];
  for (const x of MAST_X) {
    wood.push(strut(new THREE.Vector3(x, 0, -35.9), new THREE.Vector3(x, 31, -36.1), 0.32, 0.15, 8));
    for (const y of [8, 15.5, 22]) clamps.push(box(0.9, 0.35, 1.3, x, y, -36.5 + (y / PYLON.towerH) * 0.4));
  }
  return { wood: merge(wood), clamps: merge(clamps) };
}

/** Two streamers per mast, flying east. `aAlong` runs 0 at the mast to 1 at the tip. */
function buildPennants() {
  const colors = [new THREE.Color("#cda36f"), new THREE.Color("#eae2ce"), new THREE.Color("#4a4d5a")];
  const parts: THREE.BufferGeometry[] = [];
  MAST_X.forEach((x, m) => {
    [30.4, 29.1].forEach((y, k) => {
      const len = 5.4 - k * 0.8;
      const g = new THREE.PlaneGeometry(len, 0.5 - k * 0.08, 14, 1).translate(x + len / 2, y, -36.1);
      const n = g.attributes.position.count;
      const along = new Float32Array(n);
      const phase = new Float32Array(n).fill(m * 1.7 + k * 0.9);
      const col = new Float32Array(n * 3);
      const c = colors[(m + k) % colors.length];
      for (let i = 0; i < n; i++) {
        along[i] = (g.attributes.position.getX(i) - x) / len;
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute("aAlong", new THREE.BufferAttribute(along, 1));
      g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      parts.push(g);
    });
  });
  return merge(parts);
}

function instance(mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[]) {
  if (!mesh) return;
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/** Column transforms: the corridor's two colonnades, then the hall's four (larger). */
function columnMatrices() {
  const out: THREE.Matrix4[] = [];
  for (const z of CORRIDOR_COLUMN_Z) {
    for (const side of [-1, 1]) out.push(new THREE.Matrix4().makeTranslation(side * CORRIDOR.columnX, 0, z));
  }
  const s = new THREE.Matrix4().makeScale(1.35, 1.35, 1.35);
  for (const x of HALL_COLUMN_X) {
    for (const z of HALL_COLUMN_Z) out.push(new THREE.Matrix4().makeTranslation(x, 0, z).multiply(s));
  }
  return out;
}

const colossusMatrices = () =>
  COLOSSI.map(([x, z, s, ry]) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(s, s, s),
    ),
  );

const NIGHT_TINT = new THREE.Color(0.36, 0.42, 0.62);
const DAWN_TINT = new THREE.Color(1.0, 0.76, 0.58);

type Props = { materials: Materials; radial: number };

/** The column's segments round on the high tier (the low tier passes fewer). */
export const RADIAL_HIGH = 18;
/** The colossi's detail on the low tier: half the segments, seen small and far on a phone. */
export const COLOSSUS_LOW = 0.5;

export function Temple({ materials: m, radial }: Props) {
  const geo = useMemo(() => {
    const column = columnGeometry(radial);
    const masts = buildMasts();
    const colossus = colossusGeometry(radial === RADIAL_HIGH ? 1 : COLOSSUS_LOW);
    return {
      stone: buildStone(),
      cornices: buildCornices(),
      ceilings: buildCeilings(),
      floors: buildFloors(),
      frieze: (() => {
        const len = HALL.zStart - HALL.zEnd;
        const cz = (HALL.zStart + HALL.zEnd) / 2;
        const parts = [-1, 1].map((side) => box(1, HALL.height, len, side * (HALL.halfW + 0.5), HALL.height / 2, cz));
        return worldUV(merge(parts), HALL.height / 2);
      })(),
      shaft: column.shaft,
      capital: column.capital,
      colossus: colossus.stone,
      colossusRelief: colossus.relief,
      colossusCloth: colossus.nemes,
      masts: masts.wood,
      clamps: masts.clamps,
      pennants: buildPennants(),
    };
  }, [radial]);
  const pennantMat = useMemo(() => createPennantMaterial(), []);
  const columns = useMemo(() => columnMatrices(), []);
  const colossi = useMemo(() => colossusMatrices(), []);
  const shafts = useRef<THREE.InstancedMesh>(null);
  const capitals = useRef<THREE.InstancedMesh>(null);
  const statues = useRef<THREE.InstancedMesh>(null);
  const thrones = useRef<THREE.InstancedMesh>(null);
  const cloth = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    instance(shafts.current, columns);
    instance(capitals.current, columns);
    instance(statues.current, colossi);
    instance(thrones.current, colossi);
    instance(cloth.current, colossi);
  }, [columns, colossi]);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      pennantMat.dispose();
    },
    [geo, pennantMat],
  );

  useFrame(() => {
    pennantMat.uniforms.uTime.value = rig.time;
    (pennantMat.uniforms.uLight.value as THREE.Color).copy(NIGHT_TINT).lerp(DAWN_TINT, rig.dawn);
  });

  return (
    <group>
      <mesh geometry={geo.stone} material={m.stone} castShadow receiveShadow />
      <mesh geometry={geo.cornices} material={m.painted} castShadow receiveShadow />
      <mesh geometry={geo.frieze} material={m.frieze} receiveShadow />
      <mesh geometry={geo.ceilings} material={m.ceiling} castShadow />
      <mesh geometry={geo.floors} material={m.floor} receiveShadow />
      <instancedMesh ref={shafts} args={[geo.shaft, m.stone, columns.length]} castShadow receiveShadow />
      <instancedMesh ref={capitals} args={[geo.capital, m.capital, columns.length]} castShadow receiveShadow />
      <instancedMesh ref={statues} args={[geo.colossus, m.granite, colossi.length]} castShadow receiveShadow />
      <instancedMesh ref={thrones} args={[geo.colossusRelief, m.frieze, colossi.length]} castShadow receiveShadow />
      <instancedMesh ref={cloth} args={[geo.colossusCloth, m.nemes, colossi.length]} castShadow receiveShadow />
      <mesh geometry={geo.masts} material={m.wood} castShadow />
      <mesh geometry={geo.clamps} material={m.gold} />
      <mesh geometry={geo.pennants} material={pennantMat} />
      <WingedSuns />
      <GatePlates />
    </group>
  );
}

/** Winged sun discs over the pylon gate and both faces of the east door. */
function WingedSuns() {
  const tex = useMemo(() => wingedSunTexture(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, emissive: "#2a1a04" }), [tex]);
  useEffect(
    () => () => {
      tex.dispose();
      mat.dispose();
    },
    [tex, mat],
  );
  return (
    <group>
      <mesh position={[0, 14.2, PYLON.z + (PYLON.depth - 1) / 2 + 0.02]} material={mat}>
        <planeGeometry args={[6.6, 1.24]} />
      </mesh>
      <mesh position={[0, 15.1, HALL.zEnd + 0.02]} material={mat}>
        <planeGeometry args={[8.6, 1.6]} />
      </mesh>
      <mesh position={[0, 11.75, CHAMBER.zEnd - 1.02]} rotation={[0, Math.PI, 0]} material={mat}>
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
      GATE_Z.map((_, i) => {
        const map = numeralTexture(ROMAN[i]);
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
      const open = gateIgnition(GATE_Z[i], camera.position.z);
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
