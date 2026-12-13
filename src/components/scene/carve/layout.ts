import { type Face, layoutClass } from "../layout";

/**
 * Lays carved copy out on a stone face. Units are metres on the face, from
 * its top-left corner; `y` is a run's baseline. Words never split: a line
 * breaks only where the copy has a space, and always where it has a newline. The body size is the largest in
 * [minBody, maxBody] at which everything fits (bisection to 1 mm), and every
 * other size follows from it.
 */

export type { Face };
export type CarveStyle = "heading" | "body" | "bold" | "label" | "next";
export type CarveRun = { text: string; style: CarveStyle };
/** A paragraph. `gapBefore` is in body lines (default 0.6); `align` defaults to left. */
export type CarveBlock = { runs: readonly CarveRun[]; gapBefore?: number; align?: "left" | "center" };
export type CarveFont = "display" | "body" | "bold";
/** Width in metres of `text` set in `font` at `size` metres. */
export type Measure = (text: string, font: CarveFont, size: number) => number;
/** `tracking`: extra space after every character, in metres. `lead`: room before the text for a mark, in metres. */
/** `width`: the run's text as laid out, from x + lead to its end; the painter keeps it inside that. */
export type PlacedRun = { text: string; style: CarveStyle; x: number; y: number; size: number; font: CarveFont; tracking: number; width: number; lead?: number };
/** `logo`: where a face's logo is set, in face metres (its top-left corner and size); the logo fits inside it. */
export type CarvedLayout = { runs: PlacedRun[]; bodySize: number; fits: boolean; logo?: { x: number; y: number; w: number; h: number } };
/**
 * `lineHeight`: in body sizes (default LINE_HEIGHT); a dense face may set it tighter, never below 1.3.
 * `logo`: the share of the face's inner height kept above the copy for a logo (a sponsor's mark).
 */
export type CarveOptions = { minBody?: number; maxBody?: number; headingScale?: number; lineHeight?: number; logo?: number };
/** Between a logo and the copy under it, in body lines. */
const LOGO_GAP = 0.7;

/**
 * Font, size relative to body, and tracking (per em) for each style. `lead`: ems of room before a
 * run, kept for a mark (the next milestone's gold leaf; see paint.ts).
 */
export const STYLE: Record<CarveStyle, { font: CarveFont; scale: number; tracking: number; lead?: number }> = {
  heading: { font: "display", scale: 1.9, tracking: 0 },
  body: { font: "body", scale: 1, tracking: 0 },
  bold: { font: "bold", scale: 1, tracking: 0 },
  // Dates: the fact students act on, so no smaller than 0.85 of the body.
  label: { font: "body", scale: 0.85, tracking: 0.12 },
  next: { font: "bold", scale: 0.85, tracking: 0.12, lead: 0.9 },
};
export const LINE_HEIGHT = 1.45;
const PARAGRAPH_GAP = 0.6;
/** Baseline below a line's top, in ems: half the leading plus the ascent. */
const BASELINE = 1.15;

type Segment = { text: string; style: CarveStyle; size: number; font: CarveFont; tracking: number; width: number; lead: number };
/** `breakBefore`: the copy has a newline before this word, so it starts a line. */
type Word = { segments: Segment[]; width: number; space: number; breakBefore?: boolean };
type Line = { words: Word[]; width: number; size: number; align: "left" | "center"; gap: number };

/** Split a block into unbreakable words; segments with no space between them stay one word. */
function words(block: CarveBlock, body: number, headingScale: number, measure: Measure): Word[] {
  const out: Word[] = [];
  let spaced = true;
  let broken = false;
  for (const run of block.runs) {
    const st = STYLE[run.style];
    const size = body * (run.style === "heading" ? headingScale : st.scale);
    const tracking = st.tracking * size;
    const width = (t: string) => measure(t, st.font, size) + tracking * t.length;
    let lead = (st.lead ?? 0) * size;
    // A no-break space (lib/typeset) joins its words into one; one before a separator ("2027 | 8 HOURS")
    // only keeps it off the next line in the page's copy: here a separator drops where a line breaks.
    for (const part of run.text.replace(/\u00a0\|/g, " |").split(/([^\S\u00a0]+)/)) {
      if (!part) continue;
      if (/^[^\S\u00a0]+$/.test(part)) {
        spaced = true;
        if (part.includes("\n")) broken = true;
        continue;
      }
      const seg: Segment = { text: part, style: run.style, size, font: st.font, tracking, width: lead + width(part), lead };
      lead = 0;
      const last = out[out.length - 1];
      if (!spaced && last) {
        last.segments.push(seg);
        last.width += seg.width;
      } else {
        out.push({ segments: [seg], width: seg.width, space: width(" "), ...(broken && out.length ? { breakBefore: true } : {}) });
      }
      spaced = false;
      broken = false;
    }
  }
  return out;
}

/** A word that only separates its neighbours ("7:00 PM | ONLINE"): dropped where a line breaks beside it. */
const isSeparator = (w: Word) => w.segments.map((s) => s.text).join("") === "|";

/** Drop separators left at either end of a wrapped line, with the space that joined them. */
function trimSeparators(line: Line): Line {
  while (line.words.length > 1 && isSeparator(line.words[line.words.length - 1])) {
    const w = line.words.pop()!;
    line.width -= w.space + w.width;
  }
  while (line.words.length > 1 && isSeparator(line.words[0])) {
    const w = line.words.shift()!;
    line.width -= w.width + line.words[0].space;
  }
  return line;
}

