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

## How it's built

Next.js 16 (App Router, statically prerendered) · TypeScript · Tailwind CSS 4 · React Three Fiber · GSAP +
ScrollTrigger · Lenis · bun.

| Area | Where | Notes |
| --- | --- | --- |
| Sections | `src/components/sections/` | Server components; small client islands for motion |
| Page chrome | `src/components/layout/` | Header with mobile menu, chapter rail, footer |
| UI components | `src/components/ui/` | `Chapter`, `SectionHeading`, `DecodeText`, `CartoucheLink`, `RegisterCta` |
| 3D world | `src/components/scene/` | One fixed canvas behind the page, loaded after first paint |
| Scroll to camera | `src/lib/journey.ts`, `scene/CameraRig.tsx` | Each chapter composes a camera shot (`CHAPTER_SHOTS`); progress is linear between anchors |
| Text with the camera | `src/lib/stage.ts`, `layout/StageVeil.tsx` | Depth, light and the veil, written as CSS variables every frame |
| Quality tiers | `src/lib/quality.ts` | `high`, `low`, `off`, picked from device hints |

The camera technique follows [Kage](https://github.com/MengTo/kage): a spline through composed shots, a scroll
position mapped to section centres, and a frame-time resolution governor. Kage has no reuse licence, so no code
or art is taken from it. The temple, pyramids, sphinxes, textures and reliefs are all generated in code at
runtime. The page downloads no models or images.

### Performance

Measured on the production build (`next start`) in headless Chromium on an Intel UHD (Tiger Lake) integrated GPU,
2026-11-25. Medians of five runs; phone runs emulate 390×844 at 3× density.

The tables below predate the 2026-11-26 change that moved the text with the camera and removed the Stats
chapter; they have not been re-measured since. After that change, first-view JavaScript is 233 KB gzipped
(724 KB raw, 9 files), inside the 300 KB phone budget.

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
- There is no post-processing. Torches share a small pool of point lights that follows the camera. High-tier
  shadows come from one shadow map that re-renders only while the light moves.
- The visitor's lamp is a light that exists only in the stone shaders. Inside the temple, it sits just in front
  of the surface under the pointer, or under the centre of the view on touch screens. It casts no shadow and needs
  no extra three.js light.
- In the corridor, each timeline gate is also a camera waypoint. The camera reaches gate N and its torches light
  at the scroll position where phase N opens on the page. That phase's details leave as the camera walks through
  the gate; the path and its lit markers stay as the trail of gates passed.
- The camera path has one more shot than the page has chapters: the hall entrance, which the camera passes
  between the last gate and the prizes.
- The page's text moves on the camera's clock (`src/lib/stage.ts`, run from the same ticker). Each `data-depth`
  block rises out of the haze as it enters and leaves larger and softer as it passes, with a depth-of-field blur
  on the high tier only. The scene's light (moon, torches, sunrise) tints headings, the veil and the stone cards.
  One fixed veil darkens the side of the view the text is on, weighted by how much of each section is on screen,
  so sections never meet in a seam. All of it is CSS variables: React does not re-render while you scroll.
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

- Fonts: Cinzel, Geist and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet". It is a
  transliteration aid, not a translation.
