/**
 * The page as part of the scene. Runs every frame on the camera's clock
 * (SmoothScroll's ticker) and writes CSS variables, so React never
 * re-renders while you scroll.
 *
 * - Depth: blocks marked `data-depth` rise out of the haze as they come into
 *   view and pass the camera as they leave, the way the 3D world moves.
 *   `data-depth-enter` and `data-depth-exit` move the lines where that happens
 *   (fractions of the viewport from the top); the timeline uses them so each
 *   gate's details leave as the camera walks through that gate.
 *   `data-depth-lag` delays items in a row, one step per index.
 * - Light: the scene's light (moon, torches, sunrise) tints the text glow,
 *   the veil and stone surfaces through `--scene-glow` and `--veil-rgb`.
 * - Veil: one fixed veil darkens the side of the view the text sits on. Each
 *   `data-veil` section adds its kind, weighted by how much of it is on screen.
 *   Only the last three chapters (Partners, FAQ, Contact) ask for one; the
 *   rest sit straight on the scene, their text carrying its own dark halo.
 *
 * Reduced motion keeps the light and the veil but turns depth off: every
 * block stays put and fully visible.
 */
import { zones } from "@/components/scene/layout";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/** A block is fully in once its top rises to this fraction of the viewport. */
export const ENTER_LINE = 0.78;
/** A block starts to recede once its bottom rises above this fraction of the viewport. */
export const EXIT_LINE = 0.34;
/** A chapter heading's exit line: it stays whole until it nears the header (see SectionHeading). */
export const HEADING_EXIT = 0.12;
/** How much of the viewport a block's bottom travels while it recedes. */
export const EXIT_SPAN = 0.28;
/** Each lag step delays a block's entrance by this fraction of the viewport. */
const LAG_STEP = 0.05;
/**
 * Above this viewport height depth stays off and every block is plain. No
 * screen is this tall; renderers that lay the whole page out at once (search
 * crawlers, full-page captures) are, and would otherwise see blocks fading.
 */
export const DEPTH_MAX_VIEWPORT = 2400;

/** 0 → 1 as a block rises from the bottom edge to its enter line. `top` is viewport-relative. */
export function depthIn(top: number, vh: number, enter = ENTER_LINE, lag = 0) {
  const start = vh * (1 - lag * LAG_STEP);
  const end = vh * (enter - lag * LAG_STEP);
  return ease(clamp01((start - top) / (start - end)));
}

/** 0 → 1 as a block's bottom rises from its exit line toward the top edge. */
export function depthOut(bottom: number, vh: number, exit = EXIT_LINE) {
  const start = vh * exit;
  const end = vh * Math.max(0.02, exit - EXIT_SPAN);
  return ease(clamp01((start - bottom) / (start - end)));
}

/** Share of the viewport a box covers (0 → 1). `top` is a page offset. */
export function coverage(top: number, height: number, scrollY: number, vh: number) {
  const overlap = Math.min(top + height, scrollY + vh) - Math.max(top, scrollY);
  return clamp01(overlap / vh);
}

/** A veil reaches full strength once its section fills a little under half the view. */
export const veilWeight = (cover: number) => ease(clamp01(cover / 0.45));
/**
 * The veil's strength for its cover, yielding to a carving being read (`reading`, 0-1): at a reading
 * stop the stone is lit for reading and carries the copy, and a veil over it would only dim it.
 */
export const veilAt = (cover: number, reading: number, pageText = false) =>
  veilWeight(cover) * (1 - clamp01(pageText ? Math.min(reading, TEXT_YIELD) : reading));
/**
 * How far a veil yields to the reading light while its chapter's own page text is on screen: the
 * text needs the veil too (the Partners heading over the dawn sky, above the tablets being read).
 */
export const TEXT_YIELD = 0.5;

