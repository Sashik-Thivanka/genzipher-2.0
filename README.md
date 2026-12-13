# GenZipher 2.0 landing page

The landing page for GenZipher 2.0, the inter-university hackathon of the CSSL GenZ Chapter of UCSC. The page is
one scroll-driven walk through an Egyptian temple. A live 3D camera starts in the night desert and passes two
stone tablets on the avenue, which carry the About and CSSL GenZ copy. It stops at the pylon for the call to
register, then walks a corridor of six sealed doors, one per milestone, and each door sinks into the floor
before the visitor walks through. It reads the two rounds on stelae beside Anubis and reaches the prize chamber, where three
pillars carry the prizes. It leaves through the east door at dawn to the partners' monument, a stepped stack of
carved blocks under a gilded capstone. The page's text moves and is lit with the camera, and much of it is carved into the stone itself.

## Run

```sh
bun install
bun dev          # http://localhost:3000
bun run build    # production build
bun test         # unit tests (scroll mapping, glyphs, world layout)
bun run lint
bun run typecheck
```

## Editing content

Every word on the page lives in [`src/content/site.ts`](src/content/site.ts), copied verbatim from the content
team's file (`docs/content/genzipher-2.0-website-content.md`). Change the copy there, never in a component; the
carvings read the same file, so the stone and the page never disagree.

- **Registration.** `registration.state` is `"soon"`, `"open"` or `"closed"`. On 12 Dec 2026 at 10:00 set it to
  `"open"` and set `registration.url` to the form: every action button then reads "Register Now". On 5 Jan 2027
  at 20:00 set it to `"closed"`.
- **The hero** shows only the bronze logo (since 2026-12-10, at the user's request): the content file's hero copy,
  Delegate Pack link and countdown are not on the page.
- **Milestones.** `journey.milestones` holds the six milestones in order, each with `at` (ISO start, used to
  pick the next milestone), the `when` line shown and carved verbatim, and its copy. Each milestone is one door
  in the corridor; adding or removing one needs a door in `src/components/scene/layout.ts` as well.
- **Prizes.** `prizes.items`, one per pillar: placement ("Champions", no place in brackets), title and the cash
  amount alone (no trophies, plaques or certificates). The chapter has no participants' footnote.
- **Partners.** `partners.slots`, top down, one per block of the monument: one title partner (tier 1), two in
  tier 2, four categorical partners along the base (tier 3). Tier names and the base's categories are
  placeholders. When a sponsor is revealed, set its slot's `sponsor` to `{ name, logo, url? }`, where `logo` is
  an SVG in `public/partners/`, one colour on transparent: only its shape is used, gilded on tiers 1 and 2 and
  cut and inked on tier 3. Until then a slot carries `partners.placeholderLogo` and its `reveal` line, or "To be
  revealed". Seven slots are built into the scene (`PARTNER_TIERS` in `scene/layout.ts`); changing the count
  means changing the monument.
- **The monument** (`scene/Monument.tsx`, models in `scene/masonry.ts`): dressed sandstone blocks on a low
  foundation, their arrises worn round and chipped, each carved face framed by a raised bead; the stone is a
  painted tile (`monumentStoneTextures`: bedding strata, wind-scoured pits, rain streaks, with a matching bump
  map) mapped in metres, offset and tinted per block, bleached on top and grimy at the ground. The pyramidion
  is gold leaf laid in squares (`gildTextures`), burnished and tarnished, on a stone plinth. Wind-blown sand
  lies in the corners of the steps, kept below the carvings.
- **Bold and gilt.** `**words**` in a paragraph are set bold on the page and carved in gilt in the stone, a
  bright gold fill inside a dark rim so it reads on the pale stone.
- **FAQ and contacts.** `faq.items` and `contact.people` (name, role, optional email and phone).
- **New hieroglyphs.** The glyph font is subset to the signs the site uses. After adding a sign anywhere in
  `src/`, run `bun run fonts`.

### Chapters

| # | Chapter (`id`) | Where the camera is | What is carved |
| --- | --- | --- | --- |
| 0 | Home (`top`) | Night desert, the temple ahead | — |
| 1 | About (`about`) | First avenue tablet, left | The About copy |
| 2 | CSSL GenZ (`chapter`) | Second avenue tablet, right | The chapter copy |
| 3 | Register (`call`) | Before the pylon | — (the button on the page) |
| 4 | Journey (`journey`) | The corridor of doors | Each milestone on its door |
| 5 | Format (`format`) | Two stelae flanking Anubis | Initial round and final round |
| 6 | Prizes (`prizes`) | The prize chamber | One prize per pillar (the amounts also on the page, under the heading) |
| 7 | Partners (`partners`) | The monument outside the east door at dawn | One sponsor slot per block; a stop at each, title down to the base, then out over the capstone |
| 8 | FAQ (`faq`) | Dawn | — |
| 9 | Contact (`contact`) | Dawn | — |

`?shot=N` opens the page at chapter N's shot.

The header's nav follows the walk: Home, About, Register, Journey, Format, Prizes, Partners, FAQ, Contact. A
chapter becomes the active one halfway from the previous chapter's last stop to its own (`chapterStarts` in
`src/lib/journey.ts`), so Journey stays lit through all six doors and Prizes through the three pillars. The rail
is the page's one progress mark: the milestone list has no track of its own. On phones, where the doors fill the
frame, a counter at the foot of the screen reads "Door N / 6" down the corridor.

