/**
 * What the page is still waiting for before the preloader lets go: the
 * fonts, the photographs, the painted stone, the sculpted sphinx and the
 * opening view's first live frame (the rest of the world builds after). Each counts the same; the preloader decodes its
 * cartouche one sign per share.
 */
export type LoadStep = "fonts" | "images" | "textures" | "statues" | "frame";
export const LOAD_STEPS: readonly LoadStep[] = ["fonts", "images", "textures", "statues", "frame"];
/**
 * The preloader never covers the hero for longer than this after navigation
 * starts. Only a safety net: a slow phone should still go from the preloader
 * straight to the temple, never through the bare poster.
 */
export const PRELOADER_CAP_MS = 20000;
/** While a step takes long, the cartouche still decodes a sign this often, so the wait never looks stuck. */
export const SIGN_STEP_MS = 1200;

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

/**
 * How many of `total` signs have turned into letters at `fraction`, `elapsedMs` into the wait.
 * Time alone can decode all but the last sign; the last waits for everything to be in.
 */
export function signsShown(fraction: number, total: number, elapsedMs = 0): number {
  if (fraction >= 1) return total;
  const byLoad = Math.floor(fraction * total);
  const byTime = Math.floor(elapsedMs / SIGN_STEP_MS);
  return Math.max(0, Math.min(total - 1, Math.max(byLoad, byTime)));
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