/** The veils on the left and right of a wide screen: each darkens only its text's side. */
const SIDE_VEILS = new Set<VeilKind>(["left", "right"]);
/**
 * Every veil's strength for the cover of each kind (veilCover), the reading level and the kinds with
 * page text showing (pageTextOn).
 * - A side veil keeps off the carving the camera frames: it comes back in full while its text shows.
 * - The centre and bottom veils lie over the carving too: they yield half way while their text shows.
 * - The phones' even veil (it stands in for the side veils: phones stack text across the full width)
 *   covers the carving outright: it yields in full, and `lost` is how much veil the text on screen lost
 *   by it, which its halo makes up (globals.css, --veil-lost).
 */
export function veils(sums: Record<VeilKind | "deep", number>, read: number, text: ReadonlySet<VeilKind | "deep">) {
  const out = { left: 0, right: 0, center: 0, bottom: 0, even: 0, lost: 0, deep: veilAt(sums.deep, read, text.has("deep")) };
  let full = 0;
  for (const kind of VEIL_KINDS) {
    out[kind] = SIDE_VEILS.has(kind) && text.has(kind) ? veilWeight(sums[kind]) : veilAt(sums[kind], read, text.has(kind));
    if (kind === "bottom") continue;
    out.even = Math.max(out.even, veilAt(sums[kind], read));
    if (text.has(kind)) full = Math.max(full, veilWeight(sums[kind]));
  }
  out.lost = Math.max(0, full - out.even);
  return out;
}

/** A block of page text: its place on the page, its chapter's veil kind and depth, and its opacity now. */
export type TextBlock = { top: number; height: number; kind: VeilKind | undefined; deep: boolean; opacity: number };
/** The veil kinds (and "deep") with page text showing: on screen, and not faded out by depth. */
export function pageTextOn(text: readonly TextBlock[], scrollY: number, vh: number) {
  const on = new Set<VeilKind | "deep">();
  for (const t of text) {
    if (!t.kind || t.opacity < 0.25 || coverage(t.top, t.height, scrollY, vh) <= 0) continue;
    on.add(t.kind);
    if (t.deep) on.add("deep");
  }
  return on;
}

/** Each carved face's reading level (0-1), reported every frame by the scene (CarvedFace). */
const reading = new Map<string, number>();
/** Report a carved face's reading level; null when it is gone, or its copy shows on the page. */
export function reportReading(id: string, level: number | null) {
  if (level === null) reading.delete(id);
  else reading.set(id, level);
}
/** How much the view is given to reading a carving right now: the strongest level reported. */
export function readingNow() {
  let m = 0;
  for (const v of reading.values()) m = Math.max(m, v);
  return m;
}

type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

const MOON_GLOW: RGB = [204, 198, 186];
const TORCH_GLOW: RGB = [255, 156, 72];
const SUN_GLOW: RGB = [240, 196, 140];
const NIGHT_VEIL: RGB = [28, 20, 17]; // umber canvas
const STONE_VEIL: RGB = [17, 11, 8];
const DAWN_VEIL: RGB = [42, 28, 18]; // warm dusk

/**
 * The page's light for a point on the journey: the glow text catches and the
 * colour of the dark behind it. Umber outside, torchlit stone inside the
 * temple, warm dusk at dawn (a cold veil over the sunrise turns it grey).
 */
export function lightAt(cameraProgress: number) {
  const { inside, dawn } = zones(cameraProgress);
  return {
    inside,
    dawn,
    glow: mix(mix(MOON_GLOW, TORCH_GLOW, inside), SUN_GLOW, dawn),
    glowAlpha: 0.08 + 0.08 * inside + 0.08 * dawn,
    veil: mix(mix(NIGHT_VEIL, STONE_VEIL, inside), DAWN_VEIL, dawn),
  };
}

export const VEIL_KINDS = ["left", "right", "center", "bottom"] as const;
export type VeilKind = (typeof VEIL_KINDS)[number];

type Block = {
  el: HTMLElement;
  top: number;
  height: number;
  enter: number;
  exit: number;
  lag: number;
  inV: string;
  outV: string;
  moving: boolean;
  /** The veil of the chapter it sits in, if any (see pageTextOn). */
  kind: VeilKind | undefined;
  deep: boolean;
};

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) ? n : fallback;
};

