import { expect, test } from "bun:test";
import { layoutClass } from "../layout";
import { pathPose } from "../path";
import { layoutCarving, type Measure } from "./layout";
import { MIN_X_HEIGHT_PX, projectedPx, xHeightPx } from "./legibility";
import { SURFACES } from "./surfaces";

/** A stand-in for the real fonts: Cabin and Cagliostro average about half an em per character. */
const mono: Measure = (t, _f, s) => t.length * s * 0.5;
/** Global Constraints' test viewports. */
const VIEWPORTS: readonly [number, number][] = [
  [360, 740],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];

test("projectedPx", () => {
  expect(projectedPx(0.1, 10, 60, 1000)).toBeCloseTo((0.1 / (2 * 10 * Math.tan(Math.PI / 6))) * 1000, 6);
});

test("thirteen carved surfaces, each with its reading pose", () => {
  expect(SURFACES.map((s) => s.id)).toEqual([
    "about",
    "chapter",
    ...[0, 1, 2, 3, 4, 5].map((i) => `door-${i}`),
    "round-0",
    "round-1",
    "pillar-1",
    "pillar-2",
    "pillar-3",
    ...[0, 1, 2, 3].map((i) => `partner-${i}`),
  ]);
});

/**
 * A landscape phone is too short for long copy on any stela: 326 px under the
 * header hold about 13 lines of 15 px text. There the page shows those
 * blocks' HTML copy instead (see CarvedFace). The four partner tablets are
 * framed together beside the chapter's copy, too far off to read in 390 px,
 * so they fall back there too; the doors and pillars must still read on stone.
 */
const SHORT_FALLBACK = new Set(["about", "chapter", "round-0", "round-1", "partner-0", "partner-1", "partner-2", "partner-3"]);

test("every carved surface is legible at its reading shot on every test viewport", () => {
  const failures: string[] = [];
  for (const s of SURFACES) {
    for (const [w, h] of VIEWPORTS) {
      const aspect = w / h;
      const face = s.faces[layoutClass(aspect)];
      const layout = layoutCarving(s.blocks(), face, mono, s.opts);
      const pose = pathPose(s.read(), aspect);
      const { px, distance, facing } = xHeightPx(s, layout.bodySize, pose, h);
      const tag = `${s.id} @${w}x${h}`;
      if (h === 390 && SHORT_FALLBACK.has(s.id)) {
        if (px >= MIN_X_HEIGHT_PX && layout.fits) failures.push(`${tag}: legible after all; drop it from the fallback`);
        continue;
      }
      // The whole face must sit in the frame, below the 64 px header.
      const facePx = projectedPx(face.h, distance, pose.fov, h) * facing;
      if (!layout.fits) failures.push(`${tag}: does not fit`);
      if (px < MIN_X_HEIGHT_PX) failures.push(`${tag}: x-height ${px.toFixed(1)} px (body ${layout.bodySize.toFixed(3)} m, ${distance.toFixed(1)} m away, facing ${facing.toFixed(2)})`);
      if (facePx > h - 64) failures.push(`${tag}: face ${facePx.toFixed(0)} px tall in a ${h} px frame`);
    }
  }
  expect(failures).toEqual([]);
});
