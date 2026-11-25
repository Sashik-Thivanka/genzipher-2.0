# GenZipher 2.0 — landing page

The landing page for GenZipher 2.0, the hackathon of the CSSL GenZ Chapter of UCSC. The page is one
scroll-driven journey through the Egyptian underworld. A live 3D camera starts in the night desert, passes the
temple pylon, walks a corridor of five gates (the timeline) and reaches the Hall of Ma'at (the prizes). It
leaves through the east door at sunrise (the call to register).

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

- **Registration:** set `registration.url` and `registration.status = "open"`. Every call to action switches
  from "Get notified" to "Register your team". Set `registration.closesAt` to show a countdown in the hero.
- **Dates:** set a phase's `date` to `"2026-12-20"`. It renders as "20 Dec 2026"; `null` renders as "Date TBA".
- **Sponsors:** add `{ name, url }` to a tier's `sponsors` list. Empty tiers show open slots.
- **New hieroglyphs:** the glyph font is subset to the signs the site uses. After adding a sign anywhere in
  `src/`, run `bun run fonts`.

## How it's built

Next.js 16 (App Router, statically prerendered) · TypeScript · Tailwind CSS 4 · React Three Fiber · GSAP +
ScrollTrigger · Lenis · bun.

| Area | Where | Notes |
| --- | --- | --- |
| Sections | `src/components/sections/` | Server components; small client islands for motion |
| Page chrome | `src/components/layout/` | Header with mobile menu, chapter rail, footer |
| UI primitives | `src/components/ui/` | `Chapter` (section + reveal), `DecodeText`, `CartoucheLink`, `RegisterCta` |
| 3D world | `src/components/scene/` | One fixed canvas behind the page, loaded after first paint |
| Scroll → camera | `src/lib/journey.ts`, `scene/CameraRig.tsx` | Each section is a camera shot; progress is linear between shot anchors |
| Quality tiers | `src/lib/quality.ts` | `high`, `low`, `off`, picked from device hints |

The camera technique follows [Kage](https://github.com/MengTo/kage): a spline through composed shots, a scroll
position mapped to section centres, and a frame-time resolution governor. Kage has no reuse licence, so no code
or art is taken from it. The temple, pyramids, sphinxes, textures and reliefs are all generated in code at
runtime. The page downloads no models or images.

### Performance

Measured on the production build (`next start`) in headless Chromium on an Intel UHD (Tiger Lake) integrated GPU,
2026-11-25. Medians of five runs; phone runs emulate 390×844 at 3× density.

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

- There are no model or image downloads. Every texture is painted on a canvas at runtime, a few stages per frame;
  shaders compile in parallel; textures upload one per frame; the scene mounts one part per frame.
- There is no post-processing. Torches share a small pool of point lights that follows the camera. High-tier
  shadows come from one shadow map that re-renders only while the light moves.
- The visitor's lamp is a light that exists only in the stone shaders: inside the temple it floats just short of
  the surface the pointer aims at (the centre of the view on touch screens). It has no shadow and needs no extra
  three.js light.
- In the corridor, each timeline gate is also a camera waypoint. The camera reaches gate N, and its torches
  light, exactly as phase N opens on the page.
- A governor lowers the resolution when frames run long. On the low tier, ambient motion drops to 30 fps once
  the camera settles.
- `prefers-reduced-motion`: there is no smooth scroll, the camera cuts between shots behind a short fade, and all
  text is visible without animation.

Known issue: in headless Chromium with 3× device-pixel-ratio emulation, the page reloads once, a few seconds after
load. It doesn't happen at 1×. The cause is not yet found, and it has not been checked on a real phone.

### Review helpers

- `?shot=N` opens the page at chapter N's composed shot (fractions such as `?shot=2.5` work).
- `?quality=high|low|off` forces a tier.
- In development, `window.__gzRenderer` exposes the WebGL renderer for draw-call and memory stats.

## Credits

- Aerial perspective (haze, forward scattering, low mist), the sun's air-mass colour and the turbulent fire
  shader are adapted from [Athenaion](https://github.com/Leonxlnx/athenaion) by Leon Lin (MIT); see
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- Fonts: Cinzel, Geist and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet": it is a
  transliteration aid, not a translation.