A chapter's stop is where its anchor (`data-chapter-anchor`, or the whole section) sits centred in the view below
the header; an anchor taller than that view starts just under the header instead, so the chapter's heading reads
at its own stop. `data-chapter-anchor="center"` keeps an anchor centred however tall: the prize chamber's anchor
is half a view of room for the pillars above its text. Chapter headings recede only as they near the header.

### Carved text

Where a chapter's copy is carved (`src/components/scene/carve/`), the stone carries it and the page keeps an
HTML copy (`CarvedCopy`, `data-carved="<surface id>"`). The HTML copy stays in the layout, in the accessibility
tree and in search, and turns transparent only while the live world is on screen. It reads as normal text with
reduced motion, without WebGL or the 3D world, and when the carving fonts fail (`data-carving="off"`).

- Every reading shot is fitted to its carving for each viewport (`scene/fit.ts`). The camera stands square to the
  face, as far back as keeps the whole stone in frame while the body x-height is at least 9 px, or nearer until
  the text reaches it or the inscription fills the usable frame (below the header, left of the chapter rail),
  never under 7 px. The fit measures the text with the page's own fonts once they load (`setFitMeasure`). The six
  doors are shots of their own on the corridor's axis, so the camera can't drift between them.
- Carvings are cut in near-black umber ink on light stone. Each carving has a reading light (`scene/reading.ts`): a
  warm white that adds the face's own stone and ink colour, full within 0.15 of its stop and gone by 0.9, so the
  ink keeps its contrast while both brighten. While the stone carries a veiled chapter's copy (the Partners
  monument), the veil yields to the reading light. Each inscription is framed by an incised border 6 cm inside its face. At every reading stop the
  ink measures at least 4.5:1 against the stone, and the stone's luminance is at least 0.25 (on 2026-12-08, at
  eight viewports from 360×740 to 2560×1440: 5.4–10.3:1 and 0.32–0.55).
- Every run of carved text is painted inside the width the layout measured for it (`writeRuns` in
  `carve/paint.ts`), with geometric text rendering, so at small phone sizes a bold label keeps the space after it.
- `carve/surfaces.ts` lists every carved face: where it stands, which way it faces, its size per layout class
  (wide, phone, short landscape) and the copy on it. Geometry components place their stone from it.
- `carve/legibility.test.ts` projects every face from the camera spot where it is read and fails if the carved
  x-height falls under 7 px at any of the eight review viewports. Only on a landscape phone (844×390) may the
  faces in its `SHORT_FALLBACK` list fall short. The text stays carved on its stone on every screen, however
  small: size never lifts it off onto the page. Only ink without 4.5:1 contrast on its stone would (`CarvedFace`
  marks its copy `data-legible="false"` and the HTML copy shows over the bare stone).