/** `deep`: the chapter sits over a bright sky (the sunrise), and its veil darkens further (`--veil-deep`). */
type Zone = { top: number; height: number; kind: VeilKind; deep?: boolean };
type Span = { top: number; height: number };
/**
 * Something the stone may carry: carved copy, or a reading stop (a door, a round's stela, the room
 * before a pillar) with the `legible` states of the carved copy in it and whether it has text of its own.
 */
export type CarvedBlock = Span & { legible: readonly (string | undefined)[]; pageText: boolean };

/**
 * The blocks that need no veil: no text of their own, and none of their carved copy too small to read
 * here (that copy shows on the veil). Copy not painted yet reads on its own backdrop.
 */
export function veilHoles(blocks: readonly CarvedBlock[]): Span[] {
  return blocks.filter((b) => !b.pageText && b.legible.every((l) => l !== "false"));
}

/**
 * How much of the view each veil kind's text covers: every `data-veil`
 * chapter on screen, less its copy that is carved into the stone right now
 * (that copy is the stone itself, and a veil over it only dims it). `deep` is
 * the share covered by chapters over a bright sky (`data-veil-deep`).
 */
export function veilCover(zones: Zone[], carved: Span[], scrollY: number, vh: number): Record<VeilKind | "deep", number> {
  const sums: Record<VeilKind | "deep", number> = { left: 0, right: 0, center: 0, bottom: 0, deep: 0 };
  for (const z of zones) {
    let hole = 0;
    for (const c of carved) if (c.top >= z.top && c.top < z.top + z.height) hole += coverage(c.top, c.height, scrollY, vh);
    const share = Math.max(0, coverage(z.top, z.height, scrollY, vh) - hole);
    sums[z.kind] += share;
    if (z.deep) sums.deep += share;
  }
  return sums;
}

let blocks: Block[] = [];
let zonesOnPage: Zone[] = [];
let carvedOnPage: (Span & { carved: HTMLElement[]; pageText: boolean })[] = [];
let depthOn = false;
let lastCamera = 0;
const written = new Map<string, string>();

function setRootVar(name: string, value: string) {
  if (written.get(name) === value) return;
  written.set(name, value);
  document.documentElement.style.setProperty(name, value);
}

/** Start syncing. Depth only runs when motion is allowed. */
export function initStage(motion: boolean) {
  depthOn = motion;
  document.documentElement.classList.add("stage-live");
  measureStage();
}

/** Re-measure blocks and sections. Call after layout changes (resize, fonts). */
export function measureStage() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  const y = window.scrollY;
  // Measure without the depth transforms, or receding blocks would report shifted boxes.
  html.classList.add("stage-measuring");
  const vh = window.innerHeight;
  blocks = depthOn
    ? Array.from(document.querySelectorAll<HTMLElement>("[data-depth]")).map((el) => {
        const r = el.getBoundingClientRect();
        const top = r.top + y;
        return {
          el,
          top,
          height: r.height,
          enter: restingEnter(num(el.dataset.depthEnter, ENTER_LINE), top, vh),
          exit: restingExit(num(el.dataset.depthExit, EXIT_LINE), top + r.height, vh),
          lag: num(el.dataset.depthLag, 0),
          inV: "",
          outV: "",
          moving: false,
          kind: el.closest<HTMLElement>("[data-veil]")?.dataset.veil as VeilKind | undefined,
          deep: !!el.closest("[data-veil-deep]"),
        };
      })
    : [];
  html.classList.remove("stage-measuring");
  zonesOnPage = Array.from(document.querySelectorAll<HTMLElement>("[data-veil]")).map((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top + y, height: r.height, kind: (el.dataset.veil as VeilKind) ?? "center", deep: el.hasAttribute("data-veil-deep") };
  });
  // A reading stop counts as a whole (a door's copy fills a third of its stop, the camera all of it);
  // carved copy outside any stop counts on its own.
  const stops = Array.from(document.querySelectorAll<HTMLElement>("[data-gate], [data-waypoint]"));
  const loose = Array.from(document.querySelectorAll<HTMLElement>("[data-carved]")).filter((el) => !el.closest("[data-gate], [data-waypoint]"));
  carvedOnPage = [...stops, ...loose].map((el) => {
    const r = el.getBoundingClientRect();
    const carved = el.matches("[data-carved]") ? [el] : Array.from(el.querySelectorAll<HTMLElement>("[data-carved]"));
    const carvedText = carved.reduce((n, c) => n + (c.textContent?.trim().length ?? 0), 0);
    return { top: r.top + y, height: r.height, carved, pageText: (el.textContent?.trim().length ?? 0) > carvedText };
  });
  updateStage(y, lastCamera);
}

