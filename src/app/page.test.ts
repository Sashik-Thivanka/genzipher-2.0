import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const page = readFileSync("src/app/page.tsx", "utf8");
const section = (name: string) => readFileSync(`src/components/sections/${name}.tsx`, "utf8");

test("the page's main clips what crosses its sides, so receding text never widens a phone's page", () => {
  // body's own clip reaches the viewport as `hidden`, which a phone still lays out past (the prizes
  // footnote, scaled as it recedes, widened the page to 399 px on a 390 px phone).
  expect(page).toMatch(/<main id="main" className="[^"]*\boverflow-x-clip\b/);
});

test("only the last three chapters have a veil, on the left; those over the sunrise deepen it", () => {
  for (const name of ["Partners", "Faq", "Contact"]) expect(section(name)).toMatch(/<Chapter [^>]*veil="left"/);
  for (const name of ["Faq", "Contact"]) expect(section(name)).toMatch(/<Chapter [^>]*veil="left"[^>]*\bdeep\b/);
  for (const name of ["About", "Call", "Journey", "Format", "Prizes"]) expect(section(name)).not.toMatch(/\bveil=|data-veil/);
  expect(page).toContain("<StageVeil />");
});

test("no section sits in a card or panel: text lies on the scene with its own halo", () => {
  for (const name of ["About", "Call", "Journey", "Format", "Prizes", "Partners", "Faq", "Contact"]) {
    expect(section(name)).not.toMatch(/\bbg-\[rgb\(var\(--veil-rgb\)|\bbackdrop-blur/);
  }
  expect(section("Contact")).not.toMatch(/<li [^>]*\brounded-lg\b/);
});

test("Register's copy alone has a soft gradient behind it, edgeless, and brighter body text", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const rule = css.match(/\n\.call-backdrop \{([^}]*)\}/)?.[1] ?? "";
  // A radial gradient of the scene's dark that fades out inside its box: no edge, border or corner.
  expect(rule).toMatch(/radial-gradient\([\s\S]*rgb\(var\(--veil-rgb\) \/ 0\.6\d\)[\s\S]*transparent 66%/);
  // Centred in its box, and transparent before the nearest edge (an edge's midpoint lies at 1/√2 ≈ 71% of
  // the way to a corner), or the gradient ends in a hard line at the box's edge.
  expect(rule).toMatch(/ellipse at 50% 50%/);
  const fade = Number(rule.match(/transparent (\d+)%/)?.[1]);
  expect(fade / 100).toBeLessThan(Math.SQRT1_2);
  expect(rule).not.toMatch(/border|box-shadow|backdrop-filter|border-radius/);
  expect(section("Call")).toMatch(/<div aria-hidden data-depth data-call-backdrop className="call-backdrop" \/>/);
  expect(section("Call")).toMatch(/className="lead [^"]*font-medium text-\[var\(--gz-text-on-slate\)\]"/);
  for (const name of ["About", "Journey", "Format", "Prizes", "Partners", "Faq", "Contact"]) expect(section(name)).not.toContain("call-backdrop");
});
