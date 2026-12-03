# GenZipher 2.0 Content Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the content team's GenZipher 2.0 copy on the landing page in its pre-registration state, with most of it carved into new places in the 3D journey (avenue tablets, six crumbling doors, the weighing at Anubis, a prize chamber, broken partner tablets), plus a themed preloader and image textures.

**Architecture:** Content moves into a new `site.ts` shape; every chapter first works as plain HTML on the existing stage system, then each 3D chapter adds world geometry and a runtime *carving* (text laid out with the page's fonts and painted into a stone face's colour and normal maps). The HTML stays in the page as the accessible copy, made transparent while the live world shows the carving. Scroll → camera mapping gains holds (flat stretches for reading) and grouped waypoints. Sand effects are GPU points driven by one scrubbed uniform per surface, a pure function of camera position.

**Tech Stack:** Next.js 16.4 (App Router, static), React 19, TypeScript, Tailwind 4, React Three Fiber 9 + three 0.187, GSAP + ScrollTrigger, Lenis, bun (tests: `bun test`), avifenc + ImageMagick for textures, Poly Haven (CC0) as texture source.

**Spec:** `docs/superpowers/specs/2026-12-03-genzipher-2-content-revamp-design.md`. Content source: `~/Downloads/GenZipher 2.0 – Website Content.md` (copy it to `docs/content/genzipher-2.0-website-content.md` in Task 1 so it travels with the repo).

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before changing anything under `src/app/` (AGENTS.md: this Next.js has breaking changes).
- Copy is verbatim from the content file, in its spelling; all copy lives in `src/content/site.ts`, never in components.
- Current state only: action buttons read **Coming Soon** and are not links; no date-driven switching except the countdown ticking and the "next milestone" marker.
- Countdown target `2026-12-12T10:00:00+05:30`, label "Registrations open in:", units DAYS | HOURS | MINUTES | SECONDS, holds at zero.
- Prize amounts are final: "Rs. 50,000 + Trophy & Certificates", "Rs. 30,000 + Plaques & Certificates", "Rs. 20,000 + Plaques & Certificates"; no provisional note.
- Whole page ≤ 8 MB, always. Targets: images ≤ 3 MB on `high`, ≤ 1.2 MB on `low`; whole page ≤ 4 MB desktop, ≤ 2 MB phone.
- First-view JS < 300 KB gzipped; preloader ≤ 6 KB gz of it. Longest main-thread task while the world loads ≤ 250 ms.
- Carved body text: x-height ≥ 7 CSS px at its reading shot on every test viewport: 360×740, 390×844, 844×390, 768×1024, 1280×800, 1440×900, 1920×1080, 2560×1440.
- Every carved block has its HTML copy in the section (`data-carved`), visible on the veil when the tier is `off`, WebGL is lost, or `prefers-reduced-motion: reduce`.
- Every effect is a pure function of scroll/camera position (reversible); every motion has a still equivalent under reduced motion. No post-processing. No glass panels.
- Texture assets: CC0 only, credited in `public/textures/LICENSE.md` and the README.
- Work on branch `feat/content-revamp`; one commit per task (Conventional Commits, as in the history). Never push or merge without the user.

## Review Focus

1. **Live resize across portrait ↔ landscape mid-scroll** (desktop window drag, phone rotation): carvings re-lay out to the other face class, the journey re-measures, and the visitor stays on the same chapter. Test in Task 5 (`relayout only on class change`) and Task 3 (`holds survive re-measure`).
2. **Visitor outside Sri Lanka:** the countdown shows the same remaining time in any time zone. Test in Task 1 (`timeLeft is time-zone independent`).
3. **Fast flick or reverse scroll through the corridor:** door state follows camera z only; scrolling back rebuilds a door exactly. Test in Task 7 (`crumble is a pure function of camera z`).
4. **WebGL lost or tier `off` mid-journey:** `data-scene="lost"` makes every `data-carved` copy visible. Test in Task 2 (CSS rule check in `carved-copy.test.ts`).
5. **Fonts late or failing:** carvings never paint in a fallback face; they wait for Cagliostro and Cabin, and if fonts fail the HTML copy stays visible. Test in Task 5 (`paint waits for fonts`).

---

### Task 1: Content model, countdown and milestone helpers

**Files:**
- Create: `docs/content/genzipher-2.0-website-content.md` (copy of the content file)
- Modify: `src/content/site.ts` (rewrite)
- Create: `src/lib/countdown.ts`, `src/lib/countdown.test.ts`, `src/lib/milestones.ts`, `src/lib/milestones.test.ts`, `src/content/site.test.ts`

