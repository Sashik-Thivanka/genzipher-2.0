# Readability, framing and load: design

Date: 2026-12-07. Follows the 2.0 content revamp (`2026-12-03-genzipher-2-content-revamp-design.md`), whose
anti-goal "carved text that is hard to read at any viewport" the current build fails.

## Intent

The user's verdict on the current build is "not acceptable", and "readability is key", phones first. A
walk through the production build (390×844 low tier, 1440×900 high tier; screenshots in the session scratchpad)
and an Impeccable critique (20/32, Acceptable, saved in `.impeccable/critique/`) found:

- **Carved plaques can't be read on phones.** Ink against stone measures about 1.3–1.45:1 on the phone doors and
  pillars (about 3:1 on desktop doors). The gilt words (`bold`, `next`) glow yellow on tan on every tier. Desktop
  stelae look soft. The legibility rule (`carve/legibility.ts`) checks size only, so the HTML fallback never fires.
- **Phone framing drifts.** Down the corridor the camera's x goes from 0.04 to 0.23 m and its heading yaws, so
  each door's centre lands up to 48 px left of a 390 px screen's centre and doors 3–6 lose their left edge
  ("AN 05", "nitial Round"). Cause: the position and heading Catmull-Rom splines run `SHOT.journey →
  SHOT.hallEntry` with `SHOT.round1` (x −3.75, yaw about −45°) as the next control point. On desktop the doors
  fill the frame and the header cuts their top. The phone About stela's heading sits under the header haze, and
  pillar 1's trophy is clipped.
- **Load is slow and shows two stages.** At 4× CPU slowdown (standing in for a mid-range Android), counted from
  the first byte: page text 1.7 s, the 3D chunk requested at 3.9 s (after hydration), photos and fonts in at
  5.9 s, painting done at 7.4 s, statues at 8.5 s, first world frame at 13.6 s. The preloader's 12 s cap
  (counted from navigation start) fires first, so the visitor sees the dark-blue poster with pyramids, then the
  temple fades in. The user wants **only the preloader, then the temple**, and says speed is key.
- **Lighting.** The interior is an orange-brown monochrome, the phone tier renders the doors about six times
  darker than desktop, and the prize pillars' shafts are near black.
- **Wayfinding.** The nav is not in walk order and has no Partners link. The active chapter (rail and nav)
  switches to the next chapter while the visitor is still reading the doors, the rounds and the pillars.

## Goals

1. **Plaques read like print.** Every carved face (2 avenue stelae, 6 doors, 2 round stelae, 3 pillars, 4
   partner tablets) reads at its stop on every test viewport and tier. Text stays carved (the user's choice
   again on 2026-12-07).
2. **Every reading stop is framed square and centred, with its inscription whole.** The carved text block sits
   inside the frame with a margin, below the 64 px header, on all eight test viewports. Phones are the
   priority.
3. **Timeline text is centred** on each door.
4. **Lighting serves reading.** The night mood and torchlight stay; every reading stop is lit evenly and the
   same on every tier; stone reads warm-neutral, not orange.
5. **Two loading stages only: the preloader, then the temple.** The opening view is on screen in about 5 s at 4×
   CPU slowdown, from the first byte (from 13.6 s).
6. **Page text on phones reads at every stop** (chapter headings on screen at their own stops, nothing under
   the header, text clear of bright scenery).
7. **Wayfinding follows the walk** (nav order, Partners link, active chapter, door count on phones).
8. **The prize stop states the prizes** and honours first place in gold.
9. **Better models and textures where they cost little**: trophies, pillar caps, avenue stela edges, desert
   rubble.

## Non-goals

