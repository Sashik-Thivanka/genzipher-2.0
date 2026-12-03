# GenZipher 2.0 content revamp: design

Date: 2026-12-03. Status: draft for approval.

## Intent

The content team handed over the final 2.0 copy (`~/Downloads/GenZipher 2.0 – Website Content.md`, sections 1 to
13). The page must carry that copy, and most of it should live *in* the 3D journey rather than float over it:
carved on tablets, doors and pillars, lit by the scene, and broken into sand as the visitor walks past. The bar
the user has set before is "Awwwards level"; this round adds realistic image textures, sand and interactivity,
with responsiveness and resizability as the first constraint.

The site shows only its **current state**: before registration opens on 12 Dec 2026, 10:00. Later states (Register
Now, Registrations Closed, the next countdowns, the Delegate Pack link going live, partner reveals) are updated by
hand in `src/content/site.ts`. No date-driven state switching is built for them.

## Goals

1. Every word of sections 1–5, 7, 8 and 10–13 of the content file is on the page, verbatim (the content team's
   spelling, including "organizing"; bracketed placeholders are handled as listed under Content below).
2. An on-theme preloader that reflects real loading progress.
3. The journey, in this order (✱ = new world geometry):
   | # | Chapter | Content | Where |
   |---|---|---|---|
   | 0 | Hero | §2 | Night desert, as now |
   | 1 | About GenZipher 2.0 | §3 | ✱ Carved stone tablet on the avenue of sphinxes |
   | 2 | About CSSL GenZ Chapter | §4 | ✱ Second carved tablet further down the avenue |
   | 3 | Call to action | §5 | HTML over the scene, before the pylon, framed by the two colossi |
   | 4 | The journey | §8 | ✱ Corridor of **six** doors, one per milestone; each door's carved content crumbles to sand |
   | 5 | Format & judging | §7 | Hall of Ma'at: ✱ the weighing of the heart at Anubis |
   | 6 | Prize pool | §10 | ✱ New prize chamber after the hall; three pillars erupt from the floor, trophies on top, details carved |
   | 7 | Partners | §11 | ✱ Through the east door at dawn: broken tablets half-buried in sand |
   | 8 | FAQ | §12 | HTML floating over the scene; the camera keeps moving over the dunes |
   | 9 | Contact + footer | §13 | HTML floating over the scene, ending at the sunrise over the pyramids |
4. Realistic image textures (stone, sand) with a hard ceiling of **8 MB total page weight**; target ≤ 4 MB on
   desktop and ≤ 2 MB on phones, lower is better.
5. Responsive and resizable: every viewport from 320×568 to 2560×1440 (portrait and landscape phones included)
   composes every shot and keeps every carved text legible; resizing a live window re-lays out without a reload.

## Non-goals

- §6 Registrations & team guidelines (incl. the form) and §9 Registered participants: skipped for now.
- Any future state: Register Now / Registrations Closed labels, the later countdowns, a live Delegate Pack link,
  revealed partner names. The content model keeps these one-field edits, but no logic switches them by date.
- Changing the bronze hero logo, the design system tokens, or the type (Cagliostro display, Cabin body).

## Anti-goals (would be a failure even if it works)

- Carved text that is hard to read at any viewport, or that is unreadable without WebGL. Every carved block has a
  real DOM copy that screen readers, search engines, keyboard users and the no-WebGL / reduced-motion / `off` tier
  path all get.
- Jank on a mid-range Android phone (the binding device, per PRODUCT.md) or first-view JS over 300 KB gzipped.
- Glass panels behind text (rejected 2026-12-02); overlay text stays on the gradient veil and the stage system.
- Invented facts: no stats, logos, testimonials or confirmed amounts that the content file does not give.
- Assets without a verifiable licence (CC0 or equivalent only, credited in the README).

## Constraints

- Next.js 16 with breaking changes: read `node_modules/next/dist/docs/` before touching app code (AGENTS.md).
- Existing architecture stays: one fixed R3F canvas behind the page, loaded after first paint (`SceneLayer`);
  scroll → camera progress via `src/lib/journey.ts` chapter anchors and waypoints; `SHOTS` / `CHAPTER_SHOTS` in
  `scene/layout.ts`; text with the camera via `src/lib/stage.ts` (`data-depth`, `--scene-glow`, `--veil-rgb`);
  quality tiers `high` / `low` / `off` (`src/lib/quality.ts`); world built one part per frame; no
  post-processing; torch light pool.
- All copy lives in `src/content/site.ts`; components never hold copy.
- Reduced motion cuts between shots (existing `CutOverlay`); every effect must have a still equivalent.

