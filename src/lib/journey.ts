/**
 * Scroll → journey progress.
 *
 * Each chapter (a `[data-chapter]` section) composes one camera shot. Its
 * anchor is the scroll offset where the section's centre meets the centre of
 * the view below the header, or, for a section taller than that, where its
 * top sits just under the header (clamped to the page); the first chapter
 * anchors at 0.
 * Past the last anchor (the footer) progress holds at the final shot.
 *
 * Two units live here. Chapter progress (2.5 = halfway between the third and
 * fourth chapters) drives the rail and header. Camera progress counts shots
 * along the camera path, which has more shots than there are chapters
 * (CHAPTER_SHOTS maps one to the other). The 3D camera, the scene lighting
 * and the page's light all read camera progress from this one store.
 */
import { CHAPTER_SHOTS, SHOT } from "@/components/scene/layout";
import { exposeForReview } from "./debug";


/** `center`: the block reserves room for the scene above its text, so it stays centred however tall. */
export type SectionBox = { top: number; height: number; center?: boolean };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A block taller than the view starts this far (a fraction of the view) under the header at its stop. */
export const READ_GAP = 0.04;

/**
 * Scroll offsets at which each chapter's shot is fully composed. Strictly increasing. `inset` is the
 * fixed header's height: a block that fits below it is centred there; a taller one starts just under it,
 * so a chapter's heading is on screen at its own stop.
 */
export function computeAnchors(sections: SectionBox[], viewport: number, maxScroll: number, inset = 0): number[] {
  const room = viewport - inset;
  const anchors = sections.map((s, i) =>
    i === 0
      ? clamp(s.top, 0, maxScroll)
      : clamp(
          s.height <= room || s.center ? s.top + s.height / 2 - (inset + room / 2) : s.top - inset - READ_GAP * viewport,
          0,
          maxScroll,
        ),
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

/**
 * Where each chapter becomes the active one (for the rail and the header): halfway from the previous
 * chapter's last stop to this chapter's anchor. A chapter's last stop is its anchor, or the end of its
 * last waypoint's hold (the corridor's doors, the prize pillars), so it stays active while it is read.
 */
export function chapterStarts(anchors: number[], lastStops: number[]): number[] {
  const starts: number[] = [];
  anchors.forEach((a, i) => starts.push(i === 0 ? 0 : Math.max(starts[i - 1], (lastStops[i - 1] + a) / 2)));
  return starts;
}

/**
 * The door counter on phones: the number (1-based) of the door whose hold is nearest scroll offset `y`,
 * given each door's hold centre; null more than half a screen (`vh`) before the first or after the last.
 */
export function doorCounter(y: number, doors: number[], vh: number): number | null {
  if (!doors.length || y < doors[0] - vh / 2 || y > doors[doors.length - 1] + vh / 2) return null;
  let best = 0;
  for (let i = 1; i < doors.length; i++) if (Math.abs(y - doors[i]) < Math.abs(y - doors[best])) best = i;
  return best + 1;
}

/** The chapter active at scroll offset `y`: the last whose start it has reached. */
export function activeAt(y: number, starts: number[]): number {
  let active = 0;
  for (let i = 1; i < starts.length; i++) if (y >= starts[i]) active = i;
  return active;
}

/**
 * Where a timeline gate "opens": its item's top crosses this fraction of the
 * viewport. The DOM gate markers and the 3D camera both key off this line.
 */
export const GATE_LINE = 0.62;

/** A point on the scroll → camera-progress curve. */
export type Knot = { y: number; p: number };

/**
 * A place the camera stops: centred on scroll offset `y`, it holds camera
 * progress `p` for `hold` pixels of scroll (0: it passes straight through).
 * Waypoints carry a `group` (the corridor's doors, the format's two rounds).
 */
export type Stop = { y: number; hold: number; p: number; group?: string };

/**
 * Merge chapter stops with waypoint stops into one curve. A chapter stop that
 * falls strictly inside a waypoint group's progress range is dropped, so the
 * group alone shapes that stretch. Each stop gives one knot, or two (start and
 * end) when it holds. Knots keep y strictly and p non-strictly increasing.
 */
export function buildKnots(chapters: readonly Stop[], waypoints: readonly Stop[]): Knot[] {
  const ranges = new Map<string, [number, number]>();
  for (const w of waypoints) {
    const key = w.group ?? "";
    const r = ranges.get(key);
    ranges.set(key, r ? [Math.min(r[0], w.p), Math.max(r[1], w.p)] : [w.p, w.p]);
  }
  const inside = (p: number) => [...ranges.values()].some(([lo, hi]) => p > lo && p < hi);
  const kept = [...chapters.filter((c, i) => i === 0 || !inside(c.p)), ...fitHolds(waypoints)];
  const knots = kept
    .flatMap((s): Knot[] => (s.hold > 0 ? [{ y: s.y - s.hold / 2, p: s.p }, { y: s.y + s.hold / 2, p: s.p }] : [{ y: s.y, p: s.p }]))
    .sort((a, b) => a.y - b.y);
  const out: Knot[] = [];
  for (const k of knots) {
    const prev = out[out.length - 1];
    if (prev && (k.y <= prev.y || k.p < prev.p)) continue;
    out.push(k);
  }
  return out;
}

/** Of the scroll between two neighbouring waypoints, the share always left for travelling. */
const MIN_TRAVEL = 0.4;

/**
 * Neighbouring waypoints whose holds would overlap (a short block on a short
 * screen) keep their holds, shrunk in proportion, so each still holds and
 * the camera still has MIN_TRAVEL of the gap to move between them.
 */
function fitHolds(waypoints: readonly Stop[]): Stop[] {
  const out = [...waypoints].sort((a, b) => a.y - b.y).map((w) => ({ ...w }));
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1];
    const b = out[i];
    const gap = b.y - a.y;
    const room = gap * (1 - MIN_TRAVEL);
    const want = (a.hold + b.hold) / 2;
    if (want > room && want > 0) {
      const k = room / want;
      // Shrinking b can't undo a's fit with its own predecessor; a only gets smaller.
      a.hold *= k;
      b.hold *= k;
    }
  }
  return out;
}