- Pre-open actions and hero facts (calendar link, visible opening date, "Free entry", disabled-looking "Coming
  Soon"). Offered, not picked.
- An error boundary for a failed WebGL start. Offered, not picked.
- Baking textures, carvings or statues at build time (speed option 3, not picked).
- Copy changes. The content team's copy stays verbatim; hype words are theirs to change.
- New chapters, new sections, or changes to the bronze logo, fonts or design tokens.

## Anti-goals (a failure even if it works)

- Glass panels or solid boxes behind page text (rejected 2026-12-02; text stays on the gradient veil).
- Fixing legibility by cutting what is carved (the user chose to keep it all carved). The automatic HTML
  fallback is a safety net, not the plan: no face may depend on it at the eight test viewports, except the
  landscape-phone fallbacks already listed in `SHORT_FALLBACK`.
- The dark-blue poster showing between the preloader and the temple on any device with working WebGL.
- A stutter when a part built after the reveal appears (no main-thread task over 100 ms after the reveal, at 4×).
- More bytes for speed: total transfer stays within 10% of today (phone low tier 1.10 MB, desktop high
  2.26 MB). The model and texture work must fit inside that too.
- Losing reduced motion, no-JS, keyboard, screen-reader or `off`-tier behaviour.

## Constraints

- Next.js 16 with breaking changes: read `node_modules/next/dist/docs/` before touching app code (AGENTS.md).
- The architecture stays: one fixed R3F canvas, scroll → camera progress (`src/lib/journey.ts`), `SHOTS` and
  `CHAPTER_SHOTS` (`scene/layout.ts`), stage system (`src/lib/stage.ts`), tiers in `src/lib/quality.ts`, no
  post-processing, the torch light pool, copy only in `src/content/site.ts`.
- Mid-range Android over mobile data is the binding device (PRODUCT.md).
- **One browser at a time** on the 3.5 GB development machine: every screenshot, profile and scan runs in one
  headless Helium (`/opt/helium-browser-bin/helium`, via playwright-core from the npx cache), one page at a
  time, closed before the next. Never in parallel, never in a subagent alongside another browser.

## Approaches

### Speed (decided: 1 and 2)

1. **Tune the current pipeline.** Start the 3D chunk and the photos at first paint, do more work per frame
   while the preloader covers the page, and upload textures in batches. About 13.6 → 8 s at 4×. The whole world
   is still built before anything shows.
2. **Hero first, on top of 1 (chosen with 1).** The preloader waits only for what the opening view needs; the
   rest is built nearest-first in short slices behind the hero, with every shader compiled up front. About 4–5 s
   at 4×. Risk: a fast scroller reaching an unbuilt stop; handled by building in path order and by the
   fallback below.
3. **Bake at build time.** Downloads replace runtime painting and sculpting. It saves CPU but adds 0.5–1.5 MB,
   which costs about as much on mobile data, and it is the largest change. Not picked.

### Plaques (decided: keep carved, fix the rendering)

- **Keep carved, fix it (chosen).** Light, ink, sharpness, size and framing, plus a contrast-aware fallback.
- **Carve less on dense stones.** Headings and key facts carved; paragraphs and criteria as page text beside
  the stone. Not picked.
- **Headings only.** Not picked.

### Preloader (decided by the user)

The preloader holds until the opening view's first frame, then crumbles straight onto the temple. The poster
shows only when WebGL is off or lost, or past a safety cap.

## Design

### 1. Loading: preloader, then temple

**Start early (option 1).**
- Request the World chunk as the page's scripts evaluate, not after hydration and a frame (today
  `SceneLayer` → `detectTier` → `setTier` → `World` mounts → chunk requested at 3.9 s). How to start a dynamic
  import early in Next 16 is the builder's to find in the docs; the requirement is that the chunk is requested
  within 300 ms of the page's scripts loading.
- Start the photo downloads at the same time. The tier needs a WebGL probe, but the head script can guess it
  from the same hints `detectTier` uses (pointer, screen size, cores, memory) and preload that tier's eight
  AVIFs. If the real tier differs, the right set loads as today.
- Fix the five fonts that are preloaded but not used within seconds (console warning): preload only what the
  first view and the preloader use.

**More work per frame while the preloader covers the page (option 1).**
- `staged()` today runs exactly one generator step per frame. Run steps until a frame budget is spent: about
  40 ms per frame while the preloader shows (nothing on the page needs the main thread then), and 8 ms after it
  goes (scrolling must stay smooth).
- `FrameDriver` uploads one texture per frame. Under the preloader, upload as many as fit in the budget.
- The world mounts one part per frame (13 parts). Keep part-by-part mounting, but under the time budget.

**Hero first (option 2).**
- Split the world into an **opening set** and a **behind set**.
  - Opening: sky, moon and stars, desert with dunes, sphinxes and obelisks, pyramids, the river, the temple's
    exterior (pylon, colossi, masts, braziers), the avenue stelae as bare stone, and dust.
  - Behind, in path order: avenue stela carvings, the corridor (walls, columns, doors, door lamps, door
    carvings, crumble grains), the hall (Anubis and his sculpt, round stelae and their carvings, beams), the
    prize chamber (pillars, trophies, carvings), the east door, the dawn terrace and partner tablets.
  - `Temple.tsx` today builds exterior and interior together; it splits along this line.
