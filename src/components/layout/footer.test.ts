import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = readFileSync("src/components/layout/SiteFooter.tsx", "utf8");

test("the footer signs off with the full bronze lockup, once, in a box of its own proportions", () => {
  expect(src).toMatch(/<LogoPicture alt=\{site\.event\.name\} sizes=\{FOOTER_LOGO_SIZES\} priority=\{false\} \/>/);
  expect(src.match(/<LogoPicture/g)).toHaveLength(1);
  expect(src).not.toMatch(/kind="name"|wordmark/i);
  expect(src).toMatch(/aspect-\[2334\/597\]/);
});

test("the logo is the footer's last thing, its lower half cut by the page's edge", () => {
  // Half its box's height (92vw wide, 2334 × 597) below the edge; the footer clips it.
  expect(src).toMatch(/<footer className="[^"]*\boverflow-hidden\b/);
  expect(src).toMatch(/-mb-\[11\.77vw\] aspect-\[2334\/597\] w-\[92vw\]/);
  expect((92 * 597) / 2334 / 2).toBeCloseTo(11.77, 2);
  expect(src.indexOf("<LogoPicture")).toBeGreaterThan(src.indexOf("site.footer.copyright"));
});