- Doors are solid slabs that sink into the floor in front of the visitor, at the reading spot (`scene/door.ts`).
  A door's stop is read with the door shut for its first half; through the second half, the camera still, the
  slab drops a few centimetres as it is released, then sinks into a slot in the floor, riding in grooves up its
  jambs (`doorClock` by scroll, `sinkAt` for the motion: a heavy start and a slow settle), and it is down a little
  way into the walk on. Each slab is strapped in bronze above and below its carved panel, studded, capped in bronze
  along its top edge, with a stone bead round the panel; its front is painted (`doorTexture`) with a double
  incised border, a winged sun over the panel, a frieze of reeds under it, water streaks and grime at its foot.
  As a backstop, a door is also down whenever the camera is within a metre of its doorway (`doorOpen`). A door's carving glows with
  its lamps. Separators (`|`) are dropped where a carved line breaks beside them.

## Design system

The look follows the GenZipher 2.0 web design system in Figma, v0.4
([file](https://www.figma.com/design/YRQ6uIcDF8xT9uK3BkNdlp)), in its Dark mode because the page sits over the
night scene. Its semantic tokens live in `src/app/globals.css` under their Figma names (`--gz-bg-canvas`,
`--gz-text-brand`, `--gz-line-art-strong` and so on), and Tailwind colour names point at them (`text-primary`,
`text-secondary`, `text-intent`, `bg-accent`, `border-line`).

- **Type.** Cagliostro for display, headings, numbers and the footer's outline wordmark; Cabin for body, labels
  and the accent word (`.label` is the Overline style, `.label-micro` the Label/Micro style); Geist Mono for code
  only. The carvings use the same two faces.
- **Warm earth palette.** Umber canvas, cream text, bronze and sand in support.
- **Gold is intent and honour.** It marks the one action that matters on a view, the active nav link's dot, the
  current gate, the current chapter on the rail, the first-place prize and focus rings.
- **Slate is the cool note.** It survives in the paint on the statues' headcloths, the pennants and the grey night.
- **The accent word.** One word per headline is set in Cabin Italic, a touch larger: write `*word*` in a title in
  `src/content/site.ts`.
- **The veil, on the last three chapters only.** Partners, FAQ and Contact sit on one fixed gradient veil
  (`src/components/layout/StageVeil.tsx`) tinted with the scene's light: `veil="left"` on their `Chapter`, and FAQ
  and Contact are marked `deep`, so it darkens further over the sunrise's glare. Phones get one even veil. The
  stage weights it by how much of that chapter's page text is on screen; copy carved into the stone doesn't count.
  When the Partners heading shares the view with its monument being read, the wide screens' left veil comes back in
  full, and a phone's even veil yields while the text's halo widens to make up for it (`--veil-lost`). Every
  other chapter has no veil and no card or panel: each line of text carries its own dark halo, a tight edge and a
  soft spread (`[data-depth]`, `[data-carved]` and `.display` in globals.css). Register (chapter 03) adds a soft
  radial gradient of the scene's dark behind its copy (`.call-backdrop`), fading out before its box's edge so it
  reads as shade, not a card, with brighter, medium-weight body text. Contact's people are plain columns under a
  rule. A haze under the header replaces a header bar; it runs 3rem under the header, and 1rem on a screen under
  30rem tall. The page's `main` clips its sides, so text scaled as it recedes never widens a phone's page.
- **Layout.** The hero is the bronze logo alone, large, with the temple centred below it on every screen: the
  logo is centred 38% of the way down a wide screen and a third of the way down a portrait one
  (`HERO_LOGO_CENTRE`; the hero shot looks up, a portrait screen less), and on a wide screen it is no wider than
  130svh, so a phone on its side keeps it under the header. Under the temple, a scroll cue with no
  text (a hairline with a grain of gold sand running down it, over a chevron) links to About. All of it sits
  straight on the night scene with no glow. Its slot
  (`.hero-logo-slot` in globals.css) is shared with the preloader, whose logo stays on as the hero's. Chapter titles run
  up to 64px (a step smaller on screens under 820px tall). The prizes stand as a podium on wide screens: first
  place in the middle, wider and taller. The footer ends on the wordmark at the page's width, in outline, cut by
  its edge; it rises over the chapter rail.
- **Line art.** Chapters open with the fraction counter (this chapter / all chapters). SVG assets downloaded from the file (the mark and
  the trophies) are in `public/brand/`.
- **The logo.** The chiselled bronze "GENZIPHER 2.0" with "Powered by Wealth OS" under it (since 2026-12-13) is in
  `public/brand/` in two cuts of the same artwork, as AVIF (WebP fallback), served through `<picture>` with
  `srcset` and `sizes` (`LogoPicture`): the full lockup (`genzipher-logo-*`, 2334×597 trimmed, at 480, 800, 1200
  and 1600 px wide) for the hero and the preloader, and the name alone (`genzipher-name-*`, its top 392 rows, at
  320, 480 and 640 px) for the header and the footer, where the sponsor line would be too small to read. To change
  it, trim the transparent margin of the new PNG, cut the name at the empty band above the sponsor line, and
  re-encode both at the same widths (AVIF quality 60; WebP quality 82, alpha quality 90). If the lockup's
  proportions change, update `aspect-ratio` and the half-height factor (0.1279) in globals.css, `LOGO_ASPECT`, and
  the cuts' sizes in `LogoPicture`; path.test checks the temple's masts still clear the logo.
- **Components.** The plaque and oval calls to action, the nav link, the timeline item states (done, current,
  upcoming), the prize card and the logo all follow the file.

## How it's built

Next.js 16 (App Router, statically prerendered) · TypeScript · Tailwind CSS 4 · React Three Fiber · GSAP +
ScrollTrigger · Lenis · bun.

| Area | Where | Notes |
| --- | --- | --- |
| Sections | `src/components/sections/` | Server components; small client islands for motion |
| Page chrome | `src/components/layout/` | Header with mobile menu, chapter rail, footer |
| UI components | `src/components/ui/` | `Chapter`, `SectionHeading`, `Fraction`, `Cta` (plaque and oval), `DecodeText`, `RegisterCta` |
| 3D world | `src/components/scene/` | One fixed canvas behind the page, loaded after first paint |
| Scroll to camera | `src/lib/journey.ts`, `scene/CameraRig.tsx` | Each chapter composes a camera shot (`CHAPTER_SHOTS`); progress is linear between anchors |
| Text with the camera | `src/lib/stage.ts` | Depth and light, written as CSS variables every frame |
| Quality tiers | `src/lib/quality.ts` | `high` or `low`, picked from device hints; `off` only without WebGL |

The camera technique follows [Kage](https://github.com/MengTo/kage): a spline through composed shots, a scroll
position mapped to section centres, and a frame-time resolution governor. Kage has no reuse licence, so no code
or art is taken from it. The temple, pyramids, sphinxes, statues and reliefs are all generated in code at
runtime, and the page downloads no models. Four photographed material sets from Poly Haven (CC0; see
[`public/textures/LICENSE.md`](public/textures/LICENSE.md)) give the sand, the sandstone, the statues' granite and
the carved tablets their grain. Each set is a colour map and a height map in AVIF, at 2048 px for the high tier
(1.6 MB for all four) and 1024 px for the low tier (0.43 MB); `scripts/textures.ts` encodes them. The painted
courses, reliefs and carvings are drawn over them on canvases at runtime. The other images are the hero's bronze
logo and the design system's mark and prize trophies, in `public/brand/`.

### Performance

Measured 2026-12-08 on the production build (`next start`) in Playwright's headless Chromium, rendering through
ANGLE on an Intel UHD (Tiger Lake) integrated GPU, on a machine with 3.5 GB of RAM, at 1× density. The phone runs
emulate a 390×844 touch screen with the CPU slowed fourfold, standing in for a mid-range Android phone; the
desktop runs are at full speed. Load times are medians of three runs, timed from the HTML's first byte.

| Transferred (whole page, as served) | Desktop, high tier (1440×900) | Phone, low tier (390×844) |
| --- | --- | --- |
| HTML (compressed) | 28 KB | 28 KB |
| JavaScript (all of it, the 3D world included) | 513 KB | 513 KB |
| Fonts and CSS | 128 KB | 128 KB |
| Texture photos (AVIF) | 1.70 MB | 0.46 MB |
| **Total, without the HTML** | **2.35 MB** | **1.10 MB** |

| Load | Desktop, high tier | Phone, low tier, 4× slower CPU |
| --- | --- | --- |
| The opening view's first frame | 2.7 s | 3.7 s |
| Everything behind the hero built | 4.7 s | 5.6 s |
| The preloader lets go (since 2026-12-10: after everything) | 6.2 s | 7.7 s |
| Longest task under the preloader | 116 ms | 259 ms |
| Longest task after the reveal | 93–105 ms | 73 ms |
| Triangles in the opening view | 539k | 182k |

Before this work, at the same slowdown, the phone's first world frame came 13.6 s after the first byte. The
preloader's 12 s cap fired first, so the dark-blue poster showed before the temple faded in. That run was in
Helium, whose bundled uBlock Origin also took CPU during the load, so the two are not a like-for-like comparison.
Since 2026-12-10 the preloader covers the whole world's build, not only the opening view, and there is no fallback
poster. Its row above is a single run that day in page time (from navigation start, not the first byte), on this
machine with another browser open: the opening frame came at 3.6 s and 5.1 s, everything was built at 5.9 s and
7.3 s, and the logo's sand blew away at 60 fps on the desktop and 57 fps on the throttled phone.

The longest task under the preloader is the opening view's texture upload. After the reveal the phone stays under
100 ms. On the desktop the moonbeams' first frame waits about 100 ms in three runs of four on a synchronous GPU
query queued behind the doors' uploads, so a fast desktop may see one short hitch about a second after the reveal.
Scrolling frame times were last measured on 2026-12-04, before this work: a median of 16.7 ms (60 fps) on both
tiers, and a 90th percentile of 50 ms on the desktop and 16.7 ms on the phone. Re-measure them, and everything
above, on a real phone before launch.

How it stays light:

- There are no model downloads, and the only photos are the four texture sets above, at a size picked by tier.
  The rest of every texture is painted on a canvas at runtime, as many stages per frame as a time budget allows
  (40 ms under the preloader, 8 ms after). The 3D chunk and the photos are requested as soon as the page's
  scripts run, with the tier guessed from the device's hints.
- Hero first: the opening view is built first (sky, desert and sphinxes, temple, avenue stelae as bare stone,
  torches, dust); shaders compile in parallel and textures upload within the budget. After its first frame,
  everything else (the avenue carvings, doors, hall, Anubis, prize chamber, partners' monument) builds one item at a
  time, the stop nearest the visitor first (`src/components/scene/queue.ts`); each part mounts hidden and shows
  only once its shaders are compiled and its textures uploaded. All of it builds under the preloader, which draws
  the world only one frame in ten meanwhile, so the build has the main thread.
- The preloader (`src/components/layout/Preloader.tsx`, `sand.ts`) is a plain umber field with the bronze logo
  exactly where the hero sets it: a dark, empty mould at first, filling with sand as each load step lands (fonts,
  photos, painted textures, the sphinx, the opening view's first frame, then the rest of the world; weighted in
  `src/lib/loading.ts`). Gusts of sand blow in from every side of the screen and pack the letters from the word's
  ends and edges inward, in clumps, then the sponsor line under it; while a step takes long the sand still creeps on, so the wait never looks
  stuck. Once everything is in, the sand tops the logo up and its grain settles into the bronze as the field fades
  off the live temple: the logo stays, as the hero's. If the page opened scrolled down, away from the hero, the
  logo blows away to the right as sand instead. Safety nets: after 20 s the opening view's first frame is enough
  (the rest keeps building behind the page), and after 45 s it lets go whatever is in. With reduced motion the
  sand appears in place, with no grains in flight. If the sand's canvas fails, the preloader simply fades. Without
  JS it never shows.
- No fallback poster: the world always loads. A browser without WebGL keeps a plain night field, and if the GPU
  drops the context the world rebuilds on a fresh one (up to three times).
- Carved copy (the page text a stone carries) stays visible as plain text until its carving is on the stone
  and legible (`data-legible="true"`), then fades out; no-JS, reduced motion and a browser without WebGL read it
  as before. A door that has sunk frees its carving and marks its copy `data-freed`: the copy stays hidden, not left
  where the door stood, until walking back paints the carving again.
- There is no post-processing. Torches share a small pool of point lights (two on the low tier, three on the
  high). A light goes to the lit lamps nearest and ahead of the camera, a gate that has just caught fire first, and
  it stays with its lamp until it has faded out, so light always comes from a lamp. High-tier shadows come from
  one shadow map that re-renders only while the light moves.
- The visitor's lamp is a light that exists only in the stone shaders. Inside the temple, it sits just in front
  of the surface under the pointer, or under the centre of the view on touch screens. It casts no shadow and needs
  no extra three.js light.
- In the corridor, each milestone's door is a camera waypoint where the camera holds while the visitor reads it.
  Every milestone takes the same 95vh of scroll, whatever its copy's length, so the doors come at an even pace;
  its stop holds the camera for 0.56 of the view's height, half to read the door and half to watch it sink.
  Door N's lamps ignite, with a short flare, halfway along the walk from door N−1 (`gateLit`), as that door
  falls, and the corridor has no other light. When holds would overlap, `fitHolds` shrinks them so the camera
  still travels between doors.
- The camera looks along a spline through each shot's heading (yaw unwrapped the short way, and pitch), so
  between two shots it turns only by the angle between them, never back and forth. Resizing the window keeps the
  camera's progress and scrolls to where it now lies, so the visitor stays in their chapter.
- The camera path has three pass-through points no chapter stops at: the pylon, the hall entrance and the line-up
  on the east door. In the hall the light falls through the oculus onto Anubis, recumbent as a
  jackal on his gilded shrine chest; the format chapter's stelae flank him, and a test keeps the camera
  path clear of him. A chapter whose
  section carries extra room for the camera names its framed block with `data-chapter-anchor`, so its shot lands
  on its text.
- The sphinxes and Anubis are sculpted (`src/components/scene/sculpt.ts`): each form is a signed distance field of
  ellipsoids, round cones, rounded boxes and tori joined with smooth unions and smooth cuts, meshed by surface nets
  and pulled onto the true surface, so the lion's chest, haunches and paws, the face in the nemes and the jackal's
  long muzzle and hollowed ears flow without seams. The mesher yields every few milliseconds; `statues.ts` runs it
  a step per frame before the world mounts. The low tier sculpts with a coarser cell (`Quality.sculpt`): about
  7.6k triangles per sphinx against 30k on the high tier.
- The seated colossi are modelled from rounded primitives: toed feet, fingers over the knees, a belted pleated
  kilt, broad collar, double crown and a throne with carved panels. The low tier turns them with half the
  segments (7k triangles each against 25k). Each prize pillar ends in a capital band under three stepped courses,
  gilt on first place's, and carries an artifact after the great funerary masks (`scene/artifacts.ts`), all in black
  and gold: the boy king's gold mask for first place (a slender face; nemes in gold and black glass bands, inlaid
  quartz and obsidian eyes under black glass brows and kohl lines, pierced ears, braided beard, vulture and cobra on
  the brow), a jackal mask of Anubis for second (black, gilt ear hollows, gold-rimmed calcite eyes, a striped
  headcloth) and a crocodile mask of Sobek for third (scaled black bronze hide, gold teeth, gold eyes with slit
  pupils, a strand wig, ram's horns, sun disk and plumes). Each wears a broad collar of black and gold beads with
  falcon-headed terminals and a row of pendants. They are signed distance sculpts
  like the statues, in pieces: a body at a 6.8 mm cell, the faces and gold work at 3 mm, each piece meshed with
  occlusion measured from the field (the others included) and shared vertices. Their materials (`scene/relics.ts`)
  draw in the artifact's own space what the mesh can't hold: the stripes and strands as glass inlaid in gold, the
  collar's rows of beads, the braid, hammer marks, fur, scales and gold flecks in the black glass, with a painted chamber for
  the gold to mirror. About 0.25M triangles each on the high tier, a quarter of that on the low, sculpted after the
  reveal before the chamber is reached. They sway to and fro, facing the hall; the desert's fallen blocks are
  rounded and weathered. Painted textures dress the statues: weathered,
  bedded statue stone, the striped cloth, and for Anubis dark polished stone. Each obelisk is one stone with a
  cartouche and a column of signs down every face. All carry bump maps on the high tier.
- The page's text moves on the camera's clock (`src/lib/stage.ts`, run from the same ticker). Each `data-depth`
  block rises out of the haze as it enters and leaves larger and softer as it passes, with a depth-of-field blur
  on the high tier only. The scene's light (moon, torches, sunrise) tints the text's glow, the veil and the header's haze. All of it
  is CSS variables: React does not re-render while you scroll.
- Without JS, with reduced motion, in print, on keyboard focus and in very tall renderers (crawlers), every block
  is plainly visible.
- A governor lowers the resolution when frames run long. On the low tier, ambient motion drops to 30 fps once
  the camera settles.
- With `prefers-reduced-motion` set, smooth scroll is off, the camera cuts between shots behind a short fade and
  all text shows without animation.

Known issues:

- The low tier draws more than its 100k-triangle budget outside the temple: 182k at the hero, 121k to 179k at the
  avenue stelae and the pylon, against 63k to 102k inside. Most of the rest is the temple's interior, drawn behind
  the pylon while the camera is still outside. Culling it by zone would close the gap.
- On a short landscape phone (844×390), the avenue stelae and the two round stelae are carved smaller than the
  7 px x-height rule (`SHORT_FALLBACK`); their text stays on the stone regardless.
- Review runs in Helium reload the page once, 12 to 26 s in. Helium bundles uBlock Origin, which on a fresh
  profile compiles its filter lists and then reloads the tabs it opened before it was ready; the page itself
  never reloads. The review scripts use Playwright's headless Chromium for this reason.

### Review helpers

- `?shot=N` opens the page at chapter N's composed shot (fractions such as `?shot=2.5` work).
- The share image (`src/app/opengraph-image.jpg`, copied to `twitter-image.jpg`) is a 1200×630 frame of the hero.
  Re-capture it if the hero changes. Outside Vercel, set `SITE_URL` so its link is absolute.
- `?quality=high|low` forces a tier. The world always loads; only a browser without WebGL goes without it.
- `bun scripts/review-walk.ts <url> --size 390x844 --quality low --mobile [--cpu 4] [--no-shots] [--only door]`
  walks every stop (chapters at the page's own anchors, doors, rounds, pillars) in one browser and writes a
  screenshot per stop and `report.json`: the load timeline, the `gz:*` performance marks, long tasks and transfer
  sizes, all timed from the HTML's first byte, the browser used and how many times the page reloaded. At each stop
  it records the veil's strength, which carvings are on the stone and legible, the nav's, rail's and door
  counter's current chapter, and the triangles drawn. `--cpu 4` slows the CPU fourfold, standing in for a
  mid-range phone.
- `bun scripts/review-shots.ts <url>` captures every chapter at eight viewports (`--chapters 1,4` for some);
  `--resize` resizes the window live on each chapter.
- Both scripts drive Playwright's headless Chromium when it is installed, Helium otherwise
  (`scripts/review-browser.ts`); `GZ_BROWSER` overrides it. Run one at a time: this machine allows one browser.
- `?debug` exposes `window.__gzRenderer`, `__gzScene`, `__gzCamera` and `__gzJourney` (the chapter anchors) for
  draw-call, triangle and memory stats, in production builds too. In development they are always exposed.

## Credits

- Aerial perspective (haze, forward scattering, low mist), the sun's air-mass colour and the turbulent fire
  shader are adapted from [Athenaion](https://github.com/Leonxlnx/athenaion) by Leon Lin (MIT); see
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Fonts: Cagliostro, Cabin and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet". It is a
  transliteration aid, not a translation.
