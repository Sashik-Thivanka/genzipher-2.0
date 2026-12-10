import { site } from "@/content/site";
import { parseRich } from "@/lib/rich";
import type { CarveBlock, CarveRun } from "./layout";

/**
 * The page's copy, verbatim, as blocks for the carvings. The DOM carries the
 * same copy (see CarvedCopy); these only decide how it sits on the stone.
 */

const rich = (text: string): CarveRun[] => parseRich(text).map((r) => ({ text: r.text, style: r.bold ? "bold" : "body" }));
const heading = (text: string): CarveBlock => ({ runs: [{ text, style: "heading" }] });

const article = (a: { heading: string; paragraphs: readonly string[] }): CarveBlock[] => [
  heading(a.heading),
  ...a.paragraphs.map((p) => ({ runs: rich(p) })),
];

export const aboutBlocks = () => article(site.about);
export const chapterBlocks = () => article(site.chapter);

/** A door's slab, centred: the date line (marked when it is the next milestone), the title, then the copy. */
export function milestoneBlocks(i: number, next: boolean): CarveBlock[] {
  const m = site.journey.milestones[i];
  const eyebrow: CarveRun[] = next ? [{ text: "Next ·", style: "next" }, { text: ` ${m.when}`, style: "label" }] : [{ text: m.when, style: "label" }];
  return [
    { runs: eyebrow, align: "center" },
    { ...heading(m.title), gapBefore: 0.3, align: "center" },
    {
      runs: [...(m.heading ? [{ text: `${m.heading} `, style: "bold" as const }] : []), { text: m.copy, style: "body" as const }],
      align: "center",
    },
  ];
}

/** A round's stela: its name, facts, then the criteria it is judged on. */
export function roundBlocks(i: 0 | 1): CarveBlock[] {
  const r = site.format.rounds[i];
  return [
    heading(r.name),
    ...r.facts.map((f, fi) => ({
      runs: [
        { text: `${f.label}:`, style: "bold" as const },
        { text: ` ${f.value}`, style: "body" as const },
      ],
      gapBefore: fi === 0 ? 0.45 : 0.2,
    })),
    { runs: [{ text: site.format.criteriaLabel, style: "label" }], gapBefore: 0.5 },
    ...r.criteria.map((c) => ({
      runs: [
        { text: `${c.name}:`, style: "bold" as const },
        { text: ` ${c.text}`, style: "body" as const },
      ],
      gapBefore: 0.12,
    })),
  ];
}

/** A prize pillar's shaft: placement, title, prize. */
export function pillarBlocks(place: 1 | 2 | 3): CarveBlock[] {
  const p = site.prizes.items.find((it) => it.place === place)!;
  return [
    { runs: [{ text: p.placement, style: "label" }], align: "center" },
    { ...heading(p.title), align: "center", gapBefore: 0.4 },
    { runs: [{ text: p.prize, style: "body" }], align: "center", gapBefore: 0.4 },
  ];
}

/** What a partner slot names: its sponsor once revealed, else its "Revealing …" line, else "To be revealed". */
export const partnerName = (i: number) => {
  const s = site.partners.slots[i];
  return s.sponsor?.name ?? s.reveal ?? site.partners.pending;
};

/**
 * A block of the partners' monument, under its logo: the slot's label, then who fills it. The title and
 * the pair below it set the name as a heading; the base course, smaller stones, in body text.
 */
export function partnerBlocks(i: number): CarveBlock[] {
  const s = site.partners.slots[i];
  const name: CarveRun = { text: partnerName(i), style: s.tier === 3 ? "body" : "heading" };
  return [
    { runs: [{ text: s.label, style: "label" }], align: "center" },
    { runs: [name], align: "center", gapBefore: 0.25 },
  ];
}
