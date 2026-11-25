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

- three.js loads lazily (~250 KB gzipped) after the page is interactive. Until then, and on devices without
  WebGL, the page shows a painted SVG poster of the same scene. Initial JavaScript is ~230 KB gzipped.
- There are no real-time shadows and no post-processing. Torches share a small pool of point lights that follows
  the camera. A frame costs 15–42 draw calls and about 66k triangles on the high tier.
- Rendering runs from GSAP's ticker, right after Lenis scrolls. Shaders and textures are warmed before the first
  frame. A governor lowers the resolution when frames run long. On the low tier, ambient motion drops to 30 fps
  once the camera settles.
- `prefers-reduced-motion`: there is no smooth scroll, the camera cuts between shots behind a short fade, and all
  text is visible without animation.

On an Intel UHD (Tiger Lake) integrated GPU, a full scroll of the page averaged about 56 fps at 1440×900 on the
high tier. The phone profile (390×844, low tier, 4× CPU throttle) also averaged about 56 fps.

### Review helpers

- `?shot=N` opens the page at chapter N's composed shot (fractions such as `?shot=2.5` work).
- `?quality=high|low|off` forces a tier.
- In development, `window.__gzRenderer` exposes the WebGL renderer for draw-call and memory stats.

## Credits

- Fonts: Cinzel, Geist and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL,
  subset locally from `@fontsource`).
- Hieroglyphs are real Unicode signs. Names in cartouches use the popular uniliteral "alphabet": it is a
  transliteration aid, not a translation.
