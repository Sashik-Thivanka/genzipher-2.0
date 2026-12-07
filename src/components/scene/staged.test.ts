import { expect, test } from "bun:test";
import { type StageClock, staged } from "./staged";

/** A fake clock: each step advances time by its cost; frames are counted. */
function fakeClock(budget: number) {
  let t = 0;
  const clock: StageClock & { frames: number; spend: (ms: number) => void } = {
    frames: 0,
    now: () => t,
    frame: async () => {
      clock.frames++;
    },
    budget: () => budget,
    spend: (ms) => {
      t += ms;
    },
  };
  return clock;
}

function* steps(clock: ReturnType<typeof fakeClock>, costs: number[]): Generator<void, string, void> {
  for (const c of costs) {
    clock.spend(c);
    yield;
  }
  return "done";
}

test("runs steps until the budget is spent, then waits a frame", async () => {
  const roomy = fakeClock(40);
  await staged(steps(roomy, Array(10).fill(5)), roomy);
  // A frame always follows the first step; the other 45 ms of work overrun 40 ms once.
  expect(roomy.frames).toBe(2);

  const tight = fakeClock(8);
  await staged(steps(tight, Array(10).fill(5)), tight);
  // After the first step's frame, every two 5 ms steps reach the 8 ms budget.
  expect(tight.frames).toBe(5);
});

test("returns the generator's value", async () => {
  const clock = fakeClock(8);
  expect(await staged(steps(clock, [1, 1]), clock)).toBe("done");
});

test("a step longer than the budget still runs alone", async () => {
  const clock = fakeClock(8);
  await staged(steps(clock, [30, 30, 30]), clock);
  expect(clock.frames).toBe(3);
});
