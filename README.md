# GenZipher 2.0 landing page

The landing page for GenZipher 2.0, the hackathon of the CSSL GenZ Chapter of UCSC. The page is one
scroll-driven journey through the Egyptian underworld. A live 3D camera starts in the night desert, passes the
temple pylon, walks a corridor of five gates (the timeline) and reaches the Hall of Ma'at (the prizes). It
leaves through the east door at sunrise (the call to register). The page's text moves and is lit with the
camera: blocks rise out of the haze, pass the camera as it walks on, and catch the scene's light.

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

Copy, dates, prizes, sponsors and the team all live in [`src/content/site.ts`](src/content/site.ts). The comment
at the top of that file says which facts still come from the first edition and need confirming for 2.0.

- **Registration.** Set `registration.url` and `registration.status = "open"`. Every call to action switches
  from "Follow for dates" to "Register your team", and the line beside it changes with it. Set
  `registration.closesAt` to show a countdown in the hero; it says registration has closed once the time passes.
- **Dates.** Set a phase's `date` to `"2026-12-20"`. It renders as "20 Dec 2026". While every date is `null`, one
  line under the timeline says the dates are still to be announced.
- **Provisional facts.** Prizes and the team carry `confirmed: false` while they are the first edition's. Set it
  to `true` to drop the "provisional" note.
- **Sponsors.** Add `{ name, url }` to a tier's `sponsors` list and lower its `openSlots`.
- **Before you enter.** `finale.essentials` lists what a team needs at the moment it decides; a `null` value
  renders as "To be announced".
- **New hieroglyphs.** The glyph font is subset to the signs the site uses. After adding a sign anywhere in
  `src/`, run `bun run fonts`.

## Design system