/** Fill lines up to `width`, breaking where a word would pass it or where the copy breaks the line. */
function wrap(ws: readonly Word[], width: number, align: Line["align"], gap: number): Line[] {
  const lines: Line[] = [];
  let line: Line = { words: [], width: 0, size: 0, align, gap };
  for (const w of ws) {
    const add = line.words.length ? w.space + w.width : w.width;
    if (line.words.length && (w.breakBefore || line.width + add > width)) {
      lines.push(trimSeparators(line));
      line = { words: [], width: 0, size: 0, align, gap: 0 };
    }
    line.width += line.words.length ? w.space + w.width : w.width;
    line.size = Math.max(line.size, ...w.segments.map((s) => s.size));
    line.words.push(w);
  }
  if (line.words.length) lines.push(trimSeparators(line));
  return lines;
}

/** Headings and labels balance their lines when they wrap (the page's `text-wrap: balance`); running text fills them. */
const balances = (block: CarveBlock) => block.runs.every((r) => r.style === "heading" || r.style === "label");

/**
 * A balanced wrap: the narrowest width that still takes no more lines than filling them does, so a
 * wrapped heading's lines come out near even rather than leaving a word alone on the last.
 */
function balance(ws: readonly Word[], avail: number, align: Line["align"], gap: number): Line[] {
  const filled = wrap(ws, avail, align, gap);
  if (filled.length < 2) return filled;
  let lo = Math.max(...ws.map((w) => w.width));
  let hi = avail;
  for (let k = 0; k < 16 && hi - lo > 1e-4 * avail; k++) {
    const mid = (lo + hi) / 2;
    if (wrap(ws, mid, align, gap).length <= filled.length) hi = mid;
    else lo = mid;
  }
  return wrap(ws, hi, align, gap);
}

function place(blocks: readonly CarveBlock[], face: Face, measure: Measure, body: number, headingScale: number, leading: number, logoShare = 0): CarvedLayout {
  const avail = face.w - 2 * face.pad;
  const lines: Line[] = [];
  let fits = true;
  blocks.forEach((block, bi) => {
    const gap = bi === 0 ? 0 : (block.gapBefore ?? PARAGRAPH_GAP) * leading * body;
    const ws = words(block, body, headingScale, measure);
    if (ws.some((w) => w.width > avail)) fits = false;
    lines.push(...(balances(block) ? balance : wrap)(ws, avail, block.align ?? "left", gap));
  });

  const textHeight = lines.reduce((h, l) => h + l.gap + l.size * leading, 0);
  // A logo sits above the copy, the two centred together on the face.
  const inner = face.h - 2 * face.pad;
  const logoH = logoShare * inner;
  const logoGap = logoH > 0 ? LOGO_GAP * leading * body : 0;
  const height = logoH + logoGap + textHeight;
  if (height > inner + 1e-9) fits = false;

  // Centre the whole vertically in whatever room is left.
  let top = face.pad + Math.max(0, (inner - height) / 2);
  const logo = logoH > 0 ? { x: face.pad, y: top, w: avail, h: logoH } : undefined;
  top += logoH + logoGap;
  const runs: PlacedRun[] = [];
  for (const line of lines) {
    top += line.gap;
    const y = top + line.size * BASELINE;
    let x = face.pad + (line.align === "center" ? (avail - line.width) / 2 : 0);
    let open: PlacedRun | null = null;
    line.words.forEach((w, wi) => {
      w.segments.forEach((seg, si) => {
        const spaced = wi > 0 && si === 0;
        if (spaced) x += w.space;
        if (open && open.style === seg.style) {
          open.text += (spaced ? " " : "") + seg.text;
        } else {
          open = { text: seg.text, style: seg.style, x, y, size: seg.size, font: seg.font, tracking: seg.tracking, width: 0, ...(seg.lead ? { lead: seg.lead } : {}) };
          runs.push(open);
        }
        x += seg.width;
        open.width = x - open.x - (open.lead ?? 0);
      });
    });
    top += line.size * leading;
  }
  return { runs, bodySize: body, fits, ...(logo ? { logo } : {}) };
}

export function layoutCarving(blocks: readonly CarveBlock[], face: Face, measure: Measure, opts: CarveOptions = {}): CarvedLayout {
  const { minBody = 0.05, maxBody = 0.16, headingScale = STYLE.heading.scale, lineHeight = LINE_HEIGHT, logo = 0 } = opts;
  const at = (b: number) => place(blocks, face, measure, b, headingScale, Math.max(1.3, lineHeight), logo);
  const largest = at(maxBody);
  if (largest.fits) return largest;
  let best = at(minBody);
  if (!best.fits) return best;
  let lo = minBody;
  let hi = maxBody;
  while (hi - lo > 0.001) {
    const mid = (lo + hi) / 2;
    const r = at(mid);
    if (r.fits) {
      lo = mid;
      best = r;
    } else {
      hi = mid;
    }
  }
  return best;
}

/** A carving re-lays out only when the screen changes layout class. */
export const needsRelayout = (prevAspect: number, nextAspect: number) => layoutClass(prevAspect) !== layoutClass(nextAspect);