/**
 * Where the curve holds at progress `p`: the scroll offsets its hold starts and ends at (the first and
 * last knot at `p`), or null if it only passes through `p` or never reaches it.
 */
export function holdSpan(knots: readonly Knot[], p: number): [number, number] | null {
  let first = -1;
  let last = -1;
  knots.forEach((k, i) => {
    if (k.p !== p) return;
    if (first < 0) first = i;
    last = i;
  });
  return first >= 0 && last > first ? [knots[first].y, knots[last].y] : null;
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

/**
 * The scroll offset where the camera reaches progress `p` (the inverse of
 * progressAlong). Where the curve holds at `p`, the middle of the hold.
 */
export function scrollForTarget(p: number, knots: Knot[]): number {
  if (!knots.length) return 0;
  if (p <= knots[0].p) return knots[0].y;
  const last = knots[knots.length - 1];
  if (p >= last.p) return last.y;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[i];
    const b = knots[i + 1];
    if (p < a.p || p > b.p) continue;
    if (b.p === a.p) return (a.y + b.y) / 2;
    // On a knot that opens a hold, prefer the hold's middle.
    const next = knots[i + 2];
    if (p === b.p && next && next.p === b.p) return (b.y + next.y) / 2;
    return a.y + ((p - a.p) / (b.p - a.p)) * (b.y - a.y);
  }
  return last.y;
}

type Size = { w: number; h: number };

/**
 * Whether a resize reflows the page's chapters so the visitor should be
 * carried to where their progress now lies. On a touch screen a change of
 * height alone is the browser's toolbar showing or hiding as the visitor
 * scrolls: following it would pull them back.
 */
export function reflowsChapters(prev: Size, next: Size, touch: boolean): boolean {
  if (prev.w !== next.w) return true;
  return !touch && prev.h !== next.h;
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
  /** Scroll offset where each chapter becomes active (chapterStarts). */
  starts: [0] as number[],
  /** Scroll offset at the middle of each corridor door's hold. */
  doors: [] as number[],
  /** Where each corridor door's hold starts and ends, in scroll (as fitted into the curve), or null. */
  doorHolds: [] as ([number, number] | null)[],
  /** The scroll offset last mapped (updateJourney), and the viewport's height. */
  scroll: 0,
  viewport: 1,
};

const listeners = new Set<Listener>();