The look follows the GenZipher 2.0 web design system in Figma, v0.4
([file](https://www.figma.com/design/YRQ6uIcDF8xT9uK3BkNdlp)), in its Dark mode because the page sits over the
night scene. Its semantic tokens live in `src/app/globals.css` under their Figma names (`--gz-bg-canvas`,
`--gz-text-brand`, `--gz-line-art-strong` and so on), and Tailwind colour names point at them (`text-primary`,
`text-secondary`, `text-intent`, `bg-accent`, `border-line`).

- **Type.** Cagliostro for display, headings, numbers and the header and footer wordmark; Cabin for body, labels
  and the accent word (`.label` is the Overline style, `.label-micro` the Label/Micro style); Geist Mono for code
  only. The 3D gate plates use Cagliostro too.
- **Warm earth palette.** Umber canvas, cream text, bronze and sand in support.
- **Gold is intent and honour.** It marks the one action that matters on a view, the active nav link's dot, the
  current gate, the current chapter on the rail, the first-place prize and focus rings.
- **Slate is the cool note.** It survives in the paint on the statues' headcloths, the pennants and the grey night.
- **The accent word.** One word per headline is set in Cabin Italic, a touch larger: write `*word*` in a title in
  `src/content/site.ts`.
- **The veil.** Text sits on one fixed gradient veil (`src/components/layout/StageVeil.tsx`) tinted with the
  scene's light. Each chapter names the side its text is on (`veil="left"`, `right`, `center` or `bottom`), and the
  stage weights each side by how much of that chapter is on screen. Phones get one even veil. A haze under the
  header replaces a header bar. Prize and team cards add their own dark tint.
- **Layout.** The hero sets the tagline as an overline above the bronze logo, the offer as one line, and who it is
  for and who runs it as two labelled facts, straight on the night scene with no veil or glow, and a cue under the
  temple that scrolling walks you in. On wide screens the logo stops short of the temple. Chapter titles run
  up to 64px (a step smaller on screens under 820px tall). The prizes stand as a podium on wide screens: first
  place in the middle, wider and taller. The footer ends on the wordmark at the page's width, in outline, cut by
  its edge; it rises over the chapter rail.
- **Line art.** Chapters open with the fraction counter (01 / 06). SVG assets downloaded from the file (the mark and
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
or art is taken from it. The temple, pyramids, sphinxes, textures and reliefs are all generated in code at
runtime. The page downloads no models or photos; its only images are the hero's bronze logo and the design
system's mark and three prize trophies, all in `public/brand/`.

### Performance

Measured on the production build (`next start`) in headless Chromium on an Intel UHD (Tiger Lake) integrated GPU,
2026-11-25. Medians of five runs; phone runs emulate 390×844 at 3× density.

The tables below predate the 2026-11-26 change that moved the text with the camera and removed the Stats
chapter; they have not been re-measured since. As of 2026-12-02 (design system v0.4, the gradient veil,
sculpted sphinxes and Anubis), the JavaScript a phone loads before the 3D world is 201 KB gzipped, inside the
300 KB phone budget, and the 3D world's chunk is 272 KB gzipped (each response gzipped at level 6). The longest
main-thread task while the world loads is about 230 ms on the high tier and 170 ms on the low tier, against
200 ms and 150 ms before the statues were sculpted (desktop Chromium, production build). The hero's logo image
(27–71 KB, see The logo above) is now its largest paint, at about 1 s on a local production server. Other timings
have not been re-measured.

| Payload (whole site, 16 requests) | Raw | gzip | brotli |
| --- | --- | --- | --- |
| Before the 3D world (HTML, CSS, JS, 4 fonts, icon) | 870 KB | 309 KB | 275 KB |
| 3D world (three.js + scene, loaded after first paint) | 975 KB | 260 KB | 214 KB |
| **Total** | **1.85 MB** | **570 KB** | **489 KB** |

| Load | Desktop, high tier | Phone, low tier |
| --- | --- | --- |
| First contentful paint | 0.48 s | 0.50 s |
| Largest contentful paint | 1.15 s | 1.09 s |
| Layout shift (CLS) | 0 | 0 |
| 3D world on screen | 3.7 s | 3.9 s |
| Longest main-thread task | 175 ms | 135 ms |
| Total blocking time (all after first paint) | 0.5 s | 0.17 s |

Scrolling the whole page: about 48 fps on the high tier and 52 fps on the low tier at 1440×900 (median frame
16.7 ms; clean runs, the test machine has 3.5 GB of RAM and some runs stall on swap). A frame costs 15–47 draw
calls.

How it stays light:

- There are no model or image downloads. Every texture is painted on a canvas at runtime, a few stages per
  frame. Shaders compile in parallel, textures upload one per frame and the scene mounts one part per frame.
- There is no post-processing. Torches share a small pool of point lights (two on the low tier, three on the
  high). A light goes to the lit lamps nearest and ahead of the camera, a gate that has just caught fire first, and
  it stays with its lamp until it has faded out, so light always comes from a lamp. High-tier shadows come from
  one shadow map that re-renders only while the light moves.
- The visitor's lamp is a light that exists only in the stone shaders. Inside the temple, it sits just in front
  of the surface under the pointer, or under the centre of the view on touch screens. It casts no shadow and needs
  no extra three.js light.
- In the corridor, each timeline gate is also a camera waypoint. Gate N's lamps ignite, with a short flare, at
  the scroll position where phase N opens on the page (both read `journey.gateShots`), and the corridor has no other
  light. That phase's details leave as the camera walks through the gate; the path and its lit markers stay as the
  trail of gates passed.
- The camera path has three pass-through points no chapter stops at: the pylon, the hall entrance and the line-up
  on the east door. In the Hall of Ma'at the light falls through the oculus onto Anubis, recumbent as a
  jackal on his gilded shrine chest; the prizes and the patrons chapters frame him, and a test keeps the camera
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
- In development, `window.__gzRenderer` exposes the WebGL renderer for draw-call and memory stats.

## Credits

- Aerial perspective (haze, forward scattering, low mist), the sun's air-mass colour and the turbulent fire
  shader are adapted from [Athenaion](https://github.com/Leonxlnx/athenaion) by Leon Lin (MIT); see
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Fonts: Cagliostro, Cabin and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet". It is a
  transliteration aid, not a translation.