- The preloader's steps become the opening set's steps: fonts, photos, opening textures, sphinx sculpt, first
  frame. When the opening view draws its first frame, the preloader crumbles onto it.
- **Shaders compile up front**, for the behind set too, before the reveal (for example by compiling each
  material once on a placeholder), so no part that appears later compiles a program mid-scroll.
- After the reveal, the behind set builds in slices of at most 8 ms per frame, nearest first along the camera
  path. If the visitor's progress moves ahead, the queue re-sorts so the next stop on the path always builds
  first.
- **Fallback for an unbuilt stop.** If the camera reaches a stop whose carving isn't painted yet, that face's
  HTML copy shows (the existing `data-legible="false"` path) until the carving lands, so the visitor never
  waits on bare stone. (Geometry for the stop is built before its carving, in path order.)

**Cap and poster.**
- The safety cap goes from 12 s to 20 s, still counted from navigation start. Within it the preloader waits for
  the opening view's first frame; past it, the page shows over the poster as today.
- The poster shows only on the `off` tier, on context loss, or past the cap.
- The cartouche never stalls: each sign advances on its load step, and also on time (a step's sign may decode
  after at most about 1.2 s of waiting), so the visitor sees steady progress. It still reaches the last sign
  only when the first frame is drawn.

**Unexplained reload.** The desktop review run reloaded itself about 24 s after navigation at 1× density (the
README says only 3×). Re-check it after the loading work; if it reproduces, find the cause (renderer memory is
the first suspect on a 3.5 GB machine) and record what was found in the README.

### 2. Plaques: carved, and readable

**Light.** Every carved face gets a **reading light**: a shader-only fill (like `VisitorLamp`, no three.js
light, no shadow) that lights the face evenly and ramps in as the camera nears the face's reading pose. It is
the same on every tier. The existing `glow` / `glowAt` emissive goes, or becomes this. A door still lights with
its lamps; its reading light rides on the same ramp (`gateIgnition`), so an unlit door ahead doesn't show its
copy early.

**Find why the low tier is about six times darker** at the doors and pillars (shadows off, two torch lights,
no bump?) and fix the cause. The reading light must make stone brightness at reading stops independent of tier.

**Ink.**
- Body and heading ink become near-black umber (around `#1c1108`), fully opaque, not 0.92 alpha.
- `bold` stops being gilt. It is the same near-black ink in Cabin 700.
- `next` ("Next ·") is set like `label` but in Cabin 700 dark ink, with a small gold-leaf bar or dot beside it
  as the honour mark. Gold never carries text on stone.
- `label` (the dates) stays letter-spaced caps but in the same dark ink and at least body size × 0.85, not 0.8:
  the date is the fact students act on.
- The V-cut height map stays, but the blur radius shrinks so the letters keep a crisp edge.

**Sharpness.**
- Each carving's texture density is set so letters get at least 1 texel per rendered pixel at the reading shot,
  where a rendered pixel is the canvas's (`min(devicePixelRatio, tier maxDpr)`: 1.25 low, 1.75 high), not the
  screen's. Texels beyond the canvas's resolution never reach the screen. This replaces the cap of
  `textureSize × 0.32` (164 texels/m on the low tier), which is below what a phone stela needs. The tiers' DPR
  caps stay as they are.
- Memory: carvings fit in 48 MB of GPU memory on the low tier and 96 MB on the high tier, in total. To stay
  inside: no height map on the low tier (bump is off there anyway), a single-channel height map on the high
  tier, and a door's textures freed once it has crumbled (repainted if the visitor scrolls back).
- Mipmaps and anisotropy stay.

**Size.** The minimum stays at 7 CSS px x-height for body copy at the reading shot, about 15 px Cabin, which is
the page's own body size. Readability comes from contrast, light and sharpness. Framing (section 3) fills the
frame with the inscription, which brings every face to at least 7 px on every viewport except the landscape
phone's `SHORT_FALLBACK` list. That rule stays as it is.

**Contrast-aware fallback.** `data-legible` today checks x-height only. Add an estimate of ink-to-stone contrast
at the reading pose from the face's known stone and ink colours and the reading light's level (no pixel
read-back). Below 4.5:1 the face falls back to its HTML copy. With the changes above, no face should fall back
at the eight test viewports; the review checks it.

**Timeline centred.** Each door's carving is centred: date line, title and copy (`milestoneBlocks` blocks get
`align: "center"`). Where a door's HTML copy stands in for its carving over the door (`data-legible="false"`),
it is centred too.

