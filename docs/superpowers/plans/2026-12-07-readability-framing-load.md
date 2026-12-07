# Readability, framing and load Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every carved plaque readable and properly framed (phones first), light the reading stops, and
show only the preloader and then the temple, in about 5 s at 4× CPU slowdown.

**Architecture:** Loading starts the 3D chunk and photos at first paint, runs staged work under a time budget,
and builds an opening set before the reveal and the rest nearest-first behind the hero. Reading shots are
computed from each carved face per viewport, and the six doors become explicit shots. Carvings get dark ink,
no gilt text, a shader-only reading light and texture density matched to the canvas.

**Tech Stack:** Next.js 16 (App Router), React 19, React Three Fiber 9, three r187, GSAP + Lenis, Tailwind 4,
bun (tests: `bun test`).

**Spec:** `docs/superpowers/specs/2026-12-07-readability-framing-load-design.md`

## Global Constraints

- Next.js 16 has breaking changes: read `node_modules/next/dist/docs/` before touching app code (AGENTS.md).
- One browser at a time: every screenshot, profile and scan runs in one headless Helium
  (`/opt/helium-browser-bin/helium`, playwright-core at
  `~/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs`), one page at a time, closed before the
  next. Never in parallel. Production build only (`bun run build`, then `bun run start -p 3100`); stop the server
  when done.
- Copy lives only in `src/content/site.ts` and stays verbatim.
- No glass panels or solid boxes behind page text; text stays on the gradient veil and the stage system.
- Total transfer stays within 10% of today: phone low tier 1.10 MB, desktop high tier 2.26 MB.
- Low-tier triangle budget: under 100k.
- Carving GPU memory: at most 48 MB on the low tier and 96 MB on the high tier.
- Reduced motion, no-JS, keyboard, screen-reader and `off`-tier behaviour stay as they are.
- Carved body x-height: at least 7 CSS px at the reading shot (`MIN_X_HEIGHT_PX`); the fitting target is 9 px.
- Ink-to-stone contrast at least 4.5:1, and stone luminance at least 0.25 at every reading stop.
- Preloader safety cap: 20 s from navigation start. The poster only shows on the `off` tier, on context loss,
  or past the cap.
- Commit after each task on branch `fix/readability-framing-load`. Run `bun test`, `bun run lint` and
  `bun run typecheck` before each commit.

## Review Focus

1. Jumping ahead right after the reveal (a nav link to Journey or Prizes) before the behind set is built: the
   camera must arrive, the stop's page copy must show until its carving lands, and the build queue must jump to
   that stop. *Test: Task 5, `orderBehind` re-sorts on a progress jump.*
2. Rotating a phone or resizing a window at a reading stop: the path is rebuilt for the new viewport, and the
   inscription stays whole and centred. *Test: Task 6, `pathFor` returns a new path for a new size and the same
   one for the same size; the containment test runs on all eight viewports.*
3. Scrolling back to a door whose textures were freed after it crumbled: it must show its carving again, or its
   copy until the carving is repainted. *Test: Task 7, `keepCarving`.*
4. A slow device past the 20 s cap: the poster shows, the world fades in when ready, the preloader leaves once.
   *Test: Task 4, timed signs never reach the last sign before `fraction >= 1`; manual check with a 6× profile.*
5. The WebGL context is lost while the behind set builds: the queue must stop and the page falls back to the
   poster. *Covered by review: the queue's runner checks a cancelled flag before each item (Task 5, Step 3).*

---

### Task 1: Review and profiling tools

**Files:**
- Create: `scripts/review-walk.ts`
- Modify: `src/components/scene/World.tsx` (performance marks), `src/components/scene/FrameDriver.tsx` (marks)
- Modify: `README.md` (Review helpers)

**Interfaces:**
- Produces: `bun scripts/review-walk.ts <baseUrl> --size WxH --quality low|high [--mobile] [--cpu N] [--out dir] [--no-shots]`.
  One browser, one page. It writes `report.json`: load timeline (preloader phase, `data-scene`), every
  `performance` mark, long tasks over 50 ms (start, duration), resource sizes, and console errors. Unless
  `--no-shots` is given, it also writes a screenshot at every stop: chapters, `[data-gate]` and
  `[data-waypoint]`.
- Produces marks: `gz:parts-mounted`, `gz:shaders-compiled`, `gz:textures-uploaded`, `gz:opening-frame` (Task 5
  renames the first-frame mark to this), `gz:behind-built` (Task 5).

- [ ] **Step 1: Write `scripts/review-walk.ts`** from `review-shots.ts`'s launcher and the stop logic. A chapter
  stop is `top + height/2 − vh/2` of its `[data-chapter-anchor]` or section. A waypoint stop is
  `top − 0.62·vh + hold·vh/2`. The script waits 3.2 s per stop. `--cpu N` calls CDP
  `Emulation.setCPUThrottlingRate`. A `PerformanceObserver` for `longtask` is installed via `addInitScript`.
