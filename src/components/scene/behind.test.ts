import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const behind = readFileSync("src/components/scene/Behind.tsx", "utf8");

test("a part revealed after the first frame casts its shadow at once", () => {
  // The shadow map only re-renders when the key light moves (Atmosphere): a part shown later must ask.
  const reveal = behind.slice(behind.indexOf("export function Reveal"));
  expect(reveal).toMatch(/g\.visible = true;\s*gl\.shadowMap\.needsUpdate = true;/);
});