### 3. Framing: every stop square and whole

**Reading shots are fitted, not hand-tuned.** For every carved face that is read alone (the two avenue stelae,
six doors, two round stelae and three pillars), the reading pose is computed from the face.
- The camera stands on the face's normal through its centre, square to it.
- The usable frame is the viewport below the 64 px header, minus the rail on wide screens.
- Three distances bound it: `dStone`, where the stone's framed region (the stela's outline; a door's face plus
  0.4 m; a pillar's face up to its trophy's top) fits the usable frame with a 3% margin; `dInscription`, where
  the inscription (the face minus its pad) fits with a 3% margin; and `dTarget`, where body text reaches a
  comfortable 9 px x-height.
- The camera stands at `max(dInscription, min(dStone, dTarget))`. The whole stone stays in frame when its text
  is at least 9 px there. Otherwise the camera moves in until the text reaches 9 px or the inscription fills
  the frame, whichever comes first. The 7 px minimum is what the test enforces.
- So on portrait phones the dense stelae (About, CSSL GenZ, both rounds) fill the width with their inscription,
  and the stone's outline runs past the screen's sides evenly.
- The camera stays square to the face, shifted along the face's own up and right axes so the face's centre
  lands at the centre of the usable frame (below the header, left of the rail).

This replaces hand-tuned `back` values on reading shots. On tall screens the face's `tall` size class and the
wider lens are kept. Estimates with the test's stand-in font put the densest face (Round 2) at about 7.1 px on
360×740 and the rest at 7.4 px or more. If the real fonts leave a face short, the builder may tighten that
face's pad and carved line height (today 1.45) before anything else.

**The partner tablets keep their shared stop.** They are read together beside the chapter's text, with the
heading and the "Get in touch" link on screen (tablets above the copy on phones). The fitting rule doesn't apply
to them; containment and the size rule do, for each tablet's inscription from that stop.

**Doors become shots.** The six doors become explicit shots on the camera path, square to each door at x = 0.
The corridor's path then runs `journey → door 1 … door 6 → hallEntry`, so the spline can't drift. `DOOR_PROGRESS`
becomes these shots' indices; `gateLit`, `gateIgnition`, the crumble timing and `setGateShots` follow. The round
stelae and pillars are already shots; they become fitted shots too.

**Path rebuilt per aspect.** The curves are built for the current aspect (and rebuilt on resize, a few dozen
points), instead of lerping a wide curve and a `pTall` curve.

**Test.** `legibility.test.ts` gains a containment check: project the four corners of each face's inscription
from its reading pose. Every corner must sit inside the usable frame with a 3% margin on all eight test
viewports. It also checks that the inscription's centre is within 2% of the usable frame's centre, and that
pillar trophies are in frame. The landscape phone's `SHORT_FALLBACK` faces are exempt, as today.

**Other stops on phones.**
- The hero on a phone: the temple must not sit behind the hero's text block. The phone composition (`tTall`)
  keeps the temple above the overline or below the countdown; screenshots verify it.
- Chapter headings must be fully on screen and out of their exit fade at their own stop (today Partners, FAQ
  and Contact are mid-exit or gone on a phone). The fix is in the anchor (`data-chapter-anchor`) and the
  stage's exit, per chapter.
- FAQ answers over the sunrise glare reach 4.5:1 (about 4:1 on desktop today): the veil weights the FAQ more.

### 4. Lighting

- Night mood and torchlight stay. The reading light (section 2) does the reading.
- Stone moves from orange-brown toward warm-neutral. Lower the torch colour's saturation and the tone-mapping
  bias toward red, so sandstone reads as sand, not rust. The flame itself stays orange.
- Corridor, hall and chamber: raise the cool moon fill a little (night stays night), so walls and columns read
  as forms, not silhouettes, on both tiers.
- Prize chamber: pillar shafts are lit stone, not black. Pillar 1 carries the gold: its trophy and a gold-leaf
  band at its capital catch a warm key light. Gold stays the honour colour.
- Measured goal at every reading stop, on both tiers, from the screenshots: stone luminance at least 0.25
  (sRGB relative) and carved body ink-to-stone at least 4.5:1.

### 5. Wayfinding

- Nav order follows the walk: Home, About, Register, Journey, Format, Prizes, Partners, FAQ, Contact. Partners is
  new. Same order in the mobile menu.