- [ ] **Step 2: Add the marks** in `World.tsx` (after the last part mounts) and `FrameDriver.tsx` (after
  `compileAsync`, after the texture loop).
- [ ] **Step 3: Baseline.** `bun run build && bun run start -p 3100` (background). Then run
  `bun scripts/review-walk.ts http://localhost:3100 --size 390x844 --quality low --mobile --cpu 4 --no-shots`.
  Record each mark's time after the first request in the commit message. Expected: similar to the spec's
  13.6 s to the first frame.
- [ ] **Step 4: Commit**
  ```bash
  git add scripts/review-walk.ts src/components/scene/World.tsx src/components/scene/FrameDriver.tsx README.md
  git commit -m "chore(review): walk every stop and profile the load from one script"
  ```

### Task 2: Staged work under a time budget

**Files:**
- Modify: `src/components/scene/materials.ts` (`staged`, `frame`)
- Create: `src/components/scene/staged.test.ts`
- Modify: `src/components/scene/FrameDriver.tsx` (texture upload loop)

**Interfaces:**
- Produces: `staged<T>(gen: Generator<void, T, void>, clock?: StageClock): Promise<T>` where
  `type StageClock = { now: () => number; frame: () => Promise<void>; budget: () => number }`. The default
  clock uses `performance.now`, `requestAnimationFrame` and `workBudget()`.
- Produces: `workBudget(): number`, which returns `PRELOADER_BUDGET_MS = 40` while `preloaderShowing()` and
  `BUDGET_MS = 8` after.

- [ ] **Step 1: Write the failing tests** in `staged.test.ts`:
  - `"runs steps until the budget is spent, then waits a frame"`: a 10-step generator whose every step advances
    a fake clock by 5 ms, with budget 40, takes 2 frames; with budget 8, it takes 5 frames (2 steps per frame).
  - `"returns the generator's value"`.
  - `"a step longer than the budget still runs alone"`: a 30 ms step with budget 8 runs, then a frame is
    awaited.
- [ ] **Step 2: Run** `bun test src/components/scene/staged.test.ts`. Expected: FAIL (`staged` takes no clock).
- [ ] **Step 3: Implement** the clocked `staged`. A frame always comes after the first step, so painting
  never runs in the same frame as hydration. Add `workBudget` next to it. In `FrameDriver`, upload textures in a
  loop that awaits `frame()` only when `workBudget()` is spent.
- [ ] **Step 4: Run** `bun test`. Expected: all pass.
- [ ] **Step 5: Commit** `perf(scene): run staged work and texture uploads under a frame budget`.

### Task 3: Start the 3D chunk and the photos at first paint

**Files:**
- Modify: `src/lib/quality.ts` (`hintTier`), `src/lib/quality.test.ts` (create if absent)
- Create: `src/components/scene/prefetch.ts`, `src/components/scene/prefetch.test.ts`
- Modify: `src/components/scene/images.ts` (use the prefetch), `src/components/scene/SceneLayer.tsx` (kick-off)
- Modify: `src/app/layout.tsx` (font preloads, only if Step 6 finds unused ones)

**Interfaces:**
- Produces: `hintTier(h: { cores: number; memory: number; coarse: boolean; smallScreen: boolean }): "high" | "low"`.
  It is the hint half of `detectTier`, which now calls it after its forced, save-data and WebGL checks.
- Produces: `startImageFetch(size: ImageSize): Promise<Record<`${ImageSetName}/${ImageMap}`, ImageBitmap>>`,
  memoised per size. It uses `fetch` and `createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" })`.
  The module imports no three.js, so it stays out of the first-view bundle.
- Produces: `loadImageSets(size)`, same signature as today, which now wraps `startImageFetch(size)`'s bitmaps
  in Textures.

- [ ] **Step 1: Write failing tests.**
  - `quality.test.ts`: `hintTier({cores:8,memory:8,coarse:false,smallScreen:false})` is `"high"`;
    `{cores:4,...}` is `"low"`; `{cores:8,memory:8,coarse:true,smallScreen:true}` is `"low"`.
  - `prefetch.test.ts`: with `globalThis.fetch` and `createImageBitmap` stubbed, two calls of
    `startImageFetch(1024)` fetch each of the 8 URLs once, and `startImageFetch(2048)` fetches 8 more.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** `hintTier`, `prefetch.ts` and the `images.ts` change.
