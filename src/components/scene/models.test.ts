import { afterEach, expect, spyOn, test } from "bun:test";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { brokenTabletGeometry } from "./broken";
import { INCISED_BORDER } from "./carve/paint";
import { SURFACES } from "./carve/surfaces";
import { rubbleGeometry } from "./Desert";
import { PILLAR_TOP } from "./layout";
import { colossusGeometry } from "./geometry";
import { capGeometry } from "./Pillars";
import { COLOSSUS_LOW } from "./Temple";
import { trophyGeometry, trophyProfile } from "./trophy";

const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test("each trophy is turned finer, within its 6k-triangle ceiling", () => {
  for (const kind of ["gold", "electrum", "copper"] as const) {
    const n = triangles(trophyGeometry(kind));
    expect(n).toBeGreaterThan(4000);
    expect(n).toBeLessThanOrEqual(6000);
  }
});

test("a trophy stands on a stepped base and its stem carries a knop", () => {
  const p = trophyProfile();
  // Up from the foot: the base narrows in at least two steps before the stem.
  const stemR = Math.min(...p.filter((v) => v.y > 0.12 && v.y < 0.3).map((v) => v.x));
  const base = p.filter((v) => v.y <= 0.12);
  const widths = [...new Set(base.map((v) => v.x.toFixed(3)))].map(Number).filter((r) => r > stemR * 1.5);
  expect(widths.length).toBeGreaterThanOrEqual(3);
  // A knop: a swelling on the stem at least half again its narrowest radius.
  const stem = p.filter((v) => v.y > 0.12 && v.y < 0.34);
  expect(Math.max(...stem.map((v) => v.x))).toBeGreaterThan(stemR * 1.5);
});

test("a pillar's cap is three stepped courses over a capital band, within 600 triangles", () => {
  const r = 0.95;
  const g = capGeometry(r);
  expect(triangles(g)).toBeLessThanOrEqual(600);
  const groups = g.groups.map((x) => x.materialIndex);
  expect(groups).toContain(0);
  expect(groups).toContain(1);
  g.computeBoundingBox();
  const box = g.boundingBox!;
  // As tall as the cap the trophy stands on, and as wide as the old slab.
  expect(box.min.y).toBeCloseTo(0, 6);
  expect(box.max.y).toBeCloseTo(PILLAR_TOP.cap, 6);
  expect(box.max.x).toBeCloseTo(r + 0.12, 6);
  // The band (group 1) sits proud of the shaft, at its foot.
  const band = g.groups.find((x) => x.materialIndex === 1)!;
  const pos = g.attributes.position;
  let bandTop = 0;
  let bandOut = 0;
  for (let i = band.start; i < band.start + band.count; i++) {
    const v = g.index ? g.index.getX(i) : i;
    bandTop = Math.max(bandTop, pos.getY(v));
    bandOut = Math.max(bandOut, pos.getX(v));
  }
  expect(bandOut).toBeGreaterThan(r);
  expect(bandTop).toBeLessThan(PILLAR_TOP.cap / 2);
  // Three courses above it, each a step: distinct widths.
  const widths = new Set<string>();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > bandTop + 1e-6) widths.add(Math.abs(pos.getX(i)).toFixed(4));
  expect(widths.size).toBe(3);
});

test("rubble blocks are rounded and weathered, each seed its own, within 400 triangles", () => {
  const a = rubbleGeometry(1);
  const b = rubbleGeometry(2);
  expect(triangles(a)).toBeLessThanOrEqual(400);
  expect(Array.from(a.attributes.position.array)).not.toEqual(Array.from(b.attributes.position.array));
  // Jitter within 4% of the unit block, and no cracks: points that meet on the rounded box still meet.
  const rest = new RoundedBoxGeometry(1, 1, 1, 2, 0.08).attributes.position;
  const pos = a.attributes.position;
  expect(pos.count).toBe(rest.count);
  const seen = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const r = new THREE.Vector3().fromBufferAttribute(rest, i);
    expect(Math.max(Math.abs(v.x - r.x), Math.abs(v.y - r.y), Math.abs(v.z - r.z))).toBeLessThanOrEqual(0.04 + 1e-6);
    const key = [r.x, r.y, r.z].map((c) => c.toFixed(5)).join(",");
    const prev = seen.get(key);
    if (prev) expect(prev.distanceTo(v)).toBeLessThan(1e-6);
    else seen.set(key, v);
  }
});

const warn = spyOn(console, "warn");
afterEach(() => warn.mockClear());

test("the broken tablets build without the renderer's 'already non-indexed' warning", () => {
  const face = { w: 2.3, h: 2.0, pad: 0.12 };
  for (let seed = 1; seed <= 4; seed++) brokenTabletGeometry(face, seed);
  expect(warn.mock.calls.filter((c) => String(c[0]).includes("non-indexed"))).toEqual([]);
});

test("the incised border round every inscription lies between the face's edge and its text", () => {
  const { inset, width } = INCISED_BORDER;
  expect(inset).toBeCloseTo(0.06, 9);
  expect(width).toBeCloseTo(0.03, 9);
  for (const s of SURFACES) for (const face of Object.values(s.faces)) expect(inset + width).toBeLessThanOrEqual(face.pad + 1e-9);
});

test("the low tier's colossus is turned with half the segments: at most half the high tier's triangles", () => {
  const all = (g: { stone: THREE.BufferGeometry; relief: THREE.BufferGeometry; nemes: THREE.BufferGeometry }) =>
    triangles(g.stone) + triangles(g.relief) + triangles(g.nemes);
  const high = all(colossusGeometry(1));
  const low = all(colossusGeometry(COLOSSUS_LOW));
  expect(high).toBeGreaterThan(20000);
  expect(low).toBeLessThanOrEqual(high / 2);
});
