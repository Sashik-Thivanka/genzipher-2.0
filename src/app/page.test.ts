import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const page = readFileSync("src/app/page.tsx", "utf8");
const section = (name: string) => readFileSync(`src/components/sections/${name}.tsx`, "utf8");

test("the page's main clips what crosses its sides, so receding text never widens a phone's page", () => {
  // body's own clip reaches the viewport as `hidden`, which a phone still lays out past (the prizes
  // footnote, scaled as it recedes, widened the page to 399 px on a 390 px phone).
  expect(page).toMatch(/<main id="main" className="[^"]*\boverflow-x-clip\b/);
});

test("the chapters over the sunrise's glare deepen their veil", () => {
  // --veil-deep darkens the left veil and the phones' even veil (globals.css), so these use the left one.
  for (const name of ["Faq", "Contact"]) expect(section(name)).toMatch(/<Chapter [^>]*veil="left"[^>]*\bdeep\b/);
});
