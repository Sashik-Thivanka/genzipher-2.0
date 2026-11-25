/**
 * Scroll → journey progress.
 *
 * Each chapter (a `[data-chapter]` section) is one composed camera shot. Its
 * anchor is the scroll offset where the section's centre meets the
 * viewport's centre (clamped to the page); the first chapter anchors at 0.
 * Past the last anchor (the footer) progress holds at the final shot.
 * Progress is a fractional chapter index: 2.5 means halfway between the third
 * and fourth shots. The 3D camera, the chapter rail and the atmosphere all
 * read from this one store.
 */

export type SectionBox = { top: number; height: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Scroll offsets at which each chapter's shot is fully composed. Strictly increasing. */
export function computeAnchors(sections: SectionBox[], viewport: number, maxScroll: number): number[] {
  const anchors = sections.map((s, i) =>
    i === 0 ? 0 : clamp(s.top + s.height / 2 - viewport / 2, 0, maxScroll),
  );
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
  return anchors;
}

/** Fractional chapter index for a scroll offset: linear between anchors, clamped at the ends. */
export function progressFor(y: number, anchors: number[]): number {
  if (anchors.length < 2 || y <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (y <= anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
  }
  return anchors.length - 1;
}

/** The chapter whose shot is closest to the current progress. */
export const activeChapter = (progress: number, count: number) =>
  clamp(Math.round(progress), 0, Math.max(0, count - 1));

type Listener = () => void;

/** Mutable singleton read every frame; plain fields so the render loop never allocates. */
export const journey = {
  /** Target progress from the current scroll position. */
  target: 0,
  anchors: [0, 1] as number[],
  count: 1,
  active: 0,
};

const listeners = new Set<Listener>();

/** Subscribe to active-chapter changes (for the rail and header). */
export function subscribeActive(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Re-measure section positions. Call after layout changes (resize, fonts). */
export function measureJourney() {
  if (typeof document === "undefined") return;
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]"));
  const scrollY = window.scrollY;
  const viewport = window.innerHeight;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - viewport);
  journey.count = sections.length;
  journey.anchors = computeAnchors(
    sections.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + scrollY, height: r.height };
    }),
    viewport,
    maxScroll,
  );
  updateJourney(scrollY);
}

/** Map the current scroll offset to progress; notifies when the active chapter changes. */
export function updateJourney(scrollY: number) {
  journey.target = progressFor(scrollY, journey.anchors);
  const active = activeChapter(journey.target, journey.count);
  if (active !== journey.active) {
    journey.active = active;
    listeners.forEach((l) => l());
  }
}

/** Inverse of progressFor: the scroll offset where progress equals `p` (fractions allowed). */
export function scrollForProgress(p: number, anchors: number[]): number {
  if (!anchors.length) return 0;
  const last = anchors.length - 1;
  const c = clamp(p, 0, last);
  const i = Math.min(Math.floor(c), Math.max(0, last - 1));
  if (last === 0) return anchors[0];
  return anchors[i] + (anchors[i + 1] - anchors[i]) * (c - i);
}

/** Scroll offset for a journey progress on the live page (review screenshots, jumps). */
export const anchorFor = (progress: number) => scrollForProgress(progress, journey.anchors);