- [ ] **Step 4: Kick off at module scope in `SceneLayer.tsx`.** On the client only, and not when
  `?quality=off` is set or `prefers-reduced-data`/`saveData` applies:
  `const worldChunk = import("./World")` (pass it to `dynamic(() => worldChunk)`), and
  `startImageFetch(hintTier(...) === "high" ? 2048 : 1024)`.
- [ ] **Step 5: Run** `bun test`, `bun run build`, and the Task 1 profile at 4×. Expected: the World chunk is
  requested within 300 ms of the page's scripts, and the photos at the same time.
- [ ] **Step 6: Font preload warning.** In the profile's console log, check which faces are "preloaded but not
  used". For a face not drawn in the first view (e.g. Geist Mono), set `preload: false` in `layout.tsx`'s
  `next/font` call. Leave the rest.
- [ ] **Step 7: Commit** `perf(load): request the 3D chunk and the photos at first paint`.

### Task 4: Preloader: a 20 s safety cap, steady signs, and copy that shows until its carving lands

**Files:**
- Modify: `src/lib/loading.ts`, `src/lib/loading.test.ts`
- Modify: `src/components/layout/Preloader.tsx`
- Modify: `src/app/globals.css` (the `[data-carved]` rules), `src/components/ui/carved-copy.test.ts`
- Modify: `src/components/scene/carve/CarvedFace.tsx` (`markLegible`)

**Interfaces:**
- Produces: `PRELOADER_CAP_MS = 20000`; `SIGN_STEP_MS = 1200`.
- Produces: `signsShown(fraction: number, total: number, elapsedMs = 0): number`. Returns
  `total` when `fraction >= 1`. Otherwise it returns
  `min(total − 1, max(floor(fraction·total), floor(elapsedMs / SIGN_STEP_MS)))`.
- Changes the contract: a carved copy turns transparent only when `data-legible="true"`. With no attribute
  (not built, not painted yet) the copy shows.

- [ ] **Step 1: Failing tests.**
  - `loading.test.ts`: `signsShown(0, 9, 2500)` is 2; `signsShown(0.2, 9, 0)` is 1; `signsShown(0.8, 9, 60000)`
    is 8 (never the last sign before done); `signsShown(1, 9, 0)` is 9.
  - `carved-copy.test.ts`: the CSS hides `html[data-scene="ready"]:not([data-carving="off"]) [data-carved][data-legible="true"]`,
    and does **not** hide `[data-carved]` without `data-legible`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `Preloader` passes `performance.now()` as `elapsedMs` on a 300 ms interval while
  loading. Change the CSS selectors and their order (the `[data-legible="false"]` backdrop rule stays).
  `CarvedFace` sets `data-legible="true"` only once a fresh carving is applied and legible.
- [ ] **Step 4: Run** `bun test`. Expected: all pass.
- [ ] **Step 5: Commit** `fix(preloader): hold up to 20 s, keep the signs moving, show copy until it is carved`.

### Task 5: Hero first: the opening set before the reveal, the rest behind it

**Files:**
- Create: `src/components/scene/queue.ts`, `src/components/scene/queue.test.ts`
- Create: `src/components/scene/warmup.ts`
- Modify: `src/components/scene/World.tsx`, `src/components/scene/statues.ts`, `src/components/scene/Desert.tsx`
  (if the sphinxes need their geometry passed separately)
- Modify: `src/components/scene/SceneLayer.tsx` (the first-frame mark name)

**Interfaces:**
- Produces: `type BehindItem = { key: string; at: number }`, where `at` is the camera progress of the first stop
  that needs it.
- Produces: `orderBehind<T extends BehindItem>(items: readonly T[], progress: number): T[]`. Items whose
  `at <= progress + 0.5` come first, nearest `at` first; then the rest in ascending `at`. The sort is stable.
- Produces: `buildStatues(res)` split into `buildSphinx(res)` and `buildAnubis(res)`.
- Produces: `warmPrograms(gl, camera, materials: Materials, quality: Quality): Promise<() => void>`. It compiles
  one dummy mesh per behind-set program (carved face with map, emissive or reading light, and bump; dissolve
  slab; crumble points; pour points; trophy Phong; crack decal; beams) and returns a release function, called
  once the behind set is built.

Opening set (before the reveal), in this order: `Sky`, `Desert` (with sphinxes), `Temple`, `Tablets` (stone
only; carvings paint after the reveal), `Torches` (all point lights; the light count must never change after
the first compile), `VisitorLamp`, `Dust`.

Behind set, with each part's `at`:

| Part | `at` |
| --- | --- |
| avenue carvings | `SHOT.about` |
| `Doors` | `SHOT.journey` |
| `Anubis` | `SHOT.hallEntry` |
| `RoundStelae` | `SHOT.hallEntry` |
| `Beams` | `SHOT.journey` |
| `Pillars` | `SHOT.chamber` |
| `BrokenTablets` | `SHOT.eastDoor` |

