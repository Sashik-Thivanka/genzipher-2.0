import { describe, expect, test } from "bun:test";
import { parseRich } from "@/lib/rich";
import { type CarveBlock, layoutCarving, type Measure, needsRelayout, STYLE } from "./layout";

/** Every character half an em wide, whatever the font. */
const mono: Measure = (t, _f, s) => t.length * s * 0.5;
const face = { w: 2, h: 3, pad: 0.1 };
const prose: CarveBlock[] = [{ runs: [{ text: "word ".repeat(60).trim(), style: "body" }] }];

describe("layoutCarving", () => {
  test("each run carries the width it was laid out at, and the next run on its line starts a space after it", () => {
    const blocks: CarveBlock[] = [
      {
        runs: [
          { text: "Date & Duration:", style: "bold" },
          { text: " January 16, 2027", style: "body" },
        ],
      },
    ];
    const l = layoutCarving(blocks, face, mono, { maxBody: 0.1, minBody: 0.1 });
    const [label, value] = l.runs;
    expect(label.style).toBe("bold");
    expect(value.style).toBe("body");
    expect(label.y).toBe(value.y);
    // The painter keeps each run inside this width (paint.writeRuns), so a label can't eat the space after it.
    expect(label.width).toBeCloseTo(mono(label.text, label.font, label.size), 9);
    expect(value.width).toBeCloseTo(mono(value.text, value.font, value.size), 9);
    expect(value.x - (label.x + label.width)).toBeCloseTo(mono(" ", "body", value.size), 9);
  });

  test("a newline in the copy starts a new line on the stone, even with room to spare", () => {
    const l = layoutCarving([{ runs: [{ text: "JAN 30 | 8:00 AM\n(24 HOURS) | ON-SITE", style: "label" }], align: "center" }], face, mono, { maxBody: 0.05, minBody: 0.05 });
    const lines = new Map<number, string>();
    for (const r of l.runs) lines.set(r.y, `${lines.get(r.y) ?? ""}${r.text}`);
    expect([...lines.values()].map((s) => s.replace(/\s+/g, " ").trim())).toEqual(["JAN 30 | 8:00 AM", "(24 HOURS) | ON-SITE"]);
  });

  test("a heading that wraps balances its lines, as the page's headings do, rather than leave a word alone", () => {
    const blocks: CarveBlock[] = [{ runs: [{ text: "Round 1: Selection Round", style: "heading" }] }, ...prose];
    const l = layoutCarving(blocks, { w: 2, h: 30, pad: 0.1 }, mono, { maxBody: 0.18, minBody: 0.18, headingScale: 1 });
    const heading = l.runs.filter((r) => r.style === "heading").map((r) => r.text);
    expect(heading).toEqual(["Round 1:", "Selection Round"]);
    // Running text still fills its lines.
    const body = l.runs.filter((r) => r.style === "body");
    expect(body[0].text.split(" ").length).toBe(Math.floor((1.8 / 0.09 + 1) / 5));
  });

  test("a no-break space keeps its words on one line, and a | tied to the word before still drops at a break", () => {
    const text = Array.from({ length: 12 }, () => "JANUARY\u00a016,\u00a02027\u00a0| 8\u00a0HOURS").join(" ");
    for (const maxBody of [0.08, 0.1, 0.12]) {
      const l = layoutCarving([{ runs: [{ text, style: "label" }] }], face, mono, { maxBody, minBody: maxBody });
      const lines = new Map<number, string>();
      for (const r of l.runs) lines.set(r.y, `${lines.get(r.y) ?? ""} ${r.text}`);
      expect(lines.size).toBeGreaterThan(2);
      for (const line of lines.values()) {
        const words = line.replace(/\s+/g, " ").trim();
        expect(words.startsWith("|") || words.endsWith("|")).toBe(false);
        // Whole ties only: no line starts mid-date or mid-duration.
        expect(words).toMatch(/^(JANUARY 16, 2027|8 HOURS)/);
      }
    }
  });

  test("a | separator never hangs at the end of a line or opens the next", () => {
    const text = Array.from({ length: 30 }, (_, i) => ["DEC 19, 2026", "7:00 PM", "ONLINE"][i % 3]).join(" | ");
    for (const maxBody of [0.08, 0.1, 0.12, 0.14]) {
      const l = layoutCarving([{ runs: [{ text, style: "label" }] }], face, mono, { maxBody, minBody: maxBody });
      const lines = new Map<number, string[]>();
      for (const r of l.runs) lines.set(r.y, [...(lines.get(r.y) ?? []), r.text]);
      expect(lines.size).toBeGreaterThan(2);
      for (const parts of lines.values()) {
        const line = parts.join(" ").trim();
        expect(line.startsWith("|")).toBe(false);
        expect(line.endsWith("|")).toBe(false);
      }
    }
  });

  test("fits by growing body size to the largest that fits", () => {
    const l = layoutCarving(prose, face, mono);
    expect(l.fits).toBe(true);
    const bigger = layoutCarving(prose, face, mono, { minBody: l.bodySize + 0.002 });
    expect(bigger.fits).toBe(false);
  });

  test("stops at maxBody when the copy is short", () => {
    const l = layoutCarving([{ runs: [{ text: "Hi", style: "body" }] }], face, mono, { maxBody: 0.2 });
    expect(l.bodySize).toBeCloseTo(0.2, 3);
  });

  test("never splits a word and keeps runs inside the padded face", () => {
    const blocks: CarveBlock[] = [
      { runs: [{ text: "A HEADING THAT WRAPS", style: "heading" }] },
      { runs: [{ text: "LABEL LINE", style: "label" }] },
      ...prose,
    ];
    const l = layoutCarving(blocks, face, mono);
    const words = blocks.flatMap((b) => b.runs.flatMap((r) => r.text.split(" ")));
    const placed = l.runs.flatMap((r) => r.text.split(" ").filter(Boolean));
    expect(placed).toEqual(words);
    for (const r of l.runs) {
      expect(r.x).toBeGreaterThanOrEqual(face.pad - 1e-9);
      const font = r.style === "heading" ? "display" : "body";
      const tracking = r.style === "label" || r.style === "next" ? 0.12 * r.size * r.text.length : 0;
      expect(r.x + mono(r.text, font, r.size) + tracking).toBeLessThanOrEqual(face.w - face.pad + 1e-9);
      expect(r.y).toBeLessThanOrEqual(face.h - face.pad + 1e-9);
    }
  });

  test("headings are 1.9× body and labels 0.85×", () => {
    const l = layoutCarving(
      [{ runs: [{ text: "Title", style: "heading" }] }, { runs: [{ text: "label", style: "label" }] }, { runs: [{ text: "body", style: "body" }] }],
      face,
      mono,
    );
    const size = (s: string) => l.runs.find((r) => r.style === s)!.size;
    expect(size("heading")).toBeCloseTo(l.bodySize * 1.9, 9);
    expect(size("label")).toBeCloseTo(l.bodySize * 0.85, 9);
    expect(size("body")).toBeCloseTo(l.bodySize, 9);
  });

  test("bold runs keep their style", () => {
    const runs = parseRich("a **b** c").map((r) => ({ text: r.text, style: r.bold ? ("bold" as const) : ("body" as const) }));
    const l = layoutCarving([{ runs }], face, mono);
    expect(l.runs.find((r) => r.text.trim() === "b")?.style).toBe("bold");
    expect(l.runs.filter((r) => r.style === "body").map((r) => r.text.trim())).toEqual(["a", "c"]);
  });

  test("a word wider than the face does not fit", () => {
    expect(layoutCarving([{ runs: [{ text: "x".repeat(200), style: "body" }] }], face, mono).fits).toBe(false);
  });

  test("lines are 1.45× their largest size apart, paragraphs 0.6 line further", () => {
    const l = layoutCarving([{ runs: [{ text: "one", style: "body" }] }, { runs: [{ text: "two", style: "body" }] }], face, mono, { maxBody: 0.1 });
    const [a, b] = l.runs;
    expect(b.y - a.y).toBeCloseTo(0.1 * 1.45 * 1.6, 9);
  });
});

test("relayout only when the layout class changes", () => {
  expect(needsRelayout(1.6, 1.2)).toBe(false);
  expect(needsRelayout(1.6, 0.8)).toBe(true);
  expect(needsRelayout(0.5, 0.9)).toBe(false);
  expect(needsRelayout(0.9, 1)).toBe(true);
});

test("dates are carved at least 0.85 of body size: the date is the fact students act on", () => {
  expect(STYLE.label.scale).toBe(0.85);
  expect(STYLE.next.scale).toBe(STYLE.label.scale);
});

test("a face may set its own line height", () => {
  const face = { w: 2, h: 3, pad: 0.1 };
  const blocks: CarveBlock[] = [{ runs: [{ text: "one two three four five six seven eight nine ten eleven twelve", style: "body" }] }];
  const at = (lineHeight?: number) => {
    const l = layoutCarving(blocks, face, mono, { maxBody: 0.12, lineHeight });
    const ys = [...new Set(l.runs.map((r) => r.y))];
    return (ys[1] - ys[0]) / l.bodySize;
  };
  expect(at()).toBeCloseTo(1.45, 9);
  expect(at(1.35)).toBeCloseTo(1.35, 9);
});