- **Active chapter by ownership.** A chapter owns the scroll from the halfway point between the previous
  chapter's last stop (its anchor, or the end of its last waypoint's hold) and its own anchor, until the next
  chapter's start. So the Journey stays active through door 6, Format through round 2, and Prizes through
  pillar 3. The rail and the nav both use it.
- **"Door 3 / 6" on phones.** Where the gate marks are hidden (below `lg`), a small counter in the label style
  shows which door is being read during the corridor. It is in the page, with the stage system, not carved.

### 6. Prize stop

- Under the prize chapter's heading and subheading, one line gives the three amounts in podium order, built
  from `site.prizes.items` (no new copy): "Rs. 30,000 · Rs. 50,000 · Rs. 20,000" on wide screens, rank order on
  phones. It is styled like the hero facts, with gold on the first-place amount.
- Pillar 1 in gold (section 4), and its trophy whole in frame (section 3).
- The footnote clears pillar 3's carving on desktop and doesn't sit over the black shaft on phones (it already
  comes after the waypoints; move it after the last hold ends).

### 7. Models and textures (small, procedural)

All within the bytes anti-goal and the triangle budget (<100k on the low tier):
- **Trophies** (`trophy.ts`): lathe profiles with a real cup, stem, knop and stepped base, and handles on the
  gold cup. Metals as today.
- **Pillar caps:** the flat black slab becomes a stone abacus over a carved capital band, lit.
- **Avenue stela edges:** the torn-paper (deckle) outline becomes a chipped stone edge with visible thickness
  and a rounded top, so the stelae read as stone, not parchment. The partner tablets keep their broken edges.
- **Desert rubble:** the boxes that read as wooden crates become weathered blocks (chamfered, eroded, sand
  drifted against them) in the sandstone material.

## Verification

- Unit tests: `bun test`, including the inscription containment and centring check, the contrast estimate, the
  door shots, the active-chapter ownership, and the load queue's path order.
- `bun run lint`, `bun run typecheck`, `bun run build`.
- Screenshots of the production build at 390×844 (low tier, touch) and 1440×900 (high tier) at every stop
  (chapters, six doors, two rounds, three pillars), plus the other six viewports from `scripts/review-shots.ts`
  for the reading stops. One browser at a time.
- Contrast and luminance sampled from those screenshots at each reading stop (ink-to-stone at least 4.5:1, stone
  luminance at least 0.25).
- Load profile at 4× CPU slowdown on 390×844 low tier: opening view's first frame within about 5 s of the first
  byte, behind set finished within 15 s, no task over 100 ms after the reveal, the poster never visible. Report
  the numbers as measured, whether or not they hit the target.
- Transfer sizes within 10% of today.
- Re-run the Impeccable critique at the end and record the score.
- README: update Performance, the preloader, the carved-text rules (light, ink, the new legibility rule) and the
  nav. Remove the known-issue note only if the reload is found and fixed.

## Calls made by the designer (for the user to check)

- The safety cap goes to 20 s, and the poster still shows past it.
- Gold leaves the carved text entirely. Bold becomes dark Cabin 700, and gold appears on stone only as a mark,
  never as text.
- Carved body text keeps today's 7 px minimum x-height, about 15 px, the page's own body size. I first wrote
  9 px. The design review showed that portrait phones can't reach 9 px on the dense stelae, even when the camera
  reads down the stone in two holds, because the stone's width limits the size. So readability comes from
  contrast, light and sharpness. Fallback to the page copy starts below 4.5:1 estimated contrast.
- On portrait phones the dense stelae fill the screen's width with their inscription, so the stone's edges run
  past the screen's sides evenly. Everywhere else the whole stone stays in frame where the size rule allows.
- The partner tablets keep their shared stop.
- Carving textures are sized to the canvas's resolution, and the tiers' DPR caps stay as they are.
- Doors' HTML copy is centred only where it stands in for the carving. The plain list (no-JS and reduced motion)
  keeps its rail and left alignment.
- The prize stop shows the three amounts, not a total (the content file gives no total).
- Nav order changes from the content file's order to walk order, per the user's pick.
- The door counter on phones reads "Door 3 / 6".

## Left to the builder

- How to request the World chunk early in Next 16, and how the head script guesses the tier.
- The exact frame budgets (around 40 ms under the preloader, 8 ms after), the exact split of `Temple.tsx`, and
  how shaders are pre-compiled.
- The reading light's falloff, the moon fill level, the torch colour and the ink colour, tuned against the
  measured goals.
- Model details within the budgets.
- The order of the work, provided loading and framing land before the visual tuning that depends on them.