**Interfaces:**
- Produces (in `src/content/site.ts`):
  ```ts
  export type RegistrationState = "soon" | "open" | "closed";
  export type Milestone = { title: string; heading?: string; at: string; when: string; copy: string };
  export type Round = { name: string; facts: readonly { label: string; value: string }[]; criteria: readonly { name: string; text: string }[] };
  export type Prize = { place: 1 | 2 | 3; placement: string; title: string; prize: string; metal: "gold" | "electrum" | "copper" };
  export type PartnerCategory = { name: string; reveal: string | null; partners: readonly { name: string; url?: string }[] };
  export type Contact = { name: string; role: string; email?: string; phone?: string };
  export const site: {
    nav: readonly { label: string; href: `#${ChapterId}` }[];
    registration: { state: RegistrationState; labels: Record<RegistrationState, string>; url: string; note: string };
    hero: { preTitle; title; tagline; intro; highlights: readonly string[]; primary: string; delegatePack: { label: string; live: boolean; url: string; note: string } };
    countdown: { label: string; target: string; units: readonly ["DAYS","HOURS","MINUTES","SECONDS"] };
    about: { heading: string; paragraphs: readonly string[] };   // §3, `**bold**` marks kept
    chapter: { heading: string; paragraphs: readonly string[] }; // §4
    call: { heading: string; copy: string; button: string };     // §5
    journey: { preTitle; heading; subtext; milestones: readonly Milestone[] }; // §8, 6 items
    format: { heading: string; rounds: readonly [Round, Round] };            // §7
    prizes: { heading; subheading; items: readonly Prize[]; footnote: string };
    partners: { heading: string; categories: readonly PartnerCategory[]; preReveal: string; contactLabel: string };
    faq: { heading: string; items: readonly { q: string; a: string }[] };
    contact: { heading: string; people: readonly Contact[]; address: string; mapUrl: string; socials: readonly { name: string; handle: string; url: string }[] };
    footer: { quickLinks: readonly { label: string; href: string }[]; copyright: string };
  };
  export const chapters: readonly [
    { id: "top"; label: "Home" }, { id: "about"; label: "About" }, { id: "chapter"; label: "CSSL GenZ" },
    { id: "call"; label: "Register" }, { id: "journey"; label: "Journey" }, { id: "format"; label: "Format" },
    { id: "prizes"; label: "Prizes" }, { id: "partners"; label: "Partners" }, { id: "faq"; label: "FAQ" }, { id: "contact"; label: "Contact" },
  ];
  export type ChapterId = (typeof chapters)[number]["id"];
  ```
- Produces: `timeLeft(targetMs: number, nowMs: number): { days: number; hours: number; minutes: number; seconds: number }` (clamped at 0) in `src/lib/countdown.ts`; `nextMilestone(ats: readonly string[], nowMs: number): number` (index of the first `at` later than now, −1 if none) in `src/lib/milestones.ts`.

Values the spec pins: `registration.labels = { soon: "Coming Soon", open: "Register Now", closed: "Registrations Closed" }`, `registration.note = "Registration opens 12 Dec, 10:00"`. Nav, in order: Home `#top`, About `#about`, Format `#format`, Journey `#journey`, Prizes `#prizes`, Register `#call`, FAQ `#faq`, Contact `#contact`. Milestone `at` values: `2026-12-19T19:00:00+05:30`, `2027-01-02T19:00:00+05:30`, `2027-01-05T20:00:00+05:30`, `2027-01-09T19:00:00+05:30`, `2027-01-16T10:00:00+05:30`, `2027-01-30T08:00:00+05:30`; `when` is the table's middle column verbatim; `heading` is the bold workshop name ("Mastering the Cipher (CTF & Cybersecurity)", "AI Agents & Rapid Engineering"). `delegatePack = { label: "Delegate Pack", live: false, url: "", note: "23 Dec" }`. Partner reveals: Knowledge Partner "Revealing Dec 18, 2026", Venue Sponsor "Revealing Dec 23, 2026", Title Partner and Media Partners `null` (rendered "To be revealed"). `partners.contactLabel = "Get in touch"`. Contacts: Dinal Sanjula and Vimukthi Kaushalya with email and phone; Hasna Mass, Event Secretary, no email/phone; the placeholder row omitted. Keep `contact.mapUrl` and social URLs from today's `site.ts`. Footer quick links: Home `#top`, About `#about`, Timeline `#journey`, Register `#call`, Contact `#contact`.

- [ ] **Step 1: Create branch and copy the content file**

Run: `git switch -c feat/content-revamp && mkdir -p docs/content && cp "$HOME/Downloads/GenZipher 2.0 – Website Content.md" docs/content/genzipher-2.0-website-content.md`

- [ ] **Step 2: Write the failing tests**

