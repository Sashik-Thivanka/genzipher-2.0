/**
 * Scroll → journey progress.
 *
 * Each chapter (a `[data-chapter]` section) composes one camera shot. Its
 * anchor is the scroll offset where the section's centre meets the
 * viewport's centre (clamped to the page); the first chapter anchors at 0.
 * Past the last anchor (the footer) progress holds at the final shot.
 *
 * Two units live here. Chapter progress (2.5 = halfway between the third and
 * fourth chapters) drives the rail and header. Camera progress counts shots
 * along the camera path, which has more shots than there are chapters
 * (CHAPTER_SHOTS maps one to the other). The 3D camera, the scene lighting
 * and the page's light all read camera progress from this one store.
 */
import { CHAPTER_SHOTS } from "@/components/scene/layout";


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

/**
 * Where a timeline gate "opens": its item's top crosses this fraction of the
 * viewport. The DOM gate markers and the 3D camera both key off this line.
 */
export const GATE_LINE = 0.62;

/** A point on the scroll → camera-progress curve. */
export type Knot = { y: number; p: number };

/**
 * Merge chapter anchors with extra waypoints (scroll offset → camera
 * progress) into one increasing curve. Chapter i lands on camera shot
 * `shots[i]` (its index when no map is given). Chapter knots that fall inside
 * the waypoints' progress range are dropped, so the waypoints alone shape
 * that stretch.
 */
export function buildKnots(anchors: number[], waypoints: Knot[], shots: readonly number[] = []): Knot[] {
  const chapter = anchors.map((y, i) => ({ y, p: shots[i] ?? i }));
  if (!waypoints.length) return chapter;
  const lo = Math.min(...waypoints.map((w) => w.p));
  const hi = Math.max(...waypoints.map((w) => w.p));
  const merged = [...chapter.filter((k) => k.p <= lo || k.p >= hi || k.p === 0), ...waypoints].sort((a, b) => a.y - b.y);
  const out: Knot[] = [];
  for (const k of merged) {
    const prev = out[out.length - 1];
    if (prev && (k.y <= prev.y || k.p <= prev.p)) continue;
    out.push(k);
  }
  return out;
}

/** Progress at a scroll offset: linear between knots, clamped at the ends. */
export function progressAlong(y: number, knots: Knot[]): number {
  if (!knots.length) return 0;
  if (y <= knots[0].y) return knots[0].p;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i];
    const b = knots[i + 1];
    if (y <= b.y) return a.p + ((y - a.y) / (b.y - a.y)) * (b.p - a.p);
  }
  return knots[knots.length - 1].p;
}

type Listener = () => void;

/** Mutable singleton read every frame; plain fields so the render loop never allocates. */
export const journey = {
  /** Target camera progress from the current scroll position. */
  target: 0,
  /** Scroll offset of each chapter's composed shot. */
  anchors: [0, 1] as number[],
  /** The scroll → camera-progress curve: chapter anchors plus gate waypoints. */
  knots: [{ y: 0, p: 0 }] as Knot[],
  /** Camera progress at which the camera stands before each gate (set by the 3D scene). */
  gateShots: [] as number[],
  /** Camera shot each chapter composes. */
  chapterShots: CHAPTER_SHOTS,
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
      // A chapter may name the block its shot frames (data-chapter-anchor),
      // when the section carries extra room for the camera beyond its text.
      const r = (el.querySelector<HTMLElement>("[data-chapter-anchor]") ?? el).getBoundingClientRect();
      return { top: r.top + scrollY, height: r.height };
    }),
    viewport,
    maxScroll,
  );
  // Each timeline gate becomes a camera waypoint: the camera stands before
  // gate N exactly when phase N opens on the page.
  const gates = Array.from(document.querySelectorAll<HTMLElement>("[data-gate]"));
  const waypoints =
    journey.gateShots.length === gates.length
      ? gates.map((el, i) => ({ y: el.getBoundingClientRect().top + scrollY - viewport * GATE_LINE, p: journey.gateShots[i] }))
      : [];
  journey.knots = buildKnots(journey.anchors, waypoints, journey.chapterShots);
  updateJourney(scrollY);
}

/** The 3D scene registers where its camera meets each gate; the page re-measures. */
export function setGateShots(progress: number[]) {
  journey.gateShots = progress;
  measureJourney();
}

/** Map the current scroll offset to camera progress; notifies when the active chapter changes. */
export function updateJourney(scrollY: number) {
  journey.target = progressAlong(scrollY, journey.knots);
  // The rail and header follow chapters, not the camera's finer waypoints.
  const active = activeChapter(progressFor(scrollY, journey.anchors), journey.count);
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

/** The camera shot a chapter composes (reduced motion cuts straight to it). */
export const shotForChapter = (chapter: number) => journey.chapterShots[chapter] ?? chapter;

/** Camera progress at the last chapter's shot: the end of the journey. */
export const lastShot = () => journey.chapterShots[journey.chapterShots.length - 1] ?? journey.count - 1;

/** Scroll offset for a chapter progress on the live page (review screenshots, jumps). */
export const anchorFor = (progress: number) => scrollForProgress(progress, journey.anchors);

// Development only: lets review scripts inspect anchors and knots.
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { __gzJourney: journey });