Move a part from the opening set to the behind set only if it can't be seen from the hero shot.
Split `Temple.tsx` only if the Task 1 marks show its mount above 400 ms at 4×.

- [ ] **Step 1: Failing tests** in `queue.test.ts`:
  - `"orders by the first stop that needs it"`: progress 0 gives the order about, journey (doors, beams),
    hallEntry, chamber, eastDoor.
  - `"a jump ahead pulls that stop's parts to the front"`: progress `SHOT.chamber` puts Pillars first, then
    the parts with `at <= SHOT.chamber + 0.5`, then the rest.
  - `"stable for equal at"`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement `queue.ts` and the World split.**
  - After the opening set's first frame, `World` mounts one behind part at a time. Each time it reads
    `rig.progress`, takes `orderBehind(remaining, rig.progress)[0]`, mounts it and waits for its staged work. It
    checks a `cancelled` flag (set on unmount and on context loss) before each item.
  - Anubis is sculpted as part of its behind item.
  - Carvings paint as their part mounts, nearest stop first.
  - Mark `gz:behind-built` when done.
- [ ] **Step 4: Implement `warmup.ts`.** Call it before the opening set's first frame, so no program compiles
  after the reveal.
- [ ] **Step 5: Preloader steps.** `markLoaded("carvings")` becomes the opening textures step (rename the
  `LoadStep` to `"textures"` and update `LOAD_STEPS`, its tests and README), `"statues"` is the sphinx, and
  `"frame"` is the opening set's first frame (mark `gz:opening-frame`).
- [ ] **Step 6: Run** `bun test`, then the Task 1 profile at 4×. Expected:
  - `gz:opening-frame` within about 5 s of the first request.
  - `gz:behind-built` within 15 s.
  - No long task over 100 ms after `gz:opening-frame`.
  - The poster never visible: `data-scene` turns ready before the preloader leaves.

  Record the numbers in the commit message as measured, whether or not they meet the targets.
- [ ] **Step 7: Commit** `perf(scene): build the opening view first and the rest behind the hero`.

### Task 6: Fitted reading shots, the doors as shots, and the path per viewport

**Files:**
- Create: `src/components/scene/fit.ts`, `src/components/scene/fit.test.ts`
- Modify: `src/components/scene/layout.ts` (`SHOTS`, `SHOT`, door shots, `gateLit`)
- Modify: `src/components/scene/path.ts` (`pathFor`, `pathPose`), `src/components/scene/path.test.ts`
- Modify: `src/components/scene/carve/surfaces.ts` (`frame` extents, `read`), `src/components/scene/carve/legibility.ts`
  (`ESTIMATE` measure), `src/components/scene/carve/legibility.test.ts`
- Modify: `src/components/scene/CameraRig.tsx`, `src/components/scene/carve/CarvedFace.tsx`,
  `src/components/scene/layout.test.ts`, `src/components/scene/hall.test.ts` (if indices shift its checks)

**Interfaces:**
- Produces in `layout.ts`:
  - `SHOT` gains `door1`…`door6` (indices 7–12) between `journey` and `hallEntry`. Every later index shifts by
    6; names keep their meaning.
  - `DOOR_SHOTS: readonly number[] = [SHOT.door1, …, SHOT.door6]`.
  - `ShotDef = Shot & { fit?: string }`, where `fit` names a carved surface id (`"about"`, `"chapter"`,
    `"door-0"`…`"door-5"`, `"round-0"`, `"round-1"`, `"pillar-1"`…`"pillar-3"`). A fitted shot's own `p`/`t` is
    used only as the wide-screen fallback, if fitting fails.
  - `DOOR_PROGRESS` is deleted.
- Produces in `fit.ts`: `type Viewport = { w: number; h: number }`, `HEADER_PX = 64`,
  `railPx(vw: number): number` (140 at `vw >= 1280`, else 0), and
  `fitReadingShot(surface: CarvedSurface, vp: Viewport, fov: number): { p: Vec3; t: Vec3; fov: number }`.
  It implements the spec's `max(dInscription, min(dStone, dTarget))` rule. The x-height comes from
  `layoutCarving(surface.blocks(), face, ESTIMATE, surface.opts).bodySize`, with the camera square to the face
  and shifted along the face's up and right axes so the face's centre lands at the usable frame's centre.
- Produces in `surfaces.ts`: `CarvedSurface.frame: Record<LayoutClass, { w: number; h: number; cy: number }>`,
  the stone region kept in frame, in face metres, with its centre `cy` above the face's centre. Stelae use
  their outline (face plus `STELA_RIM`, with the arch). Doors use the face plus 0.4 m. Pillars run from the
  face's bottom to the trophy's top. Partner tablets have no `frame`; they keep the hand-composed `SHOT.partners`.
