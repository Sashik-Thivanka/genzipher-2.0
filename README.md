# GenZipher 2.0 landing page

The landing page for GenZipher 2.0, the inter-university hackathon of the CSSL GenZ Chapter of UCSC. The page is
one scroll-driven walk through an Egyptian temple. A live 3D camera starts in the night desert and passes two
stone tablets on the avenue, which carry the About and CSSL GenZ copy. It stops at the pylon for the call to
register, then walks a corridor of six sealed doors, one per milestone, and each door crumbles to sand as the
visitor walks on. It reads the two rounds on stelae beside Anubis and reaches the prize chamber, where three
pillars carry the prizes. It leaves through the east door at dawn onto broken partner tablets half sunk in the
sand. The page's text moves and is lit with the camera, and much of it is carved into the stone itself.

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
- **Countdown.** `countdown.label` and `countdown.target` (ISO, with the `+05:30` Sri Lanka offset). When it runs
  out, change both to the next row of the content file's countdown table.
- **Delegate Pack.** On 23 Dec 2026 at 18:00 set `hero.delegatePack.live = true` and its `url`.
- **Milestones.** `journey.milestones` holds the six milestones in order, each with `at` (ISO start, used to
  pick the next milestone), the `when` line shown and carved verbatim, and its copy. Each milestone is one door
  in the corridor; adding or removing one needs a door in `src/components/scene/layout.ts` as well.
- **Prizes.** `prizes.items`, one per pillar: placement, title and prize line.
- **Partners.** Add `{ name, url }` to a category's `partners` as each is revealed. A category with a `reveal`
  line shows it until then; one with neither shows "To be revealed".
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
| 3 | Register (`call`) | Before the pylon | — (countdown and button on the page) |
| 4 | Journey (`journey`) | The corridor of doors | Each milestone on its door |
| 5 | Format (`format`) | Two stelae flanking Anubis | Initial round and final round |
| 6 | Prizes (`prizes`) | The prize chamber | One prize per pillar |
| 7 | Partners (`partners`) | Outside the east door at dawn | One category per broken tablet |
| 8 | FAQ (`faq`) | Dawn | — |
| 9 | Contact (`contact`) | Dawn | — |

`?shot=N` opens the page at chapter N's shot.

### Carved text

Where a chapter's copy is carved (`src/components/scene/carve/`), the stone carries it and the page keeps an
HTML copy (`CarvedCopy`, `data-carved="<surface id>"`). The HTML copy stays in the layout, in the accessibility
tree and in search, and turns transparent only while the live world is on screen. It reads as normal text with
reduced motion, without WebGL or the 3D world, and when the carving fonts fail (`data-carving="off"`).

- `carve/surfaces.ts` lists every carved face: where it stands, which way it faces, its size per layout class
  (wide, phone, short landscape) and the copy on it. Geometry components place their stone from it.
- `carve/legibility.test.ts` projects every face from the camera spot where it is read and fails if the carved
  x-height falls under 7 px at any of the eight review viewports. Only on a landscape phone (844×390) may the
  faces in its `SHORT_FALLBACK` list fall short. Wherever a carving is too small to read at runtime, `CarvedFace`
  marks its copy `data-legible="false"` and the HTML copy shows on a dark backdrop over the bare stone.
- Doors crumble as the visitor walks on (`scene/sand/crumble.ts`). The carving, then the slab, erodes top down
  along one frayed front, and the stone just ahead of it loosens into paler sand. The slab's shader and the
  grains share that front (`erodeAt`), so each grain leaves the moment its stone erodes. Grains peel toward the
  camera, lift, and swirl in a curl-noise flow, then fade as they land, where a heap grows. A door starts going as
  soon as the camera leaves its reading spot and is gone 1 m short of the doorway. A door's carving glows with
  its lamps. Separators (`|`) are dropped where a carved line breaks beside them.

## Design system

