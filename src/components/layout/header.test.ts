import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = readFileSync("src/components/layout/SiteHeader.tsx", "utf8");

test("the header's logo is the bronze logo, small, and links home", () => {
  expect(src).toMatch(/<LogoPicture alt="" kind="name" sizes=\{HEADER_LOGO_SIZES\} priority=\{false\} \/>/);
  expect(src).not.toMatch(/Wordmark/);
  expect(src).toMatch(/href="#top"/);
  expect(src).toMatch(/aria-label=\{`\$\{site\.event\.name\}, back to top`\}/);
  // Its box keeps the logo's own proportions.
  expect(src).toMatch(/aspect-\[2334\/392\]/);
});

test("the header's logo waits for the hero's to scroll away, and shows for the menu and keyboard focus", () => {
  expect(src).toMatch(/pastHero \|\| open \? "opacity-100" : "opacity-0"/);
  expect(src).toMatch(/focus-visible:opacity-100/);
});