- Produces in `path.ts`: `pathFor(vp: Viewport): { pose(progress: number): Pose }`, cached for the last viewport
  size. `pathPose(progress: number, vp: Viewport): Pose` replaces `pathPose(progress, aspect)`. Unfitted shots
  keep today's tall-screen treatment (`pTall`, `tTall`, `back`, wider lens), resolved per viewport before the
  curves are built.
- Produces in `legibility.ts`: `ESTIMATE: Measure` (half an em per character, as the test uses today).

- [ ] **Step 1: Failing tests.**
  - `fit.test.ts`:
    - `"a fitted shot looks along the face's normal"`: the direction `t − p` is parallel to `−normal` within
      1e-6.
    - `"the face's centre lands at the usable frame's centre"`: projected with a `PerspectiveCamera` at
      390×844 and 1440×900, it lands within 2% of the usable frame's size.
    - `"keeps the whole stone when its text is 9 px there"`: the pillar-1 frame at 1440×900 is contained.
    - `"moves in for the dense stelae on a phone"`: the about inscription at 360×740 fills at least 90% of the
      usable width.
  - `legibility.test.ts`: add `"every inscription is whole and centred at its reading shot"`. It projects the
    four corners of `face minus pad`, requires each to be inside the usable frame with a 3% margin and the
    centre within 2%, and requires pillar trophies to be in frame. It runs on all eight viewports, with the
    `SHORT_FALLBACK` faces exempt at 844×390. Keep the existing size test (7 px), now calling
    `pathPose(s.read(), {w, h})`.
  - `path.test.ts`: `"pathFor caches by viewport"`: the same object for equal sizes and a new one for a new
    size. Add `"doors are on the corridor's axis"`: for every door shot at 390×844, `|p.x| < 1e-6`.
  - `layout.test.ts`: update `gateLit` and the zone checks to `DOOR_SHOTS`.
- [ ] **Step 2: Run** `bun test`. Expected: FAIL on the new tests.
- [ ] **Step 3: Implement** `fit.ts`, the door shots, `pathFor`/`pathPose`, the `frame` extents and the
  callers (`CameraRig` calls `setGateShots([...DOOR_SHOTS])` and passes `{w, h}`; `CarvedFace` passes `{w, h}`).
  Delete `aspectFix`'s use for fitted shots only.
- [ ] **Step 4: Run** `bun test`. Expected: all pass. If a face misses the 7 px minimum with `ESTIMATE`,
  tighten that face's `pad` and carved line height (in its `opts`, never below 1.3) before anything else.
- [ ] **Step 5: Check timing that hangs off indices.** Lights and zones that use offsets from `SHOT.hallEntry`
  (`Torches.tsx` oculus, `hall.ts`) must still ramp in the hall, not mid-corridor. Fix any that now ramp at a
  door. Run `bun test`.
- [ ] **Step 6: Screenshots** with `review-walk.ts` at 390×844 (low) and 1440×900 (high). Expected: doors 1–6
  centred and whole, the About stela's heading clear of the header, pillar trophies in frame.
- [ ] **Step 7: Commit** `fix(camera): fit every reading shot to its carving and give each door its own shot`.

### Task 7: Carvings: dark ink, no gilt text, centred doors, crisp and right-sized

**Files:**
- Modify: `src/components/scene/carve/paint.ts` (`PIGMENT`, RIM, blur, height format)
- Modify: `src/components/scene/carve/layout.ts` (`STYLE.label.scale` 0.85), `src/components/scene/carve/blocks.ts`
  (doors centred, `next` mark), `src/components/scene/carve/blocks.test.ts`, `src/components/scene/carve/layout.test.ts`
- Modify: `src/components/scene/carve/legibility.ts` (`carvedContrast`), `src/components/scene/carve/legibility.test.ts`
- Modify: `src/components/scene/carve/CarvedFace.tsx` (texel density, no height map on low, contrast check)
- Modify: `src/components/scene/Doors.tsx` (`keepCarving`), `src/components/scene/sand/crumble.ts` and its test if
  `keepCarving` lives there
- Modify: `src/components/sections/Journey.tsx`, `src/app/globals.css` (centred door copy where it stands in)

**Interfaces:**
- Produces: `INK = "#1c1108"`. In `PIGMENT`, `heading`, `body`, `bold` and `label` use `INK` at alpha 1, with no
  rim. `next` is `INK` too. The honour mark is a gold leaf bar (`#c3902c`) drawn before the "Next" run as a
  non-text shape, 0.6 × label size wide and 0.12 high, on the run's x-height. Gold never fills a glyph.
