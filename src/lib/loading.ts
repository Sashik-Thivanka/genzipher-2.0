/**
 * What the page waits for before the preloader lets go: the fonts, the
 * photographs, the painted stone, the sculpted sphinx, the opening view's
 * first live frame, and then the rest of the world (the doors, the hall,
 * Anubis, the pillars, the carvings) built and uploaded behind it. Each step
 * fills its share of the preloader's logo with sand.
 */
export type LoadStep = "fonts" | "images" | "textures" | "statues" | "frame" | "world";
export const LOAD_STEPS: readonly LoadStep[] = ["fonts", "images", "textures", "statues", "frame", "world"];

/** Each step's share of the fill, roughly in proportion to how long it takes. Sums to 1. */
export const STEP_WEIGHT: Readonly<Record<LoadStep, number>> = {
  fonts: 0.06,
  images: 0.22,
  textures: 0.18,
  statues: 0.14,
  frame: 0.15,
  world: 0.25,
};

/**
 * After this long (from navigation start) the opening view alone is enough: the preloader lets
 * go once the first live frame is drawn, and the rest of the world finishes building behind the
 * page as the visitor reads.
 */
export const PRELOADER_SOFT_CAP_MS = 20000;
/**
 * The preloader never covers the page for longer than this: only a safety net for a world that
 * cannot draw at all (or a script that never runs; globals.css hides it on the same clock).
 */
export const PRELOADER_CAP_MS = 45000;

/** While a step takes long, the sand still creeps up toward (never reaching) the next step's line. */
export const CREEP_SHARE = 0.6;
export const CREEP_MS = 4000;
/** The fill never shows full until everything is in. */
export const FILL_HOLD = 0.97;

const done = new Set<LoadStep>();
const listeners = new Set<() => void>();
let lastStepAt = 0;

export function markLoaded(step: LoadStep): void {
  if (done.has(step)) return;
  done.add(step);
  lastStepAt = typeof performance === "undefined" ? 0 : performance.now();
  for (const fn of listeners) fn();
}

export const isLoaded = (step: LoadStep): boolean => done.has(step);

/** 0 → 1: the summed weight of the steps that are in. */
export function loadedFraction(): number {
  let f = 0;
  for (const step of done) f += STEP_WEIGHT[step];
  return Math.min(1, f);
}

/** When the last step came in (performance.now()), for the creep. */
export const lastStepTime = (): number => lastStepAt;

/**
 * How full the logo should look at `fraction` loaded, `sinceStepMs` after the last step came in:
 * what has loaded, plus a creep into what is left, so a long step never looks stuck. Full only
 * when everything is in.
 */
export function fillTarget(fraction: number, sinceStepMs: number): number {
  if (fraction >= 1) return 1;
  const f = Math.max(0, fraction);
  const creep = (1 - f) * CREEP_SHARE * (1 - Math.exp(-Math.max(0, sinceStepMs) / CREEP_MS));
  return Math.min(FILL_HOLD, f + creep);
}

/**
 * Whether the preloader should let go, `elapsedMs` after navigation start: everything is in; or
 * past the soft cap with the opening view drawn; or past the hard cap whatever is in.
 */
export function shouldLeave(steps: ReadonlySet<LoadStep>, elapsedMs: number): boolean {
  if (LOAD_STEPS.every((s) => steps.has(s))) return true;
  if (elapsedMs >= PRELOADER_SOFT_CAP_MS && steps.has("frame")) return true;
  return elapsedMs >= PRELOADER_CAP_MS;
}

/** `shouldLeave` for this page's steps. */
export const timeToLeave = (elapsedMs: number): boolean => shouldLeave(done, elapsedMs);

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