/**
 * A block that starts on screen (the hero) is fully there on load: its enter
 * line drops to where it rests, even at the bottom edge. Nor may it begin the
 * page already receding: on a tall phone its bottom can sit above its exit
 * line before any scrolling, so its exit line drops to just above where it
 * rests, and it leaves as soon as the visitor scrolls, not before.
 */
export function restingEnter(enter: number, topOnPage: number, vh: number) {
  return topOnPage < vh ? Math.min(0.995, Math.max(enter, topOnPage / vh + 0.005)) : enter;
}

export function restingExit(exit: number, bottomOnPage: number, vh: number) {
  return bottomOnPage < vh ? Math.min(exit, bottomOnPage / vh - 0.01) : exit;
}

const fixed3 = (v: number) => v.toFixed(3);
/** A depth block's opacity as globals.css draws it from --d-in and --d-out. */
const opacityOf = (b: Block) => {
  const i = Number(b.inV || 1);
  const o = Number(b.outV || 0);
  return i * i * (1 - o) * (1 - o);
};

/** Apply depth, veil and light for a scroll offset and camera progress. */
export function updateStage(scrollY: number, cameraProgress: number) {
  lastCamera = cameraProgress;
  const vh = window.innerHeight;
  const depthLive = vh <= DEPTH_MAX_VIEWPORT;

  for (const b of blocks) {
    const top = b.top - scrollY;
    const i = depthLive ? fixed3(depthIn(top, vh, b.enter, b.lag)) : "1.000";
    const o = depthLive ? fixed3(depthOut(top + b.height, vh, b.exit)) : "0.000";
    if (i !== b.inV) {
      b.el.style.setProperty("--d-in", i);
      b.inV = i;
    }
    if (o !== b.outV) {
      b.el.style.setProperty("--d-out", o);
      b.outV = o;
    }
    // Mid-transition only: hidden and settled blocks need no layer or blur.
    const iv = Number(i);
    const ov = Number(o);
    const moving = (iv > 0 && iv < 1) || (ov > 0 && ov < 1);
    if (moving !== b.moving) {
      b.el.toggleAttribute("data-depth-moving", moving);
      b.moving = moving;
    }
  }

  // Carved copy is live while the world shows it (see globals.css): motion allowed, scene ready, carvings on, legible here.
  const html = document.documentElement;
  const carving = depthOn && html.dataset.scene === "ready" && html.dataset.carving !== "off";
  const holes = carving ? veilHoles(carvedOnPage.map((b) => ({ ...b, legible: b.carved.map((c) => c.dataset.legible) }))) : [];
  const sums = veilCover(zonesOnPage, holes, scrollY, vh);
  const read = carving ? readingNow() : 0;
  const text = read > 0 ? pageTextOn(blocks.map((b) => ({ ...b, opacity: opacityOf(b) })), scrollY, vh) : new Set<VeilKind | "deep">();
  const v = veils(sums, read, text);
  for (const kind of VEIL_KINDS) setRootVar(`--veil-${kind}`, fixed3(v[kind]));
  setRootVar("--veil-even", fixed3(v.even));
  setRootVar("--veil-lost", fixed3(v.lost));
  setRootVar("--veil-deep", fixed3(v.deep));

  const light = lightAt(cameraProgress);
  setRootVar("--inside", fixed3(light.inside));
  setRootVar("--dawn", fixed3(light.dawn));
  setRootVar("--scene-glow", light.glow.join(" "));
  setRootVar("--glow-a", light.glowAlpha.toFixed(2));
  setRootVar("--veil-rgb", light.veil.join(" "));
}