- Produces: `carvedContrast(): number`. It is the WCAG contrast of `INK` against `STONE` multiplied by the
  tablet photo's mean (pass the mean in; default `#b9a27f`). A face is legible only if this is at least 4.5
  **and** the x-height rule holds.
- Produces: `keepCarving(doorZ: number, cameraZ: number): boolean`, false only once `crumbleAt(doorZ, cameraZ)`
  is at least 1.
- Produces: `CarvedFace` prop `paint?: boolean` (default true). While false, the carving is disposed and the
  panel shows bare stone; turning it back on repaints.
- Texel density: `texelsPerM = max(64, perM_at_reading_shot × min(devicePixelRatio, quality.maxDpr) × 1.1)`.
  It is capped only by `MAX_CANVAS`, and by the memory budget, which `CarvedFace` gets as a new prop
  `maxBytes`: low 48 MB, high 96 MB, shared across faces by face area. The low tier gets no height texture. The
  high tier's height texture uses `format = THREE.RedFormat`.

- [ ] **Step 1: Failing tests.**
  - `blocks.test.ts`: every `milestoneBlocks(i, next)` block has `align: "center"`, and no run is styled gilt
    (the `PIGMENT` entries used have no gold colour).
  - `legibility.test.ts`: `carvedContrast()` is at least 4.5.
  - `layout.test.ts`: `STYLE.label.scale` is 0.85.
  - `crumble.test.ts` (or `Doors` helper test): `keepCarving(z, z + DOOR.standoff)` is true;
    `keepCarving(z, z − 2)` is false (fully crumbled); scrolling back, `keepCarving(z, z + 3)` is true.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Halve the V-cut blur radius (`bodySize·k·0.03`). In `globals.css` and
  `Journey.tsx`, centre a door's copy (`text-center`, `mx-auto` on its `max-w`) only when it carries
  `data-legible="false"` and the scene is ready.
- [ ] **Step 4: Run** `bun test`. Expected: all pass.
- [ ] **Step 5: Commit** `fix(carve): carve in dark ink, centre the doors, and size carvings to the canvas`.

### Task 8: The reading light and the lighting pass

**Files:**
- Create: `src/components/scene/reading.ts`, `src/components/scene/reading.test.ts`
- Modify: `src/components/scene/materials.ts` (`createCarved`: `contact: false` and the reading light patch)
- Modify: `src/components/scene/carve/CarvedFace.tsx` (drop `glow` and `glowAt`; drive the reading light),
  `src/components/scene/Doors.tsx`, `src/components/scene/Pillars.tsx`, `src/components/scene/RoundStelae.tsx`
  (drop their `glow` props)
- Modify: `src/components/scene/Torches.tsx` (light colour), `src/components/scene/Atmosphere.tsx` (moon fill
  indoors, exposure)

**Interfaces:**
- Produces: `READ_LIGHT = new THREE.Color("#fff1dc")` and
  `readingLevel(progress: number, readAt: number, ignition = 1): number`. It is 1 within 0.15 of `readAt`,
  falls smoothly to 0 by 0.9 away, and is multiplied by `ignition`.
- Produces: `withReadingLight<T extends THREE.Material>(mat: T): { mat: T; uniform: { value: THREE.Color } }`.
  It patches the fragment shader with `outgoingLight += diffuseColor.rgb * gzRead;` before
  `#include <opaque_fragment>`, and chains with `withTempleShading`'s `onBeforeCompile` and
  `customProgramCacheKey` (append `:read`).
- `CarvedFace` sets `gzRead = READ_LIGHT × READ_STRENGTH × readingLevel(rig.progress, surface.read(), glowAt?)`
  each frame, where `glowAt` becomes `ignition?: (cameraZ: number) => number` (Doors pass `gateIgnition`).
  `READ_STRENGTH` is tuned in Step 5; start at 0.9.

- [ ] **Step 1: Failing tests** in `reading.test.ts`: `readingLevel(5, 5)` is 1; `readingLevel(5.1, 5)` is 1;
  `readingLevel(6, 5)` is 0; `readingLevel(5.5, 5)` is between 0 and 1; `readingLevel(5, 5, 0.3)` is 0.3.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `reading.ts`, the patch and the `CarvedFace` drive. Remove the emissive glow from
  carved materials.
- [ ] **Step 4: Find the low tier's extra darkness.** Run `review-walk.ts` at 390×844 `--quality high` and
  `--quality low` on door 1 only. Compare stone luminance (the 60th percentile of the face region) and toggle
  the suspects one at a time: shadows, `torchLights`, bump, and DPR via `?quality`. Fix the cause in the tier's
  settings or the light pool, and note it in the commit message.