/** Subscribe to active-chapter changes (for the rail and header). */
export function subscribeActive(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A hold written on an element, in viewport heights, as pixels. */
const holdOf = (el: Element, attr: string, viewport: number) => (Number(el.getAttribute(attr)) || 0) * viewport;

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
      // data-chapter-anchor="center" keeps it centred (room for the scene above its text).
      const anchor = el.querySelector<HTMLElement>("[data-chapter-anchor]");
      const r = (anchor ?? el).getBoundingClientRect();
      return { top: r.top + scrollY, height: r.height, center: anchor?.dataset.chapterAnchor === "center" };
    }),
    viewport,
    maxScroll,
    document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0,
  );
  const chapterStops: Stop[] = journey.anchors.map((y, i) => ({
    y,
    hold: i === 0 ? 0 : holdOf(sections[i], "data-chapter-hold", viewport),
    p: journey.chapterShots[i] ?? i,
  }));
  // A waypoint's hold starts as its block's top reaches the reading line.
  const waypoint = (el: HTMLElement, p: number, group: string): Stop => {
    const hold = holdOf(el, "data-hold", viewport);
    return { y: el.getBoundingClientRect().top + scrollY - viewport * GATE_LINE + hold / 2, hold, p, group };
  };
  // Each corridor door is a waypoint: the camera stands before door N while milestone N is read.
  const gates = Array.from(document.querySelectorAll<HTMLElement>("[data-gate]"));
  const doors = journey.gateShots.length === gates.length ? gates.map((el, i) => waypoint(el, journey.gateShots[i], "doors")) : [];
  // Named waypoints stop the camera at a named shot (the two rounds before Anubis).
  const named = Array.from(document.querySelectorAll<HTMLElement>("[data-waypoint]")).flatMap((el) => {
    const p = SHOT[el.dataset.waypoint as keyof typeof SHOT];
    // Waypoints group by chapter: the rounds at Anubis, the prize pillars.
    return p === undefined ? [] : [waypoint(el, p, el.closest<HTMLElement>("[data-chapter]")?.id ?? "named")];
  });
  journey.knots = buildKnots(chapterStops, [...doors, ...named]);
  // Each chapter's last stop: its anchor, or the end of its last waypoint's hold (the doors belong to the journey).
  const lastStops = [...journey.anchors];
  const chapterOf = (group: string | undefined) => sections.findIndex((el) => el.id === (group === "doors" ? "journey" : group));
  for (const w of [...doors, ...named]) {
    const i = chapterOf(w.group);
    if (i >= 0) lastStops[i] = Math.max(lastStops[i], w.y + w.hold / 2);
  }
  journey.starts = chapterStarts(journey.anchors, lastStops);
  journey.doors = doors.map((d) => d.y);
  journey.doorHolds = doors.map((d) => holdSpan(journey.knots, d.p));
  journey.viewport = viewport;
  updateJourney(scrollY);
}

/**
 * Watch the page's height: when it changes (an FAQ answer opens, copy reflows), call `measure` once
 * the change settles, so the camera's stops stay where the page puts them. Feed it each height seen;
 * the first is the one already measured. `schedule` runs a callback later and returns its cancel.
 */
export function heightWatch(measure: () => void, schedule: (fn: () => void) => () => void) {
  let last: number | null = null;
  let cancel: (() => void) | null = null;
  return (height: number) => {
    if (last === null) {
      last = height;
      return;
    }
    if (Math.abs(height - last) < 1) return;
    last = height;
    cancel?.();
    cancel = schedule(() => {
      cancel = null;
      measure();
    });
  };
}

/** The 3D scene registers where its camera meets each gate; the page re-measures. */
export function setGateShots(progress: number[]) {
  journey.gateShots = progress;
  measureJourney();
}

/** Map the current scroll offset to camera progress; notifies when the active chapter changes. */
export function updateJourney(scrollY: number) {
  journey.scroll = scrollY;
  journey.target = progressAlong(scrollY, journey.knots);
  // The rail and header follow chapters, not the camera's finer waypoints.
  const active = activeAt(scrollY, journey.starts);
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
if (typeof window !== "undefined" && exposeForReview(process.env.NODE_ENV, window.location.search)) Object.assign(window, { __gzJourney: journey });
