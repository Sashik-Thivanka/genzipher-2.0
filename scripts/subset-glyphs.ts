/**
 * Subset Noto Sans Egyptian Hieroglyphs to the signs the site actually uses.
 *
 * The full font is ~270 KB and was preloaded on every visit; the site uses
 * fewer than a hundred signs. This scans src/ for every code point in the
 * Egyptian Hieroglyphs blocks and writes a small woff2 that next/font/local
 * serves. Re-run after adding a new sign anywhere:  bun run fonts
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import subsetFont from "subset-font";

const SRC = join(import.meta.dir, "..", "src");
const OUT = join(SRC, "fonts", "hieroglyphs-subset.woff2");
const FONT = join(
  import.meta.dir,
  "..",
  "node_modules/@fontsource/noto-sans-egyptian-hieroglyphs/files/noto-sans-egyptian-hieroglyphs-egyptian-hieroglyphs-400-normal.woff2",
);

/** Egyptian Hieroglyphs + Format Controls + Extended-A. */
const inBlock = (cp: number) => cp >= 0x13000 && cp <= 0x143ff;

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(tsx?|css)$/.test(name)) yield path;
  }
}

const glyphs = new Set<string>();
for (const file of files(SRC)) {
  for (const ch of readFileSync(file, "utf8")) {
    if (inBlock(ch.codePointAt(0)!)) glyphs.add(ch);
  }
}

const text = [...glyphs].sort().join("");
const subset = await subsetFont(readFileSync(FONT), text, { targetFormat: "woff2" });
writeFileSync(OUT, subset);
console.log(`${glyphs.size} signs → ${OUT} (${(subset.length / 1024).toFixed(1)} KB)`);
