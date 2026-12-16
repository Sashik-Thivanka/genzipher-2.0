import { expect, test } from "bun:test";
import { tie, tieAll } from "@/lib/typeset";
import { chapters, site } from "./site";

test("registration opens the team form", () => {
  expect(site.registration.state).toBe("open");
  expect(site.registration.labels.open).toBe("Register");
  expect(site.registration.url).toBe("/register");
});

test("the hero is the logo alone", () => {
  // The content is tied (lib/typeset): its literal types are the copy as written, not as set.
  expect(site.hero as Record<string, string>).toEqual({ title: tie("GENZIPHER 2.0"), scrollCue: "Scroll to begin the journey" });
  expect("countdown" in site).toBe(false);
});

test("six milestones in date order", () => {
  expect(site.journey.milestones.map((m) => m.title)).toEqual([
    "Introductory Session",
    "Workshop 1",
    "Registrations Close",
    "Workshop 2",
    "Initial Round",
    "Final Round & Awarding Ceremony",
  ]);
  const t = site.journey.milestones.map((m) => Date.parse(m.at));
  for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
});

test("prizes are final: a placement without its place in brackets, a title, and the cash amount alone", () => {
  expect(site.prizes.items.map((p) => [p.placement, p.title, p.prize])).toEqual(
    tieAll([
      ["Champions", "THE CROWN OF RA", "Rs. 50,000"],
      ["1st Runners-Up", "THE EYE OF HORUS", "Rs. 30,000"],
      ["2nd Runners-Up", "THE SCROLL OF THOTH", "Rs. 20,000"],
    ]),
  );
  // No trophies, plaques or certificates on the pillars, and no participants' footnote.
  expect(JSON.stringify(site.prizes)).not.toMatch(/\(|\+|Trophy|Plaques|Certificate|footnote/);
});

test("no bracketed placeholders reach the page", () => {
  expect(JSON.stringify(site)).not.toMatch(/\[(Add|Confirm|Delegates)/);
});

test("nav and chapters agree", () => {
  for (const n of site.nav) expect(chapters.some((c) => `#${c.id}` === n.href)).toBe(true);
  // In the order the walk meets them, Partners included.
  expect(site.nav.map((n) => n.label)).toEqual(["Home", "About", "Register", "Journey", "Format", "Prizes", "Partners", "FAQ", "Contact"]);
  expect(site.nav.map((n) => n.href)).toEqual(["#top", "#about", "#call", "#journey", "#format", "#prizes", "#partners", "#faq", "#contact"]);
  expect(site.faq.items).toHaveLength(5);
  expect(site.format.rounds[0].criteria).toHaveLength(3);
  expect(site.format.rounds[1].criteria).toHaveLength(4);
});

test("every prize line is its amount alone, for the pillars and the chapter's amounts line", () => {
  for (const p of site.prizes.items) expect(p.prize).toMatch(/^Rs\.\u00a0[\d,]+$/);
});
