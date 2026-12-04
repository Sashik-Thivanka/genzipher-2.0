/**
 * What the page is still waiting for before the preloader lets go: the
 * fonts, the photographs, the painted stone, the sculpted statues and the
 * first live frame. Each counts the same; the preloader decodes its
 * cartouche one sign per share.
 */
export type LoadStep = "fonts" | "images" | "carvings" | "statues" | "frame";
export const LOAD_STEPS: readonly LoadStep[] = ["fonts", "images", "carvings", "statues", "frame"];
/**
 * The preloader never covers the hero for longer than this after navigation
 * starts: long enough for a mid-range phone to draw the world's first frame,
 * so the visitor never waits on the bare poster after it lets go.
 */
export const PRELOADER_CAP_MS = 12000;

const done = new Set<LoadStep>();
const listeners = new Set<() => void>();

export function markLoaded(step: LoadStep): void {
  if (done.has(step)) return;
  done.add(step);
  for (const fn of listeners) fn();
}

/** 0 → 1, an equal share per step. */
export function loadedFraction(): number {
  return done.size / LOAD_STEPS.length;
}

/** How many of `total` signs have turned into letters at `fraction`. */
export function signsShown(fraction: number, total: number): number {
  return fraction >= 1 ? total : Math.max(0, Math.floor(fraction * total));
}

export function subscribeLoading(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let gone = false;
const waiting = new Set<() => void>();

/** The preloader has started to leave: anything held for it (the hero's entrance) runs now. */
export function markPreloaderGone(): void {
  if (gone) return;
  gone = true;
  for (const fn of waiting) fn();
  waiting.clear();
}

/** Whether the preloader still covers the page. */
export const preloaderShowing = () => !gone;

/** Run `fn` once the preloader lets go (at once if it already has). Returns a cancel. */
export function afterPreloader(fn: () => void): () => void {
  if (gone) {
    fn();
    return () => {};
  }
  waiting.add(fn);
  return () => {
    waiting.delete(fn);
  };
}
