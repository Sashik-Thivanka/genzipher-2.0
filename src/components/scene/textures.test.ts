import { afterEach, expect, mock, test } from "bun:test";
import { loadTextureFonts } from "./textures";

const g = globalThis as Record<string, unknown>;
const saved = { document: g.document, getComputedStyle: g.getComputedStyle };
afterEach(() => Object.assign(g, saved));

function fakeFonts(load: (spec: string) => Promise<unknown[]>) {
  const vars: Record<string, string> = {
    "--font-hieroglyphs": "Glyphs",
    "--font-cagliostro": "Cagliostro",
    "--font-cabin": '"Cabin", "Cabin Fallback"',
  };
  const fn = mock(load);
  g.document = { fonts: { load: fn }, documentElement: {} };
  g.getComputedStyle = () => ({ getPropertyValue: (n: string) => vars[n] ?? "" });
  return fn;
}

test("paint waits for fonts: Cabin 400 and 700, Cagliostro and the glyphs", async () => {
  const load = fakeFonts(async () => [{}]);
  expect(await loadTextureFonts()).toBe(true);
  const specs = load.mock.calls.map((c) => c[0]);
  for (const s of ['400 64px "Cabin"', '700 64px "Cabin"', "400 64px Cagliostro", "64px Glyphs"]) expect(specs).toContain(s);
  // Never the local(Arial) fallback faces: they reject where Arial is missing.
  expect(specs.some((s) => s.includes("Fallback"))).toBe(false);
});

test("reports failure instead of swallowing it", async () => {
  fakeFonts(async (spec) => (spec.includes("Cabin") ? [] : [{}]));
  expect(await loadTextureFonts()).toBe(false);
  fakeFonts(async () => {
    throw new Error("network");
  });
  expect(await loadTextureFonts()).toBe(false);
});