- [ ] **Step 5: Lighting pass.**
  - Torch light colour `#ff8a3a` becomes about `#ffb27a`, and the special light `#ff9a45` about `#ffbb86`. Flame
    sprites keep their colour.
  - Indoors, the hemisphere fill goes from `0.1 + 0.9·outside` to `0.22 + 0.78·outside`, with sky colour
    `#5a5f6e` (cool moon).
  - Pillar shafts are lit stone (they use `tabletStone`: check that contact shading isn't the cause; light
    them through the chamber slit light's target).
  - Tune `READ_STRENGTH`, the ink and the fill so that every reading stop, on both tiers, meets: stone
    luminance at least 0.25 and ink-to-stone at least 4.5:1. Sample with a small script over the
    `review-walk.ts` screenshots: 5th percentile ink against 60th percentile stone inside the face's projected
    rectangle.
- [ ] **Step 6: Run** `bun test`. Take screenshots at both sizes, every stop.
- [ ] **Step 7: Commit** `feat(light): a reading light on every carving, and a warmer, more neutral interior`.

### Task 9: Wayfinding

**Files:**
- Modify: `src/content/site.ts` (`nav`), `src/content/site.test.ts`
- Modify: `src/lib/journey.ts` (`chapterStarts`, `activeAt`), `src/lib/journey.test.ts`
- Modify: `src/components/layout/SiteHeader.tsx`, `src/components/layout/ChapterRail.tsx` (only if they read
  `progressFor`)
- Modify: `src/components/sections/Journey.tsx` and `src/components/sections/GateProgress.tsx` (the phone door
  counter)

**Interfaces:**
- `site.nav` order: Home, About, Register (`#call`), Journey, Format, Prizes, Partners (`#partners`), FAQ,
  Contact.
- Produces: `chapterStarts(anchors: number[], lastStops: number[]): number[]`. `start[0] = 0`;
  `start[i] = (lastStops[i−1] + anchors[i]) / 2`. `lastStops[i]` is `max(anchors[i], end of the hold of the
  last waypoint in chapter i)`.
- Produces: `activeAt(y: number, starts: number[]): number`, the largest `i` with `y >= starts[i]`.
- `measureJourney` stores `journey.starts`; `updateJourney` uses `activeAt`.
- The door counter: a `<p aria-hidden className="label lg:hidden">` in the Journey chapter, fixed while the
  corridor is on screen. It reads `Door {n} / 6`, where `n` is the door whose hold is nearest the scroll
  position (from `journey.knots` with `group: "doors"`). It is styled with the stage system's `data-depth` and
  hidden with reduced motion.

- [ ] **Step 1: Failing tests** in `journey.test.ts`:
  - `"a chapter stays active through its waypoints"`: anchors `[0, 1000, 3000]`, lastStops `[0, 2400, 3000]`.
    Starts are `[0, 500, 2700]`; `activeAt(2500, starts)` is 1; `activeAt(2800, starts)` is 2.
  - `site.test.ts`: the nav hrefs in walk order and including `#partners`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Use the group of each waypoint (`doors` → journey, section id otherwise) to find
  each chapter's last stop.
- [ ] **Step 4: Run** `bun test`. Screenshots at 1440×900: doors 4–6 show "Journey" active; pillar 2 shows
  "Prizes". At 390×844 the counter reads "Door 3 / 6" at door 3.
- [ ] **Step 5: Commit** `fix(nav): follow the walk, add Partners, and keep a chapter active while it is read`.

### Task 10: The prize stop

**Files:**
- Modify: `src/components/sections/Prizes.tsx`
- Modify: `src/components/scene/Pillars.tsx` (pillar 1's gold band, from Task 11's cap geometry, and a warm key)

**Interfaces:**
- The amounts line: `site.prizes.items.map(p => p.prize.split(" + ")[0])`, rendered under the subheading in the
  hero-facts style. It is in podium order (2, 1, 3) from `sm` up and in rank order below. The first-place
  amount is in `text-intent` (gold).
- The footnote moves after the last waypoint's hold ends: add `mt-[30vh]` after the waypoint block, or move it
  past the waypoint container. Confirm on screenshots that it no longer overlaps pillar 3.

- [ ] **Step 1: Test** in `src/content/site.test.ts`: every prize line splits into an amount beginning
  `"Rs. "`.
- [ ] **Step 2: Implement**, then take screenshots at both sizes.
- [ ] **Step 3: Commit** `feat(prizes): state the prizes at the chapter's stop and honour first place in gold`.

### Task 11: Models and textures

**Files:**
- Modify: `src/components/scene/trophy.ts` (profile: stepped base, knop, more segments)
- Modify: `src/components/scene/Pillars.tsx` (`shaftGeometry`: stepped abacus and capital band; pillar 1 band
  in the gold material)
- Modify: `src/components/scene/stela.ts` and `src/components/scene/carve/paint.ts` (panel tone matched to the
  body; an incised border line round the inscription)
- Modify: `src/components/scene/Desert.tsx` (rubble blocks: `RoundedBoxGeometry` with seeded vertex jitter)
- Test: `src/components/scene/stela.test.ts`, new `src/components/scene/models.test.ts`

**Interfaces:**
- `trophyGeometry(kind)`: same signature, at most 6k triangles.
- `capGeometry(radius: number): THREE.BufferGeometry` in `Pillars.tsx` (exported for the test): three stepped
  courses and a capital band, at most 600 triangles. Group 1 is the band (gold on pillar 1, painted stone on
  2 and 3).
- `rubbleGeometry(seed: number): THREE.BufferGeometry` in `Desert.tsx`: a rounded box (radius 0.08, segments 2)
  with vertices jittered up to 4% of size, at most 400 triangles.

- [ ] **Step 1: Failing tests** in `models.test.ts`, one per geometry's triangle ceiling. In `capGeometry`, both
  groups are present. `rubbleGeometry(1)` differs from `rubbleGeometry(2)`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Paint the panel's base as `tabletStone`'s colour × the tablet mean (not the paler
  `STONE`), and draw a 0.03 m incised border 0.06 m inside the face edge in the height and colour maps.
- [ ] **Step 4: Run** `bun test`. Screenshots of the hero, About, the prize chamber and pillar 1 at both sizes.
  Check the triangle total on the low tier is under 100k (add `info.render.triangles` to `review-walk.ts`'s
  report through a `?debug` param that exposes the renderer in production for review only).
- [ ] **Step 5: Commit** `feat(models): finer trophies, carved pillar caps, stone stela faces and weathered rubble`.

### Task 12: Page text on phones

**Files:**
- Modify: `src/components/ui/SectionHeading.tsx` (`data-depth-exit` for headings), `src/components/sections/Partners.tsx`,
  `src/components/sections/Faq.tsx`, `src/components/sections/Contact.tsx` (anchors) as needed
- Modify: `src/components/scene/layout.ts` (hero `tTall`, partners `pTall`/`tTall`) as needed
- Modify: `src/components/layout/StageVeil.tsx` or `src/lib/stage.ts` (FAQ veil weight)

**Requirements (checked on screenshots at 360×740, 390×844 and 844×390):**
- At each chapter's own stop its heading is fully on screen, below the header, with opacity 1: chapter headings
  exit only near the header (`data-depth-exit="0.12"`), and anchors are moved where needed.
- Hero: the temple doesn't sit behind the hero's text block; adjust `tTall` so it sits above the overline or
  below the countdown.
- Partners: the heading doesn't overlap the tablets.
- FAQ answers measure at least 4.5:1 over the sunrise at 1440×900 and 390×844 (sampled like Task 8).

- [ ] **Step 1: Screenshots** of every chapter stop at the three phone sizes. List the failures.
- [ ] **Step 2: Fix** each failure. Run `bun test` (`stage.test.ts` covers the exit maths).
- [ ] **Step 3: Screenshots** again; every requirement met.
- [ ] **Step 4: Commit** `fix(page): keep every chapter's heading and text readable at its stop on phones`.

### Task 13: Verification, docs and the critique

**Files:**
- Modify: `README.md` (Performance table and notes, Preloader, Carved text, Chapters/nav, Review helpers,
  Known issue)
- Modify: `PRODUCT.md` only if it states the nav order or the preloader cap

- [ ] **Step 1:** `bun test && bun run lint && bun run typecheck && bun run build`. Expected: all clean.
- [ ] **Step 2: Walk** every stop at 390×844 low (mobile) and 1440×900 high. Then the reading stops at 360×740,
  844×390, 768×1024, 1280×800, 1920×1080 and 2560×1440, one browser at a time. Sample contrast and luminance at
  each reading stop. Expected: ink-to-stone at least 4.5:1 and stone luminance at least 0.25 everywhere except
  `SHORT_FALLBACK` faces at 844×390.
- [ ] **Step 3: Load profile** at 4× (390×844 low, mobile), three runs. Report the median opening-frame and
  behind-built times, the longest task after the reveal, whether the poster showed, and the transfer sizes,
  against the targets.
- [ ] **Step 4: Reload check.** Watch for the self-reload in the three runs and in one 1440×900 run. If it
  reproduces, find the cause and fix it, or record what was found in the README.
- [ ] **Step 5: Impeccable critique**, run one assessment after the other. Record the score.
- [ ] **Step 6: README.** Update every section listed above with the measured numbers.
- [ ] **Step 7: Commit** `docs: describe the reading light, fitted shots, hero-first load and the new numbers`.
