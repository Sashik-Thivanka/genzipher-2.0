import { expect, test } from "bun:test";
import { site } from "@/content/site";
import { aboutBlocks, chapterBlocks, milestoneBlocks, partnerBlocks, pillarBlocks, roundBlocks } from "./blocks";
import { GOLD_LEAF, INK, PIGMENT } from "./ink";
import type { CarveBlock } from "./layout";

const text = (blocks: CarveBlock[]) => blocks.map((b) => b.runs.map((r) => r.text).join("")).join("\n");

test("milestoneBlocks marks the next milestone", () => {
  expect(milestoneBlocks(0, true)[0].runs.some((r) => r.style === "next")).toBe(true);
  expect(milestoneBlocks(0, false).some((b) => b.runs.some((r) => r.style === "next"))).toBe(false);
});

test("milestones carry title, date line and copy verbatim, workshop names in bold", () => {
  site.journey.milestones.forEach((m, i) => {
    const t = text(milestoneBlocks(i, false));
    for (const part of [m.title, m.when, m.copy]) expect(t).toContain(part);
  });
  const w1 = milestoneBlocks(1, false).flatMap((b) => b.runs);
  expect(w1.find((r) => r.style === "bold")?.text).toContain("Mastering the Cipher");
});

test("about and chapter keep the copy and its bold phrases", () => {
  const about = aboutBlocks();
  expect(about[0].runs[0]).toEqual({ text: site.about.heading, style: "heading" });
  expect(about.flatMap((b) => b.runs).filter((r) => r.style === "bold").map((r) => r.text)).toEqual(["GenZipher 2.0", "CSSL GenZ Chapter of UCSC"]);
  expect(text(chapterBlocks())).toContain(site.chapter.paragraphs[1]);
});

test("rounds carry their name, facts and every criterion", () => {
  ([0, 1] as const).forEach((i) => {
    const r = site.format.rounds[i];
    const t = text(roundBlocks(i));
    for (const part of [r.name, ...r.facts.flatMap((f) => [f.label, f.value]), ...r.criteria.flatMap((c) => [c.name, c.text])]) expect(t).toContain(part);
  });
});

test("pillars carry placement, title and prize", () => {
  for (const p of site.prizes.items) {
    const t = text(pillarBlocks(p.place));
    for (const part of [p.placement, p.title, p.prize]) expect(t).toContain(part);
  }
});

test("each monument block carries its slot's label and who fills it: the sponsor, its reveal line, or pending", () => {
  site.partners.slots.forEach((s, i) => {
    const t = text(partnerBlocks(i));
    expect(t).toContain(s.label);
    expect(t).toContain(s.sponsor?.name ?? s.reveal ?? site.partners.pending);
  });
  // The title partner and the pair set the name as a heading; the base course in body text.
  expect(partnerBlocks(0)[1].runs[0].style).toBe("heading");
  expect(partnerBlocks(6)[1].runs[0].style).toBe("body");
});

test("every door's carving is centred: date line, title and copy", () => {
  site.journey.milestones.forEach((_, i) => {
    for (const next of [true, false]) for (const b of milestoneBlocks(i, next)) expect(b.align).toBe("center");
  });
});

test("every style is carved in dark ink with no rim: gold never fills a letter", () => {
  for (const p of Object.values(PIGMENT)) {
    expect(p.color).toBe(INK);
    expect(p.alpha).toBe(1);
    expect(p.rim).toBeUndefined();
    expect(p.color).not.toBe(GOLD_LEAF);
  }
});
