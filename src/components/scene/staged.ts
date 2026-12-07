import { preloaderShowing } from "@/lib/loading";

/** Main-thread work allowed per frame while the preloader covers the page (nothing to keep smooth). */
export const PRELOADER_BUDGET_MS = 40;
/** Work allowed per frame once the page shows: enough headroom left for a 60 fps scroll. */
export const BUDGET_MS = 8;

/** How long staged work may run in this frame before yielding to the browser. */
export const workBudget = (): number => (preloaderShowing() ? PRELOADER_BUDGET_MS : BUDGET_MS);

/** Wait a frame: texture painting is split up so it never blocks scrolling for long. */
export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

export type StageClock = { now: () => number; frame: () => Promise<void>; budget: () => number };

const CLOCK: StageClock = { now: () => performance.now(), frame, budget: workBudget };

/**
 * Run a painter (or sculptor) generator: as many stages per frame as fit the frame's budget.
 * A frame always follows the first stage, so work never lands in the frame that started it, and a
 * stage longer than the budget runs alone.
 */
export async function staged<T>(gen: Generator<void, T, void>, clock: StageClock = CLOCK): Promise<T> {
  let step = gen.next();
  let start = -Infinity;
  while (!step.done) {
    if (clock.now() - start >= clock.budget()) {
      await clock.frame();
      start = clock.now();
    }
    step = gen.next();
  }
  return step.value;
}
