import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = readFileSync("src/components/layout/SiteFooter.tsx", "utf8");

test("the footer's logo is the bronze logo, like the header's, in a box of its own proportions", () => {
  expect(src).toMatch(/<LogoPicture alt=\{site\.event\.name\} kind="name" sizes=\{FOOTER_LOGO_SIZES\} priority=\{false\} \/>/);
  expect(src).not.toMatch(/Wordmark/);
  expect(src).toMatch(/aspect-\[2334\/392\]/);
});
