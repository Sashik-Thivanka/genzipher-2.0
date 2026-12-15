# GenZipher 2.0 landing page

The landing page for GenZipher 2.0, the inter-university hackathon of the CSSL GenZ Chapter of UCSC. The page is
one scroll-driven walk through an Egyptian temple at night, rendered live in 3D. The camera passes two tablets on
the avenue (About, CSSL GenZ) and stops at the pylon to ask visitors to register. It then walks a corridor of six
doors, one per milestone, each sinking into the floor once read, and reads the two rounds on stelae beside Anubis.
In the prize chamber three pillars rise, each with a trophy. The walk leaves through the east door at dawn, where
the partners' logos, the FAQ and the contacts sit over the scene. Much of the copy is carved into the stone, with
the same words in the page's HTML.

## Run

```sh
bun install
bun dev          # http://localhost:3000
bun run build    # production build (static)
bun test
bun run lint
bun run typecheck
```

## Editing content

Every word on the page lives in [`src/content/site.ts`](src/content/site.ts). Change the copy there, never in a
component: the carvings read the same file, so the stone and the page always match.

- **Registration.** `registration.state` is `"soon"`, `"open"` or `"closed"`. To open registration, set it to
  `"open"` and set `registration.url` to the form, and every action button reads "Register Now". On 10 Jan 2027
  at 20:00, set it to `"closed"`.
- **Milestones.** `journey.milestones`, in order: `at` (ISO start), the `when` line shown verbatim, and the copy.
  Each milestone is a door, so adding or removing one also needs a door in `src/components/scene/layout.ts`.
- **Rounds.** `format.rounds`: each round's facts and evaluation criteria, carved on its stela.
- **Prizes.** `prizes.items`, one per pillar: placement, title, the cash amount alone, and `metal` (gold, electrum
  or copper), which is also the trophy's metal.