## Approaches considered (decided: B)

- **A. HTML pinned onto the stone** with per-frame perspective transforms. Always sharp and reflows, but reads as a
  sticker on the stone, takes no torchlight, and sand crumbling can only be faked as a flat burst. Rejected.
- **B. Text carved into the world (chosen by the user).** Text is laid out and painted at runtime into the
  surface's height/normal and colour maps as incised, pigment-filled letters, lit by torches and the visitor's
  lamp. Door content crumbles into GPU sand particles sampled from those same letters, which fall to the floor.
  A hidden DOM copy carries semantics; the camera frames each carved surface for legibility on every aspect.
  Cost: most work; carved text re-paints on resize; long copy needs careful phone framing.
- **C. Hybrid** (titles carved, body as HTML beside the object). Cheaper but breaks "the content is on the
  tablet" and limits crumbling to a title. Rejected.

Chapter headings for chapters whose body is carved (§8, §7, §10, §11) stay HTML on the stage system, so section
titles keep one consistent voice. The §3 and §4 headings are carved on their tablets (the tablet is the section).

## Design

### Content model (`src/content/site.ts`)

Restructure to mirror the content file's sections: `nav`, `hero` (+ `countdown`), `about`, `chapter` (CSSL),
`call`, `journey` (6 milestones: title, ISO date-time with `+05:30`, mode/time label, copy, optional bold lead
phrase), `format` (two rounds + criteria per round), `prizes`, `partners`, `faq`, `contact`, `footer`.
Remove the first-edition placeholders (`intro`, old `timeline`, `sponsors`, `team`, `finale`). Each record that
the content file marks as changing later carries the field a person edits (e.g. `registration.state: "soon"`,
`delegatePack.live: false`, `partners.categories[i].partners: []`). Update the comment block at the top, README's
"Editing content" and PRODUCT.md (six milestones, real dates, new terminology) to match.

### Navigation (§1)

Links, in the content file's order: Home → top, About → chapter 1, Format → chapter 5, Journey → chapter 4,
Prizes → chapter 6, Register → chapter 3 (the call, since §6 is skipped), FAQ → chapter 8, Contact → chapter 9.
The action button reads **Coming Soon**, is not a link (`aria-disabled`, no focus trap), same in the mobile menu.
The chapter rail follows the new ten chapters.

### Preloader

A full-screen umber layer over the hero on first load (JS only; with JS off the page renders without it).
A cartouche whose nine signs decode, one by one, into G-E-N-Z-I-P-H-E-R as real milestones complete: fonts,
textures downloaded, textures/carvings painted, statues sculpted, first live frame. When done (or after a 6 s cap,
whichever first, so slow phones are never held), the cartouche cracks and crumbles into sand that falls out of
view (the same sand effect as the doors, as a 2D canvas or CSS here since WebGL may still be loading), revealing
the hero. Reduced motion: a plain fade. The `off` tier: dismisses as soon as fonts load. The preloader must not
delay the hero's HTML paint underneath (LCP stays measurable) and adds ≤ 6 KB gz to first-view JS.

### Hero (§2)

Pre-title "CSSL GenZ Chapter of UCSC Presents", the bronze logo as the main title (H1 text for assistive tech),
the tagline, the short intro and the three highlights. Primary button: **Coming Soon** (disabled, as the nav).
Secondary: **Delegate Pack** disabled, with "23 Dec" beside it. Countdown: "Registrations open in:" with DAYS /
HOURS / MINUTES / SECONDS to `2026-12-12T10:00:00+05:30`. At zero it holds at 00 until updated by hand.

### Chapters 1–2: tablets on the avenue (§3, §4)

Two tall stelae (rounded tops, sandstone with image textures, wind-eroded edges, sand drifted against the base)
stand in the avenue's verge between sphinx pairs, angled to the road, one per section. The camera stops square-on
to each, close enough that body text meets the legibility rule below, with a hold (a flat stretch of the
scroll → progress curve, so the text is still while read; about one viewport of scroll per 100 words). Bold
phrases in the copy are carved in gilt. On tall screens the stela fills the frame centred (`tTall`); on wide
screens it sits beside the veil-free side.

### Chapter 3: the call (§5)

HTML on the stage system before the pylon, between the colossi: heading "ANSWER THE CALL OF ANUBIS", the
paragraph, and the "Assemble Your Team" button shown as **Coming Soon** (disabled) in the current state.

### Chapter 4: the corridor of six doors (§8)

