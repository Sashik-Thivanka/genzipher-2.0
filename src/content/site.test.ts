import { expect, test } from "bun:test";
import { chapters, prizeAmount, site } from "./site";

test("current state reads Coming Soon", () => {
  expect(site.registration.state).toBe("soon");
  expect(site.registration.labels.soon).toBe("Coming Soon");
});

test("hero copy is verbatim", () => {
  expect(site.hero.preTitle).toBe("CSSL GenZ Chapter of UCSC Presents");
  expect(site.hero.tagline).toBe("Decode the Ancient Cipher. Harness AI. Build the Future.");
  expect(site.hero.highlights).toEqual([
    "Teams of 3-4 Undergraduates",
    "Online Selection: Jan 16, 2027",
    "24-Hour On-Site Finale: Jan 30–31, 2027 at UCSC",
  ]);
});

test("the countdown runs to registrations opening", () => {
  expect(site.countdown.label).toBe("Registrations open in:");
  expect(Date.parse(site.countdown.target)).toBe(Date.parse("2026-12-12T10:00:00+05:30"));
  expect(site.countdown.units).toEqual(["DAYS", "HOURS", "MINUTES", "SECONDS"]);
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

test("prizes are final", () => {
  expect(site.prizes.items.map((p) => [p.title, p.prize])).toEqual([
    ["THE CROWN OF RA", "Rs. 50,000 + Trophy & Certificates"],
    ["THE EYE OF HORUS", "Rs. 30,000 + Plaques & Certificates"],
    ["THE SCROLL OF THOTH", "Rs. 20,000 + Plaques & Certificates"],
  ]);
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
  expect(site.format.rounds[1].criteria).toHaveLength(5);
});

test("every prize line leads with its amount, for the chapter's amounts line", () => {
  for (const p of site.prizes.items) expect(prizeAmount(p.prize)).toMatch(/^Rs\. [\d,]+$/);
  expect(site.prizes.items.map((p) => prizeAmount(p.prize))).toEqual(["Rs. 50,000", "Rs. 30,000", "Rs. 20,000"]);
});
