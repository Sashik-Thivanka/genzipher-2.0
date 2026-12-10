import { expect, test } from "bun:test";
import * as THREE from "three";
import { AFTER_HOLD, channelGeometry, doorClock, doorOpen, FITTINGS, keepCarving, openAt, READ_SHARE, RELEASE, SINK, sinkAt, slabGeometry } from "./door";
import { DOOR, DOOR_FACE, DOOR_FACE_Y, DOOR_Z } from "./layout";

test("the door is read shut for the first half of its stop, and sinks through the second, from the reading spot", () => {
  const vh = 900;
  const hold: [number, number] = [1000, 1450];
  const start = hold[0] + READ_SHARE * (hold[1] - hold[0]);
  expect(READ_SHARE).toBeGreaterThanOrEqual(0.4);
  expect(doorClock(hold[0], hold, vh)).toBe(0);
  expect(doorClock(start, hold, vh)).toBe(0);
  expect(doorClock(start + 1, hold, vh)).toBeGreaterThan(0);
  // By the end of the stop, the camera still at the reading spot, the slab is nearly down.
  expect(sinkAt(doorClock(hold[1], hold, vh))).toBeGreaterThan(0.9 * SINK);
  // Down a little way into the walk on; a function of scroll, so scrolling back raises it exactly.
  expect(doorClock(hold[1] + AFTER_HOLD * vh, hold, vh)).toBe(1);
  expect(AFTER_HOLD).toBeLessThanOrEqual(0.1);
  expect(doorClock(1300, hold, vh)).toBe(doorClock(1300, hold, vh));
  // Before the page has measured its stops, the clock waits.
  expect(doorClock(5000, null, vh)).toBe(0);
});

test("the camera's backstop keeps the doorway open whenever the camera is in it", () => {
  const z = DOOR_Z[1];
  expect(doorOpen(0, z, z + 0.5)).toBe(1);
  expect(doorOpen(0.4, z, z + DOOR.standoff)).toBe(0.4);
  expect(doorOpen(0, z, z + DOOR.standoff)).toBe(0);
  for (const dz of DOOR_Z) {
    expect(openAt(dz, dz + DOOR.standoff + 0.5)).toBe(0);
    expect(openAt(dz, dz + 1)).toBe(1);
  }
});

test("the slab drops a little as it is released, sinks steadily, and settles below the floor", () => {
  expect(sinkAt(0)).toBe(0);
  expect(sinkAt(0.04)).toBeGreaterThanOrEqual(RELEASE);
  expect(sinkAt(0.04)).toBeLessThan(0.1);
  expect(sinkAt(1)).toBeCloseTo(SINK, 9);
  expect(SINK).toBeGreaterThan(DOOR.height);
  for (let t = 0; t < 1; t += 0.02) expect(sinkAt(t + 0.02)).toBeGreaterThanOrEqual(sinkAt(t));
  // A heavy start and a slow settle: the middle of the run is the fastest.
  const rate = (t: number) => sinkAt(t + 0.01) - sinkAt(t);
  expect(rate(0.5)).toBeGreaterThan(rate(0.15));
  expect(rate(0.5)).toBeGreaterThan(rate(0.9));
});

test("a door keeps its carving until it is all the way down, and gets it back on the way back", () => {
  const z = DOOR_Z[3];
  expect(keepCarving(doorOpen(0, z, z + DOOR.standoff))).toBe(true);
  expect(keepCarving(doorOpen(0, z, z - 2))).toBe(false);
  expect(keepCarving(doorOpen(1, z, z + DOOR.standoff))).toBe(false);
  expect(keepCarving(doorOpen(0.5, z, z + 3))).toBe(true);
});

test("slab geometry: panel, painted front, stone and bronze, filling the doorway", () => {
  for (const face of [DOOR_FACE.wide, DOOR_FACE.tall]) {
    const g = slabGeometry(face);
    expect([...new Set(g.groups.map((gr) => gr.materialIndex))]).toEqual([0, 1, 2, 3]);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    // The bronze straps wrap a centimetre round the sides; the cap is a centimetre over.
    expect(b.max.x - b.min.x).toBeLessThanOrEqual(2 * DOOR.halfW + 0.021);
    expect(b.max.x - b.min.x).toBeGreaterThanOrEqual(2 * DOOR.halfW);
    expect(b.min.y).toBeCloseTo(-DOOR_FACE_Y, 6);
    expect(b.max.y).toBeCloseTo(DOOR.height - DOOR_FACE_Y, 2);
    expect(b.min.z).toBeLessThanOrEqual(-DOOR.slabDepth);
    g.dispose();
  }
});

test("the straps and the bead round the panel stay off the carving and inside the slab", () => {
  const { strap, bead } = FITTINGS;
  for (const face of [DOOR_FACE.wide, DOOR_FACE.tall]) {
    const top = DOOR_FACE_Y + face.h / 2 + bead.w;
    const foot = DOOR_FACE_Y - face.h / 2 - bead.w;
    expect(FITTINGS.straps[1] - strap.h / 2).toBeGreaterThan(top + 0.3);
    expect(FITTINGS.straps[0] + strap.h / 2).toBeLessThan(foot - 0.3);
    expect(face.w / 2 + bead.w).toBeLessThanOrEqual(DOOR.halfW);
  }
});

test("the doorway's channels: a slot in the floor, grooves up both jambs and under the lintel", () => {
  const z = DOOR_Z[0];
  const g = channelGeometry(z);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  expect(b.min.y).toBeGreaterThan(0);
  expect(b.min.y).toBeLessThan(0.05);
  expect(b.max.y).toBeCloseTo(DOOR.height, 1);
  expect(b.max.x).toBeGreaterThanOrEqual(DOOR.halfW - 0.01);
  expect(b.max.z - z).toBeGreaterThan(DOOR.slabDepth / 2);
  // Every face of a channel looks out of its recess, into the doorway.
  const n = g.attributes.normal;
  const p = g.attributes.position;
  for (let i = 0; i < n.count; i++) {
    const normal = new THREE.Vector3().fromBufferAttribute(n, i);
    const x = p.getX(i);
    if (Math.abs(normal.x) > 0.9) expect(Math.sign(normal.x)).toBe(-Math.sign(x));
  }
  g.dispose();
});
