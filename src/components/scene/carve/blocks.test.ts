import { expect, test } from "bun:test";
import { site } from "@/content/site";
import { aboutBlocks, chapterBlocks, milestoneBlocks, partnerBlocks, pillarBlocks, roundBlocks } from "./blocks";
import type { CarveBlock } from "./layout";

const text = (blocks: CarveBlock[]) => blocks.map((b) => b.runs.map((r) => r.text).join("")).join("\n");

test("milestoneBlocks marks the next milestone", () => {
  expect(milestoneBlocks(0, true)[0].runs.some((r) => r.style === "next")).toBe(true);
  expect(milestoneBlocks(0, false).some((b) => b.runs.some((r) => r.style === "next"))).toBe(false);
});

test("milestones carry title, date line and copy verbatim, workshop names in gilt", () => {
  site.journey.milestones.forEach((m, i) => {
    const t = text(milestoneBlocks(i, false));
    for (const part of [m.title, m.when, m.copy]) expect(t).toContain(part);
  });
  const w1 = milestoneBlocks(1, false).flatMap((b) => b.runs);
  expect(w1.find((r) => r.style === "bold")?.text).toContain("Mastering the Cipher");
});

test("about and chapter keep the copy and gild its bold phrases", () => {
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

test("partner tablets carry the category and its reveal line", () => {
  site.partners.categories.forEach((c, i) => {
    const t = text(partnerBlocks(i));
    expect(t).toContain(c.name);
    expect(t).toContain(c.reveal ?? site.partners.pending);
  });
});
