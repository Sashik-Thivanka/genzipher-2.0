import { expect, test } from "bun:test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { IMAGE_SETS, IMAGE_MAPS, imageUrl } from "../src/components/scene/images";

const file = (url: string) => `public${url}`;
const totalBytes = (size: 2048 | 1024) =>
  IMAGE_SETS.flatMap((set) => IMAGE_MAPS.map((map) => statSync(file(imageUrl(set, size, map))).size)).reduce((a, b) => a + b, 0);

test("every set has all three maps at both sizes", () => {
  for (const set of IMAGE_SETS) for (const size of [2048, 1024] as const) for (const map of IMAGE_MAPS) expect(existsSync(file(imageUrl(set, size, map)))).toBe(true);
});

test("high tier images ≤ 3 MB", () => expect(totalBytes(2048)).toBeLessThanOrEqual(3 * 1024 * 1024));
test("low tier images ≤ 1.2 MB", () => expect(totalBytes(1024)).toBeLessThanOrEqual(1.2 * 1024 * 1024));

test("licence file credits every set as CC0", () => {
  const text = readFileSync("public/textures/LICENSE.md", "utf8");
  expect(text).toContain("CC0");
  for (const set of IMAGE_SETS) expect(text).toContain(`textures/${set}/`);
});