The look follows the GenZipher 2.0 web design system in Figma, v0.4
([file](https://www.figma.com/design/YRQ6uIcDF8xT9uK3BkNdlp)), in its Dark mode because the page sits over the
night scene. Its semantic tokens live in `src/app/globals.css` under their Figma names (`--gz-bg-canvas`,
`--gz-text-brand`, `--gz-line-art-strong` and so on), and Tailwind colour names point at them (`text-primary`,
`text-secondary`, `text-intent`, `bg-accent`, `border-line`).

- **Type.** Cagliostro for display, headings, numbers and the header and footer wordmark; Cabin for body, labels
  and the accent word (`.label` is the Overline style, `.label-micro` the Label/Micro style); Geist Mono for code
  only. The carvings use the same two faces.
- **Warm earth palette.** Umber canvas, cream text, bronze and sand in support.
- **Gold is intent and honour.** It marks the one action that matters on a view, the active nav link's dot, the
  current gate, the current chapter on the rail, the first-place prize and focus rings.
- **Slate is the cool note.** It survives in the paint on the statues' headcloths, the pennants and the grey night.
- **The accent word.** One word per headline is set in Cabin Italic, a touch larger: write `*word*` in a title in
  `src/content/site.ts`.
- **The veil.** Text sits on one fixed gradient veil (`src/components/layout/StageVeil.tsx`) tinted with the
  scene's light. Each chapter names the side its text is on (`veil="left"`, `right`, `center` or `bottom`), and the
  stage weights each side by how much of that chapter's page text is on screen; copy carved into the stone
  doesn't count, since a veil over it would only dim the carving. Phones get one even veil. A haze under the
  header replaces a header bar. Prize and team cards add their own dark tint.
- **Layout.** The hero sets the tagline as an overline above the bronze logo, the offer as one line, and who it is
  for and who runs it as two labelled facts, straight on the night scene with no veil or glow, and a cue under the
  temple that scrolling walks you in. On wide screens the logo stops short of the temple. Chapter titles run
  up to 64px (a step smaller on screens under 820px tall). The prizes stand as a podium on wide screens: first
  place in the middle, wider and taller. The footer ends on the wordmark at the page's width, in outline, cut by
  its edge; it rises over the chapter rail.
- **Line art.** Chapters open with the fraction counter (this chapter / all chapters). SVG assets downloaded from the file (the mark and
  the trophies) are in `public/brand/`.
- **The logo.** The hero's chiselled bronze "GENZIPHER 2.0" is in `public/brand/` as AVIF (WebP fallback) at 480,
  800, 1200 and 1600 px wide, served through `<picture>` with `srcset` and `sizes`: 27 KB on a desktop screen,
  49 KB on a 3× phone, 71 KB on a 2× desktop. To change it, trim the transparent margin of the new PNG and
  re-encode it at the same widths (AVIF quality 60; WebP quality 82, alpha quality 90).
- **Components.** The plaque and oval calls to action, the nav link, the timeline item states (done, current,
  upcoming), the prize card, the countdown unit and the logo all follow the file.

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
| Quality tiers | `src/lib/quality.ts` | `high`, `low`, `off`, picked from device hints |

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

Measured 2026-12-04 on the production build (`next start`) in headless Chromium on an Intel UHD (Tiger Lake)
integrated GPU, on a machine with 3.5 GB of RAM. The phone runs emulate 390×844 at 3× density.

| Transferred (whole page, as served) | Desktop, high tier (1440×900) | Phone, low tier (390×844) |
| --- | --- | --- |
| HTML | 29 KB | 29 KB |
| JavaScript (all of it, the 3D world included) | 497 KB | 497 KB |
| Fonts and CSS | 124 KB | 33 KB |
| Texture photos (AVIF) | 1.67 MB | 0.44 MB |
| **Total** | **2.26 MB** | **0.97 MB** |

| Run | Desktop, high tier | Phone, low tier |
| --- | --- | --- |
| Scrolling the whole page, median frame | 16.7 ms (60 fps) | 16.7 ms (60 fps) |
| Scrolling, 90th percentile frame | 50 ms | 16.7 ms |
| Longest main-thread task while the world loads | 0.2–4.6 s | 0.4–1.0 s |

The longest task falls between the last part of the world mounting and its first frame, while the preloader is
still up. On this machine it varies tenfold between runs and the profile is mostly garbage collection; quartering
the crumble grains did not change it measurably. The budget is 250 ms: re-measure on a real phone before launch.
Payload and frame times were steady across runs. First paint, largest paint and layout shift were last measured
before the 2.0 content (0.5 s, about 1.1 s and 0 on both tiers) and have not been re-measured.

How it stays light:

- There are no model downloads, and the only photos are the four texture sets above, at a size picked by tier.
  The rest of every texture is painted on a canvas at runtime, as many stages per frame as a time budget allows
  (40 ms under the preloader, 8 ms after). The 3D chunk and the photos are requested as soon as the page's
  scripts run, with the tier guessed from the device's hints.
- Hero first: under the preloader only the opening view is built (sky, desert and sphinxes, temple, avenue
  stelae as bare stone, torches, dust); shaders compile in parallel and textures upload within the budget, and
  the preloader lets go on its first frame. Everything else (the avenue carvings, doors, hall, Anubis, prize
  chamber, broken tablets) builds after, one item at a time, the stop nearest the visitor first
  (`src/components/scene/queue.ts`); each part mounts hidden and shows only once its shaders are compiled and its
  textures uploaded. Until a stop's carving lands, its page copy shows instead.
- The preloader (`src/components/layout/Preloader.tsx`) is a cartouche spelling GENZIPHER in hieroglyphs. Each
  sign turns into its letter as a load step finishes (fonts, photos, painted textures, the sphinx, the opening
  view's first frame). While a
  step takes long, a sign still turns every 1.2 s (never the last), so the wait never looks stuck. The cartouche
  crumbles away once all are done, or after 20 s as a safety net, whichever comes first. The world starts
  loading at once beneath it, and a world ready in time appears without a fade, so the crumble reveals the live
  scene.
- Carved copy (the page text a stone carries) stays visible on a dark backdrop until its carving is on the stone
  and legible (`data-legible="true"`), then fades out; no-JS, reduced motion and the `off` tier read it as before.
  Each glyph is set by its measured ink (`src/lib/ink.ts`): signs are centred and as tall as the capitals, never
  wider than their cell. Without JS it never shows.
- There is no post-processing. Torches share a small pool of point lights (two on the low tier, three on the
  high). A light goes to the lit lamps nearest and ahead of the camera, a gate that has just caught fire first, and
  it stays with its lamp until it has faded out, so light always comes from a lamp. High-tier shadows come from
  one shadow map that re-renders only while the light moves.
- The visitor's lamp is a light that exists only in the stone shaders. Inside the temple, it sits just in front
  of the surface under the pointer, or under the centre of the view on touch screens. It casts no shadow and needs
  no extra three.js light.
- In the corridor, each milestone's door is a camera waypoint where the camera holds while the visitor reads it.
  Every milestone takes the same 85vh of scroll, whatever its copy's length, so the doors come at an even pace.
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
  10k triangles per sphinx against 30k on the high tier.
- The seated colossi are modelled from rounded primitives: toed feet, fingers over the knees, a belted pleated
  kilt, broad collar, double crown and a throne with carved panels. Painted textures dress the statues: weathered,
  bedded statue stone, the striped cloth, and for Anubis dark polished stone. Each obelisk is one stone with a
  cartouche and a column of signs down every face. All carry bump maps on the high tier.
- The page's text moves on the camera's clock (`src/lib/stage.ts`, run from the same ticker). Each `data-depth`
  block rises out of the haze as it enters and leaves larger and softer as it passes, with a depth-of-field blur
  on the high tier only. The scene's light (moon, torches, sunrise) tints headings and the veil. All of it
  is CSS variables: React does not re-render while you scroll.
- Without JS, with reduced motion, in print, on keyboard focus and in very tall renderers (crawlers), every block
  is plainly visible.
- A governor lowers the resolution when frames run long. On the low tier, ambient motion drops to 30 fps once
  the camera settles.
- With `prefers-reduced-motion` set, smooth scroll is off, the camera cuts between shots behind a short fade and
  all text shows without animation.

Known issue: in headless Chromium with 3× device-pixel-ratio emulation, the page reloads once, a few seconds after
load. It doesn't happen at 1×. The cause is not yet found, and it has not been checked on a real phone.

### Review helpers

- `?shot=N` opens the page at chapter N's composed shot (fractions such as `?shot=2.5` work).
- The share image (`src/app/opengraph-image.jpg`, copied to `twitter-image.jpg`) is a 1200×630 frame of the hero.
  Re-capture it if the hero changes. Outside Vercel, set `SITE_URL` so its link is absolute.
- `?quality=high|low|off` forces a tier.
- `bun scripts/review-walk.ts <url> --size 390x844 --quality low --mobile [--cpu 4] [--no-shots] [--only door]`
  walks every stop (chapters, doors, rounds, pillars) in one browser and writes a screenshot per stop and
  `report.json`: the load timeline, the `gz:*` performance marks, long tasks and transfer sizes, all timed from
  the HTML's first byte. `--cpu 4` slows the CPU fourfold, standing in for a mid-range phone.
- `bun scripts/review-shots.ts <url>` captures every chapter at eight viewports (`--chapters 1,4` for some);
  `--resize` resizes the window live on each chapter.
- In development, `window.__gzRenderer` exposes the WebGL renderer for draw-call and memory stats.

## Credits

- Aerial perspective (haze, forward scattering, low mist), the sun's air-mass colour and the turbulent fire
  shader are adapted from [Athenaion](https://github.com/Leonxlnx/athenaion) by Leon Lin (MIT); see
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Fonts: Cagliostro, Cabin and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet". It is a
  transliteration aid, not a translation.
