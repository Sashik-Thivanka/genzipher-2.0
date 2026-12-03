import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { AVENUE_TABLETS, CHAMBER, CORRIDOR, HALL } from "./layout";
import { AISLE, lampDistance, roomAt } from "./lamp";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

describe("roomAt", () => {
  test("finds the corridor, the hall and the chamber, and nothing outside", () => {
    expect(roomAt(-70)?.max.y).toBe(CORRIDOR.height);
    expect(roomAt(-130)?.max.y).toBe(HALL.height);
    expect(roomAt(-165)?.max.y).toBe(CHAMBER.height);
    expect(roomAt(20)).toBeNull();
    expect(roomAt(-190)).toBeNull();
  });
});

describe("roomAt outdoors", () => {
  test("a shallow box before each avenue stela when the camera is near", () => {
    for (const t of AVENUE_TABLETS) {
      const side = Math.sign(Math.sin(t.rotY));
      const room = roomAt(t.z + 2, t.x + side * 6);
      expect(room?.outdoor).toBeGreaterThan(0.9);
      // The lamp's ray toward the stela stops short of its face.
      const origin = v(t.x + side * 6, 3, t.z + 2);
      const d = lampDistance(origin, v(-side, 0, 0), room);
      expect(d).toBeLessThan(6);
      expect(d).toBeGreaterThan(3);
    }
  });

  test("nothing far from a stela", () => {
    expect(roomAt(-18, 0.5 + 30)).toBeNull();
    expect(roomAt(60, 0)).toBeNull();
  });
});

describe("lampDistance", () => {
  const corridor = roomAt(-70);

  test("floats the lamp just short of the colonnade the ray meets", () => {
    // From the corridor's centre line straight at the left columns' faces.
    expect(lampDistance(v(0, 4, -70), v(-1, 0, 0), corridor)).toBeCloseTo(Math.max(1.5, AISLE.corridor - 1.4), 6);
    expect(AISLE.corridor).toBeLessThan(CORRIDOR.columnX);
  });

  test("uses the nearest surface when the ray points into a corner", () => {
    const dir = v(-1, -1, 0).normalize();
    // The aisle side (3.9 m across) is met before the floor (4 m below).
    expect(lampDistance(v(0, 4, -70), dir, corridor)).toBeCloseTo(AISLE.corridor * Math.SQRT2 - 1.4, 6);
  });

  test("clamps to the range it can light", () => {
    expect(lampDistance(v(0, 4, -70), v(0, 0, -1), corridor)).toBe(9);
    expect(lampDistance(v(3.8, 4, -70), v(1, 0, 0), corridor)).toBe(1.5);
    expect(lampDistance(v(0, 4, 20), v(0, 0, -1), null)).toBe(9);
  });
});