The chapter heading (pre-title, heading, subtext) floats in HTML at the corridor's mouth. The corridor gets six
door frames (from today's five gates; respace or lengthen the corridor). Each doorway is sealed by a stone slab
carved with its milestone: title, the date · time · mode line, and the description (the bold workshop names in
gilt). The next milestone by date (now: the Introductory Session) is marked in gold, as today's "current" gate;
derived from the dates so it stays right without edits. As the camera reaches the standoff, the door's torches
ignite (existing gate sync). As the camera walks on, the slab's carving and then the slab itself break into sand
from the top down, scrubbed by scroll: grains sampled from the carved letters' texels fall under gravity with
a little drift, land, and build a low sand heap on the floor that stays; the camera walks through the opening.
Scrolling back reverses it exactly (grains rise and re-form). The DOM timeline (an ordered list with real
dates in `<time>`) is the hidden copy.

### Chapter 5: the weighing at Anubis (§7)

HTML heading "TWO TRIALS. ONE CHAMPION." Two carved stelae flank Anubis's shrine: Round 1 (Online Selection) on
the left with its date, mode, format, advancement and its three criteria; Round 2 (On-Site Grand Finale) on the
right with its five criteria. Before the shrine stands a great balance: a heart on one pan, the feather of Ma'at
on the other. The camera moves Round 1 → Anubis → Round 2 with a hold at each stela. Animations, all scrubbed:
the balance swings toward the round being read and comes to rest level at the end (the heart weighed true);
Anubis's eyes catch a gold glint as the camera passes his face; the oculus shaft brightens and its dust thickens
while the scales move. Anubis's mesh is not re-sculpted at runtime (the SDF meshing is too slow to animate);
motion lives in the balance, light and particles.

### Chapter 6: the prize chamber (§10)

A new chamber between the Hall of Ma'at and the east door (the east door, dawn terrace and what follows move
further down −Z; the river and pyramids may stay if the terrace still clears them). HTML heading "PRIZE POOL" and
subheading. As the camera enters, three pillars erupt from the floor one after another, scrubbed: the floor
cracks, sand pours off the rising shafts, dust plumes. First place in the centre and tallest, second and third
lower either side. Each carries a trophy on its top (modelled after the design system's three trophy drawings in
`public/brand/trophy-*.svg`, in gold, electrum and copper, slowly turning and catching light from a shaft above)
and its details carved down the shaft: placement, title (THE CROWN OF RA / THE EYE OF HORUS / THE SCROLL OF
THOTH) and prize line ("Rs. 50,000 + Trophy & Certificates", "Rs. 30,000 + Plaques & Certificates", "Rs. 20,000 +
Plaques & Certificates"; the user confirmed the amounts as final on 2026-12-03, so no provisional note). The footnote about e-certificates and Delegate Packs is HTML under the heading.

### Chapter 7: partners at dawn (§11)

Through the east door at first light, four broken stone tablets lie half-buried and tilted in the sand along the
path, one per category: Title Partner, Knowledge Partner ("Revealing 18 Dec 2026"), Venue Sponsor ("Revealing
23 Dec 2026"), Media Partners (the two without a date read "To be revealed"). Category names and reveal lines are carved; fragments and sand drifts around them.
HTML heading "OUR PARTNERS", the pre-reveal line, and a "Get in touch" link to the Contact chapter.

### Chapters 8–9: FAQ and contact (§12, §13)

HTML on the stage system over the dawn desert while the camera drifts on toward the pyramids and the sunrise
(today's shots 8–9, extended). FAQ: heading "DECODING YOUR QUESTIONS" and the five question/answer pairs, all open
(no accordion), passing the camera at staggered depths. Contact: heading "CONTACT US"; Dinal Sanjula and Vimukthi
Kaushalya (role, email, phone as `mailto:` / `tel:` links), Hasna Mass (name and role only until an email and phone
are given); the placeholder fourth row is omitted. Footer: quick links, address, the three social handles as
links, and the copyright line.

### Carved text system

One runtime module lays out text with the page's own fonts (Cagliostro for headings, Cabin for body) into a
surface's texture space, paints an incised height map (bevelled V-cut), derives the normal map, and paints the
colour map (pigment-filled letters: dark ochre body text, gilt for emphasis, gold for the "next" marker) on top
of the stone's image texture. It exposes per-glyph texel positions for the sand effect. Requirements:

- **Legibility rule:** at a carved block's composed shot, body text renders with an x-height of at least 7 CSS px
  (about 15 px body text) on every viewport in the test list. Where a wide-screen layout cannot meet it on a
  narrow screen, the block gets a tall layout (fewer words per line, taller face): the slab/stela geometry may
  differ between a wide and a tall layout.
- **Resizing** re-lays out only when the layout class changes or the font size step changes, debounced, painted in
  per-frame stages like today's textures, never blocking a frame for more than ~8 ms.
- Text texture resolution follows the tier (`textureSize`) and is sized so carved letters are never minified
  below 1 texel per CSS px at their composed shot.

### Sand

- **Crumbling** (doors, preloader echo): GPU points or instanced quads; per-grain start position from the glyph
  texels, a seeded fall path computed in the vertex shader from one scrubbed uniform per door; no per-grain CPU
  work. Counts by tier (e.g. high ≈ 40k grains per door, low ≈ 10k; tune to budget).
- **Settled heaps** under each opened door and around tablets: static displaced meshes that grow with the same
  uniform.
- **Desert sand:** image-textured (albedo + normal + roughness) blended with today's procedural ripples and
  aerial perspective.

### Interactivity (designer's call, open to change)

- The visitor's lamp (today: inside the temple) also works outdoors at night on the avenue tablets, so raking
  pointer light makes carvings stand out.
- Moving the pointer (or dragging on touch) low over open sand lifts a small gust of grains from the dunes near the
  cursor's ground point.
- Hovering a sealed door slab sheds a trickle of sand from its edges.
- Trophies turn a little toward the pointer while it hovers them.
None of these are required to read any content; all are off under reduced motion.

### Image textures

CC0 PBR sets (e.g. Poly Haven, ambientCG; licence recorded in the README) for: temple sandstone, granite
(colossi), weathered tablet stone, desert sand. Colour + normal + packed roughness/AO per set. Delivered at 2K on
`high`, 1K on `low`, none on `off` (poster only). Encoding: KTX2 (Basis) if the transcoder's cost (~ wasm + JS)
still keeps the totals below; otherwise AVIF/WebP. Loaded after first paint alongside the world chunk, counted in
the preloader. Today's procedural reliefs and hieroglyph painting remain, now painted over the image textures.
Budget table to be recorded in the README: images ≤ 3 MB desktop, ≤ 1.2 MB phone; whole page ≤ 4 MB desktop,
≤ 2 MB phone; never over 8 MB.

### Performance

- First-view JS stays < 300 KB gz; preloader ≤ 6 KB gz of that.
- Frame time on the test machine (Intel UHD, 1440×900, high tier) no worse than today's ~48 fps median while
  scrolling; phones at the low tier hold ≥ 30 fps with the frame-time governor; compromises on particle counts
  and texture sizes are acceptable for the effects, per the user.
- Longest main-thread task while the world loads ≤ 250 ms (today ~230 ms).
- Draw calls: carved surfaces share materials per surface type; sand per door is one draw call.

### Accessibility and fallbacks

- Every carved block has a DOM equivalent in its section: visually hidden while the live world shows it; fully
  visible on the veil when the tier is `off`, WebGL is lost, or reduced motion is on (carvings still render in the
  world but the reader never depends on them).
- Disabled buttons announce why ("Registration opens 12 Dec, 10:00").
- Keyboard focus visible everywhere; nav jumps land on each chapter's composed shot.

### Verification

Unit tests extended for the layout (shots, door/pillar positions clear of the camera path), journey knots with
holds, the carved-text layout (fits, legibility rule per viewport), and the countdown. Screenshot passes at
360×740, 390×844, 844×390, 768×1024, 1280×800, 1440×900, 1920×1080, 2560×1440 for every chapter, plus a live
resize run. Payload and frame-time figures re-measured and recorded in the README (tooling per project memory:
playwright-core with the Helium Chromium).

## Calls made by the designer (for the user to check)

1. Door slabs crumble entirely (carving first, then the slab), opening the way; scrolling back rebuilds them.
2. Format & judging at Anubis: two flanking stelae plus a balance with heart and feather; the statue itself does
   not move.
3. Trophies follow the design system's trophy drawings; pillars carry the titles.
4. The prize chamber is a new room inside the temple; partners are the first thing outside at dawn.
5. Nav "Register" points to the call to action; partner "Get in touch" points to Contact.
6. FAQ fully open, no accordion. Hasna Mass shown without contact details; the fourth contact row omitted.
7. The countdown holds at zero after 12 Dec 10:00 until edited; the "next" milestone marker follows the dates.
8. The preloader is capped at 6 s.
9. Copy is used verbatim, in the content team's spelling.

## Left to the builder

Exact positions and sizes of tablets, doors, pillars and the chamber; camera shot numbers and hold lengths; sand
counts per tier within the budgets; texture set choice and encoding within the budget; the carved-text paint
recipe; trophy modelling method (sculpt SDF vs lathe/extrude); how the corridor is respaced for six doors.