```ts
// src/lib/countdown.test.ts
const T = Date.parse("2026-12-12T10:00:00+05:30");
test("counts whole days, hours, minutes, seconds", () => {
  expect(timeLeft(T, Date.parse("2026-12-03T10:00:00+05:30"))).toEqual({ days: 9, hours: 0, minutes: 0, seconds: 0 });
  expect(timeLeft(T, T - 1000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 });
  expect(timeLeft(T, T - (26 * 3600 + 61) * 1000)).toEqual({ days: 1, hours: 2, minutes: 1, seconds: 1 });
});
test("holds at zero after the target", () => {
  expect(timeLeft(T, T + 5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
});
test("timeLeft is time-zone independent", () => {
  // The same instant written in two zones gives the same answer.
  expect(timeLeft(T, Date.parse("2026-12-11T23:30:00Z"))).toEqual(timeLeft(T, Date.parse("2026-12-12T05:00:00+05:30")));
});

// src/lib/milestones.test.ts
const ats = site.journey.milestones.map((m) => m.at);
test("the introductory session is next before Dec 19", () => expect(nextMilestone(ats, Date.parse("2026-12-03T12:00:00+05:30"))).toBe(0));
test("moves on once a milestone starts", () => expect(nextMilestone(ats, Date.parse("2026-12-19T19:00:01+05:30"))).toBe(1));
test("none after the final starts", () => expect(nextMilestone(ats, Date.parse("2027-01-30T08:00:01+05:30"))).toBe(-1));

// src/content/site.test.ts
test("current state reads Coming Soon", () => {
  expect(site.registration.state).toBe("soon");
  expect(site.registration.labels.soon).toBe("Coming Soon");
});
test("hero copy is verbatim", () => {
  expect(site.hero.preTitle).toBe("CSSL GenZ Chapter of UCSC Presents");
  expect(site.hero.tagline).toBe("Decode the Ancient Cipher. Harness AI. Build the Future.");
  expect(site.hero.highlights).toEqual(["Teams of 3-4 Undergraduates", "Online Selection: Jan 16, 2027", "24-Hour On-Site Finale: Jan 30–31, 2027 at UCSC"]);
});
test("six milestones in date order", () => {
  expect(site.journey.milestones.map((m) => m.title)).toEqual(["Introductory Session", "Workshop 1", "Registrations Close", "Workshop 2", "Initial Round", "Final Round & Awarding Ceremony"]);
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
  expect(site.faq.items).toHaveLength(5);
  expect(site.format.rounds[0].criteria).toHaveLength(3);
  expect(site.format.rounds[1].criteria).toHaveLength(5);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `bun test src/lib/countdown.test.ts src/lib/milestones.test.ts src/content/site.test.ts`
Expected: FAIL (modules / fields missing).

- [ ] **Step 4: Implement `timeLeft`, `nextMilestone` and rewrite `site.ts`**

Fill every field from the content file verbatim. Rewrite the file's header comment: what is current state, which fields a person edits for each later state (registration state + url, countdown label + target per the content file's table, `delegatePack.live` + url, partner names). Old fields (`intro`, `timeline`, `sponsors`, `team`, `finale`, `event.facts`) go; components still importing them break until Task 2, so do Task 2 before committing.

- [ ] **Step 5: Run tests**

Run: `bun test src/lib src/content`
Expected: PASS. (Commit together with Task 2: the app does not compile in between.)

---

### Task 2: Every chapter as HTML on the existing world

The page works end to end with the new content before any 3D change: ten chapters, nav, Coming Soon, countdown. 3D chapters render their copy as `data-carved` HTML for now.

**Files:**
- Modify: `src/app/page.tsx`, `src/components/sections/Hero.tsx`, `src/components/sections/Countdown.tsx`, `src/components/layout/SiteHeader.tsx`, `src/components/layout/ChapterRail.tsx`, `src/components/layout/SiteFooter.tsx`, `src/components/ui/SectionHeading.tsx` (`CHAPTER_COUNT = 9`), `src/app/globals.css`, `src/components/scene/layout.ts` (temporary `CHAPTER_SHOTS` of length 10, see step 3), `src/components/scene/layout.test.ts`
- Create: `src/components/ui/ActionButton.tsx`, `src/components/ui/CarvedCopy.tsx`, `src/components/ui/RichText.tsx`, `src/components/sections/About.tsx` (exports `About` and `ChapterInfo`), `Call.tsx`, `Journey.tsx` (replaces `Timeline.tsx`, keeps `GateProgress`), `Format.tsx`, `Partners.tsx`, `Faq.tsx`, `Contact.tsx`; `src/components/ui/carved-copy.test.ts`
- Rewrite: `src/components/sections/Prizes.tsx`
- Delete: `Intro.tsx`, `Timeline.tsx`, `Sponsors.tsx`, `Team.tsx`, `Finale.tsx`, `src/components/ui/RegisterCta.tsx` (replaced by `ActionButton`)

**Interfaces:**
- Consumes: Task 1's `site`, `chapters`, `timeLeft`, `nextMilestone`.
- Produces:
  - `ActionButton({ size?: "md" | "sm", variant?: "plaque" | "oval", label?: string, className?: string })`: state `soon` renders a non-link `<span aria-disabled="true">` styled as the plaque/oval with `label ?? labels.soon` and `<span className="sr-only">, {registration.note}</span>`; `open` renders `Cta` to `registration.url`; `closed` renders the disabled span with the closed label.
  - `CarvedCopy({ id: string, children, className? })`: `<div data-carved={id}>`; the carving for surface `id` mirrors it.
  - `RichText({ text: string })`: renders `**bold**` as `<strong>`; exported helper `parseRich(text: string): { text: string; bold: boolean }[]` (Task 5 reuses it).
  - Section anchors: each section is `<Chapter id=… index=…>`; Journey's `<li data-gate>` per milestone (Task 3 turns these into waypoints); Format's two round blocks carry `data-waypoint="round1"` / `data-waypoint="round2"`.

- [ ] **Step 1: Write the failing CSS test**

```ts
// src/components/ui/carved-copy.test.ts — reads globals.css as text
const css = readFileSync("src/app/globals.css", "utf8");
test("carved copy is transparent only while the live world is ready", () => {
  expect(css).toMatch(/html\[data-scene="ready"\][^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*0/);
});
test("reduced motion and a lost world show the copy", () => {
  expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*\[data-carved\][\s\S]*opacity:\s*1/);
  expect(css).not.toMatch(/data-scene="lost"[^{]*\[data-carved\][^{]*\{[^}]*opacity:\s*0/);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `bun test src/components/ui/carved-copy.test.ts` → FAIL.

- [ ] **Step 3: Build the sections**

- `globals.css`: `html[data-scene="ready"] [data-carved] { opacity: 0; transition: opacity .6s }` inside `@media (prefers-reduced-motion: no-preference)`, and an explicit `opacity: 1` rule under `reduce`. Opacity (not `sr-only`) keeps layout, scroll length and the `data-gate` positions the camera uses.
- Hero: pre-title overline, bronze logo `<picture>` inside the `h1` with `alt="GenZipher 2.0"`, tagline, intro, highlights as three labelled facts separated by the design system's divider, `ActionButton` (primary) and a disabled oval "Delegate Pack" with "23 Dec" beside it (from `delegatePack`), then `Countdown` (label from `site.countdown`, ticking with `timeLeft`, `--` until hydrated as today).
- Header and mobile menu: `site.nav` links, `ActionButton size="sm"`. Rail: the ten chapters.
- About / ChapterInfo / Journey / Format / Prizes / Partners: heading on the stage system (`SectionHeading` or a plain overline+title where the content has a pre-title) and the body inside `CarvedCopy`. About and ChapterInfo put their heading inside `CarvedCopy` too (it is carved on the tablet). Journey list: one `<li data-gate>` per milestone with `<time dateTime={at}>`, the `when` line, optional `heading` in `<strong>`, copy; the `nextMilestone` item gets `is-next` (gold), computed on the client after hydration.
- Call: heading, copy and `ActionButton variant="oval" label={site.call.button}` while `soon` shows "Coming Soon" (pass no label; the call's own text is kept in `site.call.button` for the later state).
- FAQ: `<dl>` of five pairs, each `data-depth` with lag. Contact: people as cards (tinted like today's team cards), `mailto:`/`tel:` links, address with map link, socials (`handle` shown), and the footer.
- `veil` per chapter: about/chapter `right` (the tablet is left of the road); call `center`; journey `left`; format `bottom`; prizes `center`; partners `left`; faq `left`; contact `bottom`.
- Temporary `CHAPTER_SHOTS = [0, 1, 1, 2, 3, 5, 5, 6, 8, 9]` with a comment pointing to Task 3; relax the strictly-increasing test to non-decreasing until Task 3 restores it.

- [ ] **Step 4: Verify**

Run: `bun test && bun run typecheck && bun run lint && bun run build`
Expected: all pass. Then `bun dev` and check `http://localhost:3000` with reduced motion emulated: every section's copy is visible and verbatim, the header button reads "Coming Soon" and is not focusable as a link, the countdown ticks.

- [ ] **Step 5: Commit (Tasks 1 + 2)**

```bash
git add -A && git commit -m "feat(content): load the 2.0 copy into ten chapters, in the pre-registration state"
```

---

### Task 3: Journey holds, grouped waypoints, and the new world layout

**Files:**
- Modify: `src/lib/journey.ts`, `src/lib/journey.test.ts`, `src/components/scene/layout.ts`, `src/components/scene/layout.test.ts`, `src/components/scene/CameraRig.tsx`, `src/components/scene/Temple.tsx`, `src/components/scene/Torches.tsx`, `src/components/scene/lamp.ts`, `src/components/scene/Desert.tsx` (terrace/obelisk positions), `src/components/sections/*` (add `data-chapter-hold`)
- Create: `scripts/review-shots.ts` (dev-only screenshot tool)

**Interfaces:**
- Produces in `journey.ts`:
  ```ts
  export type Stop = { y: number; hold: number; p: number; group?: string };
  /** Chapter stops inside any waypoint group's p-range (exclusive) are dropped; each stop gives (y - hold/2, p) and (y + hold/2, p). Keeps knots with y strictly and p non-strictly increasing. */
  export function buildKnots(chapters: readonly Stop[], waypoints: readonly Stop[]): Knot[];
  ```
  `measureJourney` reads `data-chapter-hold` (viewport heights, default 0) on each `[data-chapter]`; `[data-gate]` elements → group `"doors"`, `p = journey.gateShots[i]`, hold from `data-hold` (vh); `[data-waypoint]` elements → group `"format"`, `p = SHOT[name]`, hold from `data-hold`.
- Produces in `layout.ts`:
  ```ts
  export const SHOT: { hero: 0; about: 1; chapter: 2; call: 3; pylon: 4; journey: 5; hallEntry: 6; round1: 7; anubis: 8; round2: 9; chamber: 10; prizes: 11; eastDoor: 12; partners: 13; faq: 14; contact: 15 };
  export const SHOTS: readonly Shot[]; // 16 entries, indexed by SHOT
  export const CHAPTER_SHOTS = [SHOT.hero, SHOT.about, SHOT.chapter, SHOT.call, SHOT.journey, SHOT.anubis, SHOT.prizes, SHOT.partners, SHOT.faq, SHOT.contact] as const;
  export const DOOR_Z: readonly number[];        // 6 doors (replaces GATE_Z)
  export const DOOR = { halfW: number; height: number; slabDepth: number; standoff: number }; // replaces GATE_STANDOFF
  export const AVENUE_TABLETS: readonly { id: "about" | "chapter"; x: number; z: number; rotY: number }[];
  export const STELA_FACE: Record<"wide" | "tall", { w: number; h: number; pad: number }>;
  export const DOOR_FACE:  Record<"wide" | "tall", { w: number; h: number; pad: number }>;
  export const FORMAT_STELAE: readonly { id: "round1" | "round2"; x: number; z: number; rotY: number }[];
  export const BALANCE: { x: number; z: number; height: number; armHalf: number };
  export const CHAMBER: { zStart: number; zEnd: number; halfW: number; height: number };
  export const PILLARS: readonly { place: 1 | 2 | 3; x: number; z: number; height: number; radius: number }[];
  export const PILLAR_FACE: Record<"wide" | "tall", { w: number; h: number; pad: number }>;
  export const PARTNER_TABLETS: readonly { index: 0 | 1 | 2 | 3; x: number; z: number; rot: Vec3; sink: number }[];
  export const EAST_DOOR: { z: number; halfW: number; height: number }; // moved past the chamber
  export function layoutClass(aspect: number): "wide" | "tall"; // "tall" below aspect 1
  ```
  Positions are the builder's (spec, "Left to the builder"); the constraints are the tests below.

- [ ] **Step 1: Write the failing tests**

```ts
// journey.test.ts (replace the old buildKnots tests)
test("a hold is a flat stretch at its shot", () => {
  const k = buildKnots([{ y: 0, hold: 0, p: 0 }, { y: 1000, hold: 400, p: 1 }, { y: 2000, hold: 0, p: 2 }], []);
  expect(progressAlong(800, k)).toBe(1);
  expect(progressAlong(1200, k)).toBe(1);
  expect(progressAlong(1600, k)).toBeCloseTo(1.5, 5);
});
test("chapter stops inside a waypoint group are dropped, others kept", () => {
  const chaptersS = [{ y: 0, hold: 0, p: 0 }, { y: 1000, hold: 0, p: 5 }, { y: 3000, hold: 0, p: 8 }, { y: 5000, hold: 0, p: 11 }];
  const doors = [5.2, 5.4, 5.6].map((p, i) => ({ y: 1500 + i * 300, hold: 0, p, group: "doors" }));
  const rounds = [{ y: 2800, hold: 100, p: 7, group: "format" }, { y: 3300, hold: 100, p: 9, group: "format" }];
  const k = buildKnots(chaptersS, [...doors, ...rounds]);
  expect(k.map((x) => x.p)).toEqual([0, 5, 5.2, 5.4, 5.6, 7, 7, 9, 9, 11]);
});
test("holds survive re-measure at another viewport", () => {
  // Same sections, phone-sized viewport: knots still increase in y and never decrease in p.
  const k = buildKnots([{ y: 0, hold: 0, p: 0 }, { y: 700, hold: 900, p: 1 }, { y: 1500, hold: 0, p: 2 }], []);
  for (let i = 1; i < k.length; i++) { expect(k[i].y).toBeGreaterThan(k[i - 1].y); expect(k[i].p).toBeGreaterThanOrEqual(k[i - 1].p); }
});

// layout.test.ts additions (keep the existing ones, renamed to doors)
test("chapters land on named shots, strictly increasing, ending on the last", () => { /* CHAPTER_SHOTS vs chapters, last === SHOTS.length - 1 */ });
test("one door per milestone, two torches each", () => { expect(DOOR_Z).toHaveLength(site.journey.milestones.length); /* torch indexing as today */ });
test("the camera path clears every solid", () => {
  // Sample the Catmull-Rom path (same params as CameraRig) every 0.01 progress; distance in XZ to Anubis's footprint,
  // the balance, each format stela, each pillar, each avenue tablet and each sphinx is ≥ 1.2 m; camera y > ground + 1.
});
test("the east door, terrace and obelisks sit past the chamber", () => {
  expect(CHAMBER.zStart).toBeLessThanOrEqual(HALL.zEnd); expect(EAST_DOOR.z).toBe(CHAMBER.zEnd);
  for (const [, z] of OBELISKS.slice(2)) expect(z).toBeLessThan(EAST_DOOR.z);
  expect(RIVER.z + RIVER.halfW).toBeLessThan(EAST_DOOR.z - 20);
});
test("zones: night on the avenue, inside from pylon to east door, dawn from partners on", () => {
  for (const s of [SHOT.hero, SHOT.about, SHOT.chapter, SHOT.call]) expect(zones(s)).toEqual({ inside: 0, dawn: 0, night: 1 });
  for (const s of [SHOT.journey, SHOT.round1, SHOT.anubis, SHOT.round2, SHOT.prizes]) expect(zones(s).inside).toBe(1);
  for (const s of [SHOT.partners, SHOT.faq, SHOT.contact]) { expect(zones(s).inside).toBe(0); expect(zones(s).dawn).toBe(1); }
});
test("layoutClass splits at square", () => { expect(layoutClass(1.6)).toBe("wide"); expect(layoutClass(0.46)).toBe("tall"); expect(layoutClass(1)).toBe("wide"); });
```

- [ ] **Step 2: Run to verify failure**

Run: `bun test src/lib/journey.test.ts src/components/scene/layout.test.ts` → FAIL.

- [ ] **Step 3: Implement**

- `buildKnots`/`measureJourney` per the interface; `setGateShots` unchanged in shape. CameraRig's door search runs over `[SHOT.journey, SHOT.hallEntry]` instead of `[2, 4]`.
- `layout.ts`: 16 shots; corridor respaced or lengthened for six doors (door frames as today's gates, wider slab opening `DOOR.halfW`); new chamber geometry in `Temple.tsx` (walls, roof with a light slit over the pillars, floor), east door moved to `CHAMBER.zEnd`; hall back wall gets a doorway into the chamber; torches: two per door (indexed as today), two in the chamber, east door's two moved; `zones()` thresholds rewritten in terms of `SHOT` (inside ramps between `SHOT.call` and `SHOT.pylon`, out between `SHOT.eastDoor - 0.4` and `SHOT.eastDoor + 0.3`; dawn ramps up to 1 by `SHOT.partners`). `lamp.ts` `roomAt` gains the chamber.
- Sections: `data-chapter-hold` on About and ChapterInfo (`1.2`), Prizes (`1`), Partners (`0.8`); `data-hold="0.6"` on each `data-gate` li and the two rounds. Remove the temporary `CHAPTER_SHOTS` from Task 2.
- `scripts/review-shots.ts`: bun script using playwright-core at `~/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core` and `executablePath: "/opt/helium-browser-bin/helium"`; args: base URL, output dir (default the session scratchpad), viewports (default the eight from Global Constraints); for each viewport × chapter loads `?shot=N`, waits for `html[data-scene=ready]`, saves `ch{N}-{w}x{h}.png`. A `--resize` flag runs one session that scrolls to each chapter and resizes 1440×900 → 390×844 → 844×390 → 1440×900, screenshotting after each.

- [ ] **Step 4: Verify**

Run: `bun test && bun run typecheck && bun run build`, then `bun dev` and `bun scripts/review-shots.ts http://localhost:3000`.
Expected: tests pass; each chapter's screenshot frames its place (avenue spots for the tablets-to-be, the six door frames, the hall with Anubis, the new chamber, the dawn terrace).

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(scene): extend the journey to six doors, a prize chamber and reading holds"
```

---

### Task 4: Image textures (CC0, AVIF, two tiers, budget-tested)

**Files:**
- Create: `scripts/textures.ts`, `public/textures/<set>/{2048,1024}/{color,normal,orm}.avif`, `public/textures/LICENSE.md`, `src/components/scene/images.ts`, `src/components/scene/images.test.ts`, `scripts/texture-budget.test.ts`
- Modify: `src/lib/quality.ts` (`imageSize: 2048 | 1024`), `src/components/scene/materials.ts`, `src/components/scene/shaders.ts` (sand), `src/components/scene/textures.ts` (painters draw over a base bitmap), `src/components/scene/World.tsx`

**Interfaces:**
- Produces: `type ImageSet = { color: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }`; `type ImageSets = Record<"sand" | "sandstone" | "granite" | "tablet", ImageSet>`; `loadImageSets(size: 2048 | 1024, onEach?: () => void): Promise<ImageSets>` (ImageBitmapLoader, sRGB for color only, RepeatWrapping, mipmaps, `anisotropy` 8); `imageUrl(set, size, map): string`. `createMaterials(q, images)` gains the `images` argument; `Materials` gains `tablet` (Lambert/Standard with the tablet set) for Tasks 6–10.

- [ ] **Step 1: Write the failing tests**

```ts
// scripts/texture-budget.test.ts
// sum(size): total bytes of every public/textures/<set>/<size>/<map>.avif
const sum = (size: number) => totalBytes(size);
test("high tier images ≤ 3 MB", () => expect(sum(2048)).toBeLessThanOrEqual(3 * 1024 * 1024));
test("low tier images ≤ 1.2 MB", () => expect(sum(1024)).toBeLessThanOrEqual(1.2 * 1024 * 1024));
test("every set has all three maps at both sizes", () => { /* 4 sets × 2 sizes × 3 files exist */ });
test("licence file credits every set as CC0", () => { /* LICENSE.md names each set and "CC0" */ });
// src/components/scene/images.test.ts
test("imageUrl", () => expect(imageUrl("sand", 1024, "normal")).toBe("/textures/sand/1024/normal.avif"));
```

- [ ] **Step 2: Run to verify failure** — `bun test scripts src/components/scene/images.test.ts` → FAIL.

- [ ] **Step 3: Fetch and encode**

`scripts/textures.ts`: for each of the four sets, query `https://api.polyhaven.com/files/<asset>` and download the 2k `Diffuse`, `nor_gl` and `arm` JPGs into the scratchpad; resize with `magick` to 2048 and 1024; encode with `avifenc` (color `-q 55`, orm `-q 50`, normal `-q 70 --cicp 2/2/0` with no colour conversion); write `LICENSE.md` (asset, author, URL, CC0). Choose sets by looking at their previews: **sand**: dry, fine, light desert sand (candidates in category `sand`: e.g. `coast_sand_05`); **sandstone**: weathered yellow ashlar for the temple (e.g. `yellow_stone_wall`); **granite**: dark speckled stone for colossi and stelae bases; **tablet**: fine-grained weathered limestone/sandstone face. Record the choice and reason in LICENSE.md. If the budget test fails, lower quality in steps of 5 before dropping `orm` for `granite`.

- [ ] **Step 4: Wire in**

`World.tsx` loads image sets in parallel with fonts (count each for the preloader in Task 11), then `createMaterials(quality, images)`. Painters in `textures.ts` (`reliefTextures`, `floorTexture`, `statueTextures`) take an optional base bitmap and paint their reliefs over it instead of procedural fill; sand shader samples color/normal at world-UV tiling ~4 m, blended with the existing ripples and aerial perspective. Tier `low` gets 1024.

- [ ] **Step 5: Verify**

Run: `bun test && bun run build`; `bun scripts/review-shots.ts` at 1440×900 and 390×844. Expected: stone and sand read as real material; no seams on the dunes at the hero shot. Record total transferred bytes per tier (Network panel or playwright `response` sizes) in the task's commit message body.

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat(scene): add CC0 image textures for sand, sandstone, granite and tablets"`

---

### Task 5: Carving system (layout, legibility, paint, component)

**Files:**
- Create: `src/components/scene/carve/layout.ts`, `layout.test.ts`, `legibility.ts`, `legibility.test.ts`, `blocks.ts`, `blocks.test.ts`, `paint.ts`, `CarvedFace.tsx`
- Modify: `src/components/scene/textures.ts` (`loadTextureFonts` also waits for Cabin 400/700)

**Interfaces:**
- Produces:
  ```ts
  // layout.ts — units are metres on the face; Measure returns metres for a size in metres.
  export type CarveStyle = "heading" | "body" | "bold" | "label" | "next";
  export type CarveRun = { text: string; style: CarveStyle };
  export type CarveBlock = { runs: readonly CarveRun[]; gapBefore?: number };
  export type Face = { w: number; h: number; pad: number };
  export type Measure = (text: string, font: "display" | "body", size: number) => number;
  export type PlacedRun = { text: string; style: CarveStyle; x: number; y: number; size: number };
  export type CarvedLayout = { runs: PlacedRun[]; bodySize: number; fits: boolean };
  export function layoutCarving(blocks: readonly CarveBlock[], face: Face, measure: Measure, opts?: { minBody?: number; maxBody?: number }): CarvedLayout;
  // legibility.ts
  export const X_HEIGHT = 0.5;          // Cabin x-height per em (verify with the font's OS/2 table and adjust)
  export const MIN_X_HEIGHT_PX = 7;
  export function projectedPx(sizeM: number, distanceM: number, fovDeg: number, viewportH: number): number;
  // blocks.ts — content → carve blocks, using parseRich from Task 2
  export function aboutBlocks(): CarveBlock[]; export function chapterBlocks(): CarveBlock[];
  export function milestoneBlocks(i: number, next: boolean): CarveBlock[];
  export function roundBlocks(i: 0 | 1): CarveBlock[]; export function pillarBlocks(place: 1 | 2 | 3): CarveBlock[];
  export function partnerBlocks(i: number): CarveBlock[];
  // paint.ts
  export type Carving = { color: THREE.CanvasTexture; normal: THREE.CanvasTexture; grains: Float32Array /* xy pairs, face metres */ };
  export function paintCarving(layout: CarvedLayout, face: Face, texelsPerM: number, base: ImageBitmap | null, grainCount: number): Generator<void, Carving, void>;
  // CarvedFace.tsx
  export function CarvedFace(props: { blocks: () => CarveBlock[]; faces: Record<"wide" | "tall", Face>; material: THREE.Material; grainCount?: number; onCarving?: (c: Carving, face: Face) => void } & ThreeElements["group"]): JSX.Element;
  ```
- Consumes: `layoutClass` (Task 3), `parseRich` (Task 2), image bitmaps (Task 4).

Rules the tests pin: body size is the largest in `[minBody, maxBody]` (defaults 0.05–0.16 m) that fits, found by bisection to 1 mm; headings are 1.9× body in `display`; labels 0.8× body, tracked; a paragraph break is 0.6 line; line height 1.45×; words never split; `fits=false` if `minBody` overflows (the caller then switches face). Paint: height map = incised V-cut (blur 1.5 px inward from glyph edges, darker = deeper), normal from height by Sobel; colour = base stone + pigment fill (body `#5a3a24` at 80 %, bold/next gilt `#c9a061`, heading deep ochre), sampled `grains` = random opaque glyph pixels mapped to face metres. `CarvedFace` re-lays out only when `layoutClass` changes (200 ms debounce on resize), paints via `staged`, swaps textures when done, disposes old ones. If `loadTextureFonts` reports a failure (make it resolve `false` instead of swallowing), no surface paints and `document.documentElement.dataset.carving = "off"`; `globals.css` keeps `[data-carved]` visible under `html[data-carving="off"]` (extend Task 2's CSS test with that case).

- [ ] **Step 1: Write the failing tests**

```ts
const mono: Measure = (t, _f, s) => t.length * s * 0.5;
test("fits by growing body size to the largest that fits", () => {
  const l = layoutCarving([{ runs: [{ text: "word ".repeat(60).trim(), style: "body" }] }], { w: 2, h: 3, pad: 0.1 }, mono);
  expect(l.fits).toBe(true);
  const bigger = layoutCarving([{ runs: [{ text: "word ".repeat(60).trim(), style: "body" }] }], { w: 2, h: 3, pad: 0.1 }, mono, { minBody: l.bodySize + 0.002 });
  expect(bigger.fits).toBe(false);
});
test("never splits a word and keeps runs inside the padded face", () => { /* every run x ≥ pad, x + measure ≤ w - pad, y ≤ h - pad */ });
test("bold runs keep their style", () => { /* parseRich('a **b** c') → runs with style bold for 'b' */ });
test("projectedPx", () => { expect(projectedPx(0.1, 10, 60, 1000)).toBeCloseTo(0.1 / (2 * 10 * Math.tan(Math.PI / 6)) * 1000, 6); });
test("every carved surface is legible at its reading shot on every test viewport", () => {
  // For each surface (about, chapter, 6 doors, 2 rounds, 3 pillars, 4 partners): for each viewport in Global
  // Constraints, take face = faces[layoutClass(w/h)], layout with `mono`, distance/fov from the reading shot
  // after aspectFix (export a pure `shotPose(shot, aspect)` from CameraRig into layout.ts for this), and assert
  // projectedPx(bodySize * X_HEIGHT, distance, fov, h) ≥ MIN_X_HEIGHT_PX and fits === true.
});
test("relayout only on class change", () => { /* pure helper needsRelayout(prevAspect, nextAspect) true only across 1.0 */ });
test("paint waits for fonts", () => { /* loadTextureFonts requests Cabin 400 and 700 and Cagliostro before resolving */ });
test("milestoneBlocks marks the next milestone", () => { expect(milestoneBlocks(0, true)[0].runs.some((r) => r.style === "next")).toBe(true); });
```

The legibility test drives the face sizes and reading shots in `layout.ts`: tune `*_FACE`, door standoff and shot distances until it passes. `shotPose(shot: Shot, aspect: number): { p: Vec3; t: Vec3; fov: number }` moves from CameraRig into `layout.ts` (CameraRig then uses it).

- [ ] **Step 2: Run to verify failure** — `bun test src/components/scene/carve` → FAIL.
- [ ] **Step 3: Implement layout, legibility, blocks, paint, CarvedFace.**
- [ ] **Step 4: Run** — `bun test && bun run typecheck` → PASS.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(scene): carve text into stone with the page's fonts"`

---

### Task 6: The avenue tablets (§3, §4)

**Files:**
- Create: `src/components/scene/Tablets.tsx`, `src/components/scene/stela.ts` (geometry), `src/components/scene/stela.test.ts`
- Modify: `World.tsx` (part list), `src/components/scene/lamp.ts` (outdoor tablet "rooms"), `src/components/sections/About.tsx`

**Interfaces:**
- Produces: `stelaGeometry(face: Face, depth: number, seed: number): THREE.BufferGeometry` with a front-face material group (index 0) whose UVs span the face rectangle `[0,1]²`, eroded rounded top and chipped edges in other groups; `Tablets({ materials })` renders both `AVENUE_TABLETS` with `CarvedFace` (blocks `aboutBlocks` / `chapterBlocks`, faces `STELA_FACE`) and a sand drift at each base.
- Consumes: Tasks 3–5.

- [ ] **Step 1: Failing test** — `stela.test.ts`: front-face UVs cover `[0,1]²` exactly and front-face normals point +Z within 2°; geometry bbox width = `face.w + 2·rim`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; outdoors, `roomAt` returns a shallow box in front of each tablet face when the camera is within 12 m, so the visitor's lamp rakes the carving at night.
- [ ] **Step 4: Verify** — `bun test`; `bun scripts/review-shots.ts` (chapters 1, 2, all viewports). Expected: tablet carving readable at every viewport, heading + both paragraphs + gilt bold phrases match the HTML copy; HTML copy transparent once `data-scene=ready`, visible with `?quality=off` and with reduced motion.
- [ ] **Step 5: Commit** — `feat(scene): carve the about chapters on stelae along the avenue`

---

### Task 7: Six doors that crumble to sand (§8)

**Files:**
- Create: `src/components/scene/sand/crumble.ts`, `crumble.test.ts`, `src/components/scene/Doors.tsx`
- Modify: `Temple.tsx` (gate plates → door slabs), `Torches.tsx` (6 doors), `World.tsx`, `src/components/sections/Journey.tsx`, `GateProgress.tsx` (`is-next` from dates instead of scroll-current; keep the fill)

**Interfaces:**
- Produces:
  ```ts
  export const crumbleAt = (doorZ: number, cameraZ: number) => number; // 0 sealed → 1 gone; smooth over [doorZ + DOOR.standoff - 2, doorZ + 1.5]
  export function grainDelay(v: number, jitter: number): number;      // v = 0 top … 1 bottom of the face; top leaves first; result in [0, 0.6]
  export function grainPosition(start: Vec3, seed: number, t: number, floorY: number): Vec3; // JS mirror of the vertex shader
  export function createCrumbleMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial; // uniforms uT, uFloorY, uTime, uLamp*
  export function crumbleGeometry(grains: Float32Array, face: Face, seed: number, slabGrains: number): THREE.BufferGeometry; // aStart vec3 (local), aSeed vec2
  export function heapScale(t: number): number;                        // heap height factor, 0 → 1, eased
  ```
  The slab dissolves with the same `uT` (noise-threshold `discard`, top-down, a dark sand rim at the edge).
- Consumes: `DOOR_Z`, `DOOR`, `DOOR_FACE` (Task 3), `CarvedFace` and `milestoneBlocks` (Task 5), `nextMilestone` (Task 1).

- [ ] **Step 1: Failing tests**

```ts
test("crumble is a pure function of camera z", () => {
  const z = DOOR_Z[2];
  expect(crumbleAt(z, z + DOOR.standoff)).toBe(0);
  expect(crumbleAt(z, z - 2)).toBe(1);
  const a = crumbleAt(z, z + 3); expect(crumbleAt(z, z + 3)).toBe(a); // no hidden state
});
test("the reading position is untouched", () => { for (const z of DOOR_Z) expect(crumbleAt(z, z + DOOR.standoff - 0.5)).toBe(0); });
test("top grains leave first", () => expect(grainDelay(0, 0.5)).toBeLessThan(grainDelay(1, 0.5)));
test("grains start on the face and end on the floor, never below it", () => {
  const s: Vec3 = [0.3, 4, 0]; expect(grainPosition(s, 0.7, 0, 0)).toEqual(s);
  expect(grainPosition(s, 0.7, 1, 0)[1]).toBeCloseTo(0, 3);
  for (let t = 0; t <= 1; t += 0.05) expect(grainPosition(s, 0.7, t, 0)[1]).toBeGreaterThanOrEqual(0);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** Grain counts: `high` 40 000 per door (letters 70 %, slab 30 %), `low` 10 000; one draw call per door; draw only doors within 30 m of the camera. Hovering a slab (pointer: fine, raycast against its box) raises a local trickle uniform for 1.2 s. Reduced motion: no grains; the slab is shown sealed until its chapter's cut, then gone.
- [ ] **Step 4: Verify** — `bun test`; `bun dev`, scroll the corridor forward and back fast at 1440×900 and 390×844: each door legible at its stop, crumbles top-down as the camera walks on, a heap remains, reverse rebuilds it exactly; the gold mark is on the Introductory Session. `bun scripts/review-shots.ts` for chapter 4.
- [ ] **Step 5: Commit** — `feat(scene): carve the timeline on six sealed doors that crumble to sand`

---

### Task 8: The weighing at Anubis (§7)

**Files:**
- Create: `src/components/scene/Weighing.tsx`, `src/components/scene/weighing.ts`, `weighing.test.ts`
- Modify: `World.tsx`, `Anubis.tsx` (eye glint uniform), `Beams.tsx` (oculus shaft strength input), `Dust.tsx` (density input), `src/components/sections/Format.tsx`

**Interfaces:**
- Produces: `balanceTilt(progress: number): number` (radians; `+MAX_TILT` at `SHOT.round1`, `−MAX_TILT` at `SHOT.round2`, settles to 0 by `SHOT.round2 + 0.6` with one damped overshoot; `MAX_TILT = 0.22`); `eyeGlint(progress: number): number` (0 → 1 peak at `SHOT.anubis`); `oculusBoost(progress: number): number` (1 → 1.6 while `|tilt|` > 0.02). `Weighing({ materials })` renders the two `FORMAT_STELAE` with `CarvedFace` (`roundBlocks`), the balance (post, beam, two pans; heart on the round 1 side, feather on the round 2 side) at `BALANCE`.

- [ ] **Step 1: Failing tests** — `balanceTilt(SHOT.round1)` ≈ `MAX_TILT`; `balanceTilt(SHOT.round2)` ≈ `-MAX_TILT`; `balanceTilt(SHOT.round2 + 1)` = 0; continuous (|Δ| < 0.05 per 0.02 progress); `eyeGlint` peaks at `SHOT.anubis`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (all inputs from `rig.progress`; reduced motion uses the shot's settled value).
- [ ] **Step 4: Verify** — `bun test`; screenshots of chapter 5 and the two round stops at all viewports: both stelae legible, balance visibly tipping in a scroll recording (`--resize` run not needed).
- [ ] **Step 5: Commit** — `feat(scene): weigh the two rounds before Anubis`

---

### Task 9: The prize chamber (§10)

**Files:**
- Create: `src/components/scene/Pillars.tsx`, `src/components/scene/pillars.ts`, `pillars.test.ts`, `src/components/scene/trophy.ts`
- Modify: `World.tsx`, `Torches.tsx` (chamber light), `src/components/sections/Prizes.tsx`

**Interfaces:**
- Produces: `pillarRise(place: 1 | 2 | 3, progress: number): number` (0 buried → 1 up; order third, second, first; each over 0.35 progress, ending by `SHOT.prizes`); `trophyGeometry(kind: "gold" | "electrum" | "copper"): THREE.BufferGeometry` (lathe profile traced from `public/brand/trophy-{gold,silver,bronze}.svg` plus handles); `Pillars({ materials })`: three shafts at `PILLARS` with `CarvedFace` (`pillarBlocks`, `PILLAR_FACE`) on the camera-facing side, trophy on top (Phong/Standard metal per place, slow turn, turns up to 15° toward the pointer while hovered), floor cracks decal + dust plume + sand pouring off the shaft while rising (reuse `createCrumbleMaterial` in reverse: grains fall from the top edge).

- [ ] **Step 1: Failing tests** — `pillarRise(3, SHOT.chamber) === 0`; at `SHOT.prizes` all three are 1; at any progress `pillarRise(3) ≥ pillarRise(2) ≥ pillarRise(1)`; `PILLARS` place 1 is the tallest and centred (`x === 0`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.**
- [ ] **Step 4: Verify** — `bun test`; screenshots of chapter 6 at all viewports: three carved shafts legible, first place centre and tallest; scroll back lowers them.
- [ ] **Step 5: Commit** — `feat(scene): raise the prize pillars in a new chamber`

---

### Task 10: Partners at dawn (§11)

**Files:**
- Create: `src/components/scene/BrokenTablets.tsx`, `src/components/scene/broken.ts`, `broken.test.ts`
- Modify: `World.tsx`, `Desert.tsx` (sand drifts around each tablet), `src/components/sections/Partners.tsx`

**Interfaces:**
- Produces: `brokenTabletGeometry(face: Face, seed: number): { slab: THREE.BufferGeometry; fragments: THREE.BufferGeometry }` (a jagged break line across the top third, the carved face kept intact below it; 3–6 fragments lying nearby); `BrokenTablets({ materials })` places the four at `PARTNER_TABLETS`, sunk by `sink` into `duneHeight`, with `CarvedFace` (`partnerBlocks`: category name + reveal line or "To be revealed").

- [ ] **Step 1: Failing tests** — the break line never crosses the face's carved area (face region kept below the break); fragments' bounding boxes don't intersect the slab; same seed → identical geometry.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Verify** — screenshots of chapter 7 at all viewports, legible at dawn light.
- [ ] **Step 5: Commit** — `feat(scene): lay the partner tablets broken in the dawn sand`

---

### Task 11: Preloader

**Files:**
- Create: `src/lib/loading.ts`, `src/lib/loading.test.ts`, `src/components/layout/Preloader.tsx`
- Modify: `src/app/layout.tsx` (an inline `js` class on `<html>` before paint, per the Next 16 docs on scripts in the root layout), `src/app/page.tsx`, `src/components/scene/World.tsx` and `SceneLayer.tsx` (mark steps), `src/app/globals.css`

**Interfaces:**
- Produces:
  ```ts
  export type LoadStep = "fonts" | "images" | "carvings" | "statues" | "frame";
  export const LOAD_STEPS: readonly LoadStep[];
  export const PRELOADER_CAP_MS = 6000;
  export function markLoaded(step: LoadStep): void;
  export function loadedFraction(): number;          // 0…1, equal weight per step
  export function signsShown(fraction: number, total: number): number; // floor, total at 1
  export function subscribeLoading(fn: () => void): () => void;
  ```
- `Preloader`: fixed umber layer, cartouche of `transliterate("GENZIPHER")` signs (from `src/lib/glyphs.ts`) where sign i turns into its Latin letter once `signsShown > i`; done at fraction 1 or the cap, or immediately when tier is `off` after `fonts`. Exit: draw the cartouche to a 2D canvas and let ~3 000 particles fall out of view over 900 ms, then unmount. Reduced motion: 300 ms fade. Hidden without the `js` class (no-JS visitors never see it). Must not cover the hero for longer than the cap; the hero HTML renders beneath from the first paint.

- [ ] **Step 1: Failing tests** — `loadedFraction()` is 0 initially, 0.4 after two distinct marks, unchanged by marking the same step twice; `signsShown(0.5, 9) === 4`, `signsShown(1, 9) === 9`; `LOAD_STEPS` has 5 entries.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**; check the first-view JS stays < 300 KB gz (`bun run build`, then sum gzipped first-load chunks for `/`).
- [ ] **Step 4: Verify** — throttle to "Fast 3G" + 4× CPU in the screenshot script: cartouche decodes in steps, crumbles, hero shown by 6 s at the latest; with `?quality=off` it clears after fonts.
- [ ] **Step 5: Commit** — `feat(page): add the cartouche preloader`

---

### Task 12: Interactivity

**Files:**
- Create: `src/components/scene/SandGust.tsx`, `src/components/scene/gust.ts`, `gust.test.ts`
- Modify: `World.tsx`, `VisitorLamp.tsx` (outdoor tablets, done in Task 6, check), `Pillars.tsx` (pointer turn, Task 9), `Doors.tsx` (hover trickle, Task 7)

**Interfaces:**
- Produces: `groundPoint(origin: Vec3, dir: Vec3, height: (x: number, z: number) => number, maxT = 60): Vec3 | null` (ray-march with bisection refine to 1 cm); `SandGust`: on pointer move (fine) or drag (coarse) outdoors, emits from a pool of 512 points at `groundPoint`, rate-limited to one burst per 50 ms, each grain lives 1.4 s, drifting with the wind direction used by `Dust`. Off under reduced motion and while `zones().inside > 0.5`.

- [ ] **Step 1: Failing tests** — `groundPoint` on a flat height 0 from `[0,2,0]` looking down 45° returns `[0,0,2]` within 1 cm; returns `null` for a ray pointing at the sky; works on `duneHeight`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Verify** manually at 1440×900 (mouse) and 390×844 (touch emulation): gust follows the pointer on the avenue and at dawn, never inside.
- [ ] **Step 5: Commit** — `feat(scene): let the pointer stir the sand`

---

### Task 13: Performance, responsiveness pass, and docs

**Files:**
- Modify: `README.md` (content editing, chapters, carved text, textures and licences, performance tables), `PRODUCT.md` (six milestones, real dates, terminology: "doors", partner categories, contacts; remove "Unconfirmed" items now confirmed), `src/lib/quality.ts` (tune counts if budgets fail)

- [ ] **Step 1: Responsiveness** — `bun run build && bun start`; `bun scripts/review-shots.ts http://localhost:3000` (all eight viewports × ten chapters) and `--resize`. Expected: every chapter composes, every carving legible, no text clipped, resize keeps the chapter and re-lays carvings.
- [ ] **Step 2: Payload** — sum transferred bytes per tier (`?quality=high` at 1440×900, `?quality=low` at 390×844 3× DPR): must meet the Global Constraints; record in README.
- [ ] **Step 3: Frame time** — scroll the whole page on the test machine at 1440×900 high tier: median ≥ the README's 48 fps figure; low tier at 390×844 ≥ 30 fps; longest load task ≤ 250 ms (`gz:*` performance marks). If a budget fails, lower grain counts, then texture size, then sand gust pool, re-measure.
- [ ] **Step 4: Full suite** — `bun test && bun run typecheck && bun run lint && bun run build` → all pass.
- [ ] **Step 5: Commit** — `docs: describe the 2.0 content, carvings, textures and their cost`

Then use superpowers:finishing-a-development-branch (the user decides on merge and push).
