/**
 * What the world builds after the reveal: everything the hero shot can't see (the doors, the
 * hall, the prize chamber, the carvings), one item at a time, the stop nearest the visitor first.
 * `at` is the camera progress of the first stop that needs the item; the order is taken again
 * before each item, so a visitor who jumps ahead gets that stop built next.
 */
export type BehindItem = { key: string; at: number };
export type BehindJob = BehindItem & { run: () => Promise<void> };

/** How far ahead of the camera still counts as "near". */
const NEAR = 0.5;

/**
 * Items whose stop is behind the camera or within NEAR ahead of it come first, nearest first;
 * then the rest, in walking order. Stable for equal `at`.
 */
export function orderBehind<T extends BehindItem>(items: readonly T[], progress: number): T[] {
  const near = items.filter((i) => i.at <= progress + NEAR);
  const far = items.filter((i) => i.at > progress + NEAR);
  return [...[...near].sort((a, b) => Math.abs(a.at - progress) - Math.abs(b.at - progress)), ...[...far].sort((a, b) => a.at - b.at)];
}

/**
 * A queue of behind-the-hero jobs, run one at a time once started, in `orderBehind` order at the
 * camera's current progress. Jobs added while it runs (a part's carvings, a repaint) join the order;
 * jobs added after it drained run at once. Cancelled (unmount, lost context) it runs nothing more
 * until resumed: React may run an effect's cleanup and setup again on a live component (Strict Mode does).
 */
export function createBehindQueue(progress: () => number) {
  const jobs: BehindJob[] = [];
  let started = false;
  let cancelled = false;
  let running: Promise<void> | null = null;

  const drain = async () => {
    while (!cancelled && jobs.length) {
      const next = orderBehind(jobs, progress())[0];
      jobs.splice(jobs.indexOf(next), 1);
      // For load profiles (scripts/review-walk.ts): which job a long task belongs to.
      globalThis.performance?.mark?.(`gz:job:${next.key}`);
      await next.run();
    }
  };
  const kick = () => {
    if (!started || cancelled || running) return running ?? Promise.resolve();
    running = drain().finally(() => {
      running = null;
      // A job added during the last run's await joins here.
      if (jobs.length && !cancelled) void kick();
    });
    return running;
  };

  return {
    add(job: BehindJob) {
      // A newer job for the same key (a repaint) replaces one still waiting.
      const old = jobs.findIndex((j) => j.key === job.key);
      if (old >= 0) jobs.splice(old, 1);
      jobs.push(job);
      void kick();
    },
    start() {
      started = true;
      return kick();
    },
    /** Resolves once nothing is waiting or running. */
    async idle() {
      while (running) await running;
    },
    /**
     * Resolves once the queue has stayed empty for `frames` waits: a part that shows may add its
     * carvings a frame or two later, and those count too.
     */
    async settled(wait: () => Promise<void>, frames = 3) {
      for (;;) {
        await this.idle();
        for (let i = 0; i < frames; i++) await wait();
        if (!running && !jobs.length) return;
      }
    },
    cancel() {
      cancelled = true;
      jobs.length = 0;
    },
    /** Undo a cancel: jobs added since run, once started. */
    resume() {
      cancelled = false;
      void kick();
    },
    get started() {
      return started;
    },
  };
}

export type BehindQueue = ReturnType<typeof createBehindQueue>;
