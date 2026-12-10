import { expect, test } from "bun:test";
import { SHOT } from "./layout";
import { createBehindQueue, orderBehind } from "./queue";

const ITEMS = [
  { key: "pillars", at: SHOT.chamber },
  { key: "monument", at: SHOT.eastDoor },
  { key: "doors", at: SHOT.journey },
  { key: "anubis", at: SHOT.hallEntry },
  { key: "about", at: SHOT.about },
  { key: "rounds", at: SHOT.hallEntry },
  { key: "beams", at: SHOT.journey },
] as const;
const keys = (items: readonly { key: string }[]) => items.map((i) => i.key);

test("orders by the first stop that needs it", () => {
  expect(keys(orderBehind(ITEMS, 0))).toEqual(["about", "doors", "beams", "anubis", "rounds", "pillars", "monument"]);
});

test("a jump ahead pulls that stop's parts to the front", () => {
  // At the prize chamber: the pillars first, then what's near, nearest first; what lies ahead after.
  expect(keys(orderBehind(ITEMS, SHOT.chamber))).toEqual(["pillars", "anubis", "rounds", "doors", "beams", "about", "monument"]);
});

test("stable for equal at", () => {
  const same = [
    { key: "a", at: 3 },
    { key: "b", at: 3 },
    { key: "c", at: 3 },
  ];
  expect(keys(orderBehind(same, 0))).toEqual(["a", "b", "c"]);
  expect(keys(orderBehind(same, 3))).toEqual(["a", "b", "c"]);
});

test("the queue runs one job at a time, re-sorting on progress before each", async () => {
  let progress = 0;
  const ran: string[] = [];
  const q = createBehindQueue(() => progress);
  const job = (key: string, at: number, then?: () => void) => ({
    key,
    at,
    run: async () => {
      ran.push(key);
      then?.();
    },
  });
  q.add(job("doors", SHOT.journey));
  q.add(job("about", SHOT.about, () => (progress = SHOT.chamber)));
  q.add(job("pillars", SHOT.chamber));
  q.add(job("monument", SHOT.eastDoor));
  // Nothing runs before the queue starts.
  await Promise.resolve();
  expect(ran).toEqual([]);
  await q.start();
  // About first (nearest the hero); the visitor then jumps to the chamber while it builds.
  expect(ran).toEqual(["about", "pillars", "doors", "monument"]);
});

test("a cancelled queue runs nothing more", async () => {
  const ran: string[] = [];
  const q = createBehindQueue(() => 0);
  q.add({ key: "a", at: 1, run: async () => (ran.push("a"), q.cancel()) });
  q.add({ key: "b", at: 2, run: async () => void ran.push("b") });
  await q.start();
  expect(ran).toEqual(["a"]);
});

test("a job added after the queue drains runs at once", async () => {
  const ran: string[] = [];
  const q = createBehindQueue(() => 0);
  await q.start();
  q.add({ key: "late", at: 1, run: async () => void ran.push("late") });
  await q.idle();
  expect(ran).toEqual(["late"]);
});

test("a queue cancelled and resumed (an effect run again, as Strict Mode may) runs the jobs added since", async () => {
  const ran: string[] = [];
  const q = createBehindQueue(() => 0);
  // Setup, cleanup and setup again: its parts add their jobs again before it resumes.
  q.add({ key: "a", at: 1, run: async () => void ran.push("a") });
  q.cancel();
  q.add({ key: "a", at: 1, run: async () => void ran.push("a") });
  q.resume();
  await q.start();
  await q.idle();
  expect(ran).toEqual(["a"]);
  // Resumed after it started, it picks up where it stopped.
  q.cancel();
  q.add({ key: "b", at: 2, run: async () => void ran.push("b") });
  q.resume();
  await q.idle();
  expect(ran).toEqual(["a", "b"]);
});

test("settled waits out jobs that a finished job's part adds a frame later", async () => {
  const ran: string[] = [];
  const q = createBehindQueue(() => 0);
  let waits = 0;
  // A part that shows adds its carving a couple of frames after its own job ends.
  const wait = async () => {
    waits++;
    if (waits === 2)
      q.add({ key: "carving", at: 0, run: () => new Promise((r) => setTimeout(() => r(void ran.push("carving")), 5)) });
  };
  q.add({ key: "doors", at: 0, run: async () => void ran.push("doors") });
  void q.start();
  await q.settled(wait);
  expect(ran).toEqual(["doors", "carving"]);
  // Still running at the third wait, so it waits the job out, then three quiet waits more.
  expect(waits).toBe(6);
});