- **Partners.** `partners.sponsors`, in order: `{ name, logo, width, height, url? }`. `name` is the full name and the
  logo's alt text. `logo` is a white monochrome SVG in `public/partners/`, and `width` × `height` are its
  proportions. Every logo follows WealthOS's logo guide: white on a black plate, clear space on every side as deep
  as the logo is tall, at least 150px wide, and no transparency, filter or motion. WealthOS's file is its own,
  unaltered; Vitalhub's and HackSL's were traced from PNGs (HackSL's circle redrawn as a true circle).
- **Typography in the copy.** Write ordinary spaces. `tieAll` (`src/lib/typeset.ts`) adds no-break spaces so dates,
  amounts, times and "Top 10" never split, on the page or on the stone. `\n` forces a line break. `**words**` are
  set bold on the page and gilt on the stone. `*word*` in a title is the accent word (Cabin Italic).
- **FAQ and contacts.** `faq.items` and `contact.people` (name, role, optional email and phone).
- **New hieroglyphs.** The glyph font is subset to the signs in use. After adding a sign, run `bun run fonts`.

The copy comes from the content team's file, `docs/content/genzipher-2.0-website-content.md`. The page departs from
it in these ways, all at the organisers' request:

- The hero is the bronze logo alone, with no hero copy, Delegate Pack link or countdown.
- Each prize line is the amount alone, with no mention of trophies, plaques or certificates.
- Round 2 is judged without a flag score. Its pwning phase only unlocks the theme.
- The partners are WealthOS, Vitalhub Innovations Lab and HackSL, not the file's four categories.

## Chapters

| # | Chapter (`id`) | Where the camera is | What is carved |
| --- | --- | --- | --- |
| 0 | Home (`top`) | Night desert, the temple ahead | — |
| 1 | About (`about`) | First avenue tablet | The About copy |
| 2 | CSSL GenZ (`chapter`) | Second avenue tablet | The chapter copy |
| 3 | Register (`call`) | Before the pylon | — |
| 4 | Journey (`journey`) | The corridor of six doors | Each milestone on its door |
| 5 | Format (`format`) | Two stelae flanking Anubis | Each round on its stela |
| 6 | Prizes (`prizes`) | The prize chamber | Each prize on its pillar |
| 7 | Partners (`partners`) | The dawn terrace, toward the pyramids | — (logo plates) |
| 8 | FAQ (`faq`) | Dawn | — |
| 9 | Contact (`contact`) | Dawn | — |

Carved copy keeps an HTML twin (`CarvedCopy`). It stays in the accessibility tree and in search, and shows as plain
text with reduced motion, without WebGL, or if a carving would fall under 4.5:1 contrast.
`carve/legibility.test.ts` fails if any carving's x-height falls under 7 px at the eight review viewports.

## How it's built

Next.js 16 (App Router, statically prerendered), TypeScript, Tailwind CSS 4, React Three Fiber, GSAP and
ScrollTrigger, Lenis, bun.

| Area | Where |
| --- | --- |
| Content | `src/content/site.ts` |
| Sections and page chrome | `src/components/sections/`, `src/components/layout/` |
| 3D world (one fixed canvas behind the page) | `src/components/scene/` |
| Scroll to camera | `src/lib/journey.ts`, `scene/CameraRig.tsx`, shots in `scene/layout.ts` |
| Text depth and light, as CSS variables | `src/lib/stage.ts` |
| Quality tiers (`high`, `low`) | `src/lib/quality.ts` |

The world is generated in code, so the page downloads no models. The statues and trophies are signed distance
sculpts (`scene/sculpt.ts`: ellipsoids, round cones, boxes, tori and turned profiles, smoothly blended and meshed
with baked occlusion), built a few milliseconds per frame. The trophies (`scene/trophies.ts`, materials in
`scene/metals.ts`) are lidded lotus cups in each prize's metal on onyx plinths. Each bowl carries its title's emblem:
the winged sun disk (Crown of Ra), the wedjat (Eye of Horus) and Thoth's moon (Scroll of Thoth). The only photos are
four CC0 texture sets from Poly Haven ([`public/textures/LICENSE.md`](public/textures/LICENSE.md)), sized by tier.

The design follows the GenZipher 2.0 design system in Figma, v0.4
([file](https://www.figma.com/design/YRQ6uIcDF8xT9uK3BkNdlp)), in Dark mode. Its tokens are in
`src/app/globals.css` under their Figma names (`--gz-*`). Type is Cagliostro for display and Cabin for body. Gold
marks intent and honour. Only Partners, FAQ and Contact sit on a veil. Every other chapter's text carries its own
halo, with no cards.

Budget: first-view JavaScript under 300 KB gzipped, and a device pixel ratio of 1.5 or lower on phones. Everything
behind the opening view builds under the preloader, nearest stop first (`scene/queue.ts`).

## Review helpers

- `?shot=N` opens the page at chapter N's shot (fractions work). `?quality=high|low` forces a tier.
- `?debug` puts `__gzRenderer`, `__gzScene`, `__gzCamera` and `__gzJourney` on `window` in production builds
  (always in development).
- `bun scripts/review-walk.ts <url> [--size 390x844] [--quality low] [--mobile] [--cpu 4]` walks every stop and
  writes a screenshot for each, plus `report.json` (load timeline, long tasks, legibility, triangles).
- `bun scripts/review-shots.ts <url> [--chapters 1,4] [--resize]` captures chapters at eight viewports.
- Both use Playwright's headless Chromium if it is installed (`GZ_BROWSER` overrides). Run one at a time.
- The share image (`src/app/opengraph-image.jpg`, copied to `twitter-image.jpg`) is a frame of the hero. Capture
  it again if the hero changes. Outside Vercel, set `SITE_URL`.

## Known issues

- The content file lists Registrations Close (10 Jan) before Workshop 2 (9 Jan), so the "six milestones in date
  order" test fails until the order is settled.
- Outside the temple, the low tier draws more than its 100k-triangle budget (up to 182k at the hero).
- On a short landscape phone (844×390), the avenue tablets and the round stelae carve under the 7 px rule
  (`SHORT_FALLBACK`).
- Load and frame times have only been measured on a throttled desktop. Measure them on a real phone before
  launch.

## Credits

- Aerial perspective and the torch flames are adapted from [Athenaion](https://github.com/Leonxlnx/athenaion) by
  Leon Lin (MIT). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- The camera technique follows [Kage](https://github.com/MengTo/kage). Kage has no reuse licence, so no code or art
  is taken from it.
- Fonts: Cagliostro, Cabin and Geist Mono (OFL, via `next/font`), and Noto Sans Egyptian Hieroglyphs (OFL, subset
  from `@fontsource`). The hieroglyphs are real Unicode signs. Names in cartouches use the uniliteral "alphabet" as
  a transliteration aid, not a translation.
