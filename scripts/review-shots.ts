/**
 * Review screenshots: every chapter's composed shot at every test viewport,
 * and optionally a live-resize run. Development only.
 *
 *   bun scripts/review-shots.ts [baseUrl] [--out dir] [--sizes 1440x900,390x844] [--chapters 0,1] [--resize] [--quality high|low]
 *
 * Uses playwright-core from the npx cache and the browser review-browser picks.
 */
import { mkdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { reviewBrowser } from "./review-browser";

const PW = join(homedir(), ".npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs");
const BROWSER = reviewBrowser();
const VIEWPORTS = ["360x740", "390x844", "844x390", "768x1024", "1280x800", "1440x900", "1920x1080", "2560x1440"];

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const out = flag("out") ?? join(process.env.CLAUDE_SCRATCHPAD ?? tmpdir(), "review-shots");
const sizes = (flag("sizes")?.split(",") ?? VIEWPORTS).map((s) => s.split("x").map(Number) as [number, number]);
const quality = flag("quality") ?? "high";
mkdirSync(out, { recursive: true });

const { chromium } = await import(PW);
const browser = await chromium.launch({ executablePath: BROWSER, args: ["--use-gl=angle", "--ignore-gpu-blocklist"] });

type Page = {
  goto: (url: string, o?: { waitUntil?: string; timeout?: number }) => Promise<unknown>;
  reload: (o?: { waitUntil?: string }) => Promise<unknown>;
  waitForFunction: (f: () => boolean, a?: unknown, o?: { timeout: number }) => Promise<unknown>;
};
const isReady = () => document.documentElement.dataset.scene === "ready";
/**
 * Load a page and wait for the live world. Headless GPU start-up sometimes
 * stalls a fresh browser for half a minute: give it 40 s, then reload once.
 */
async function open(page: Page, url: string) {
  await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
  try {
    await page.waitForFunction(isReady, undefined, { timeout: 40_000 });
  } catch {
    await page.reload({ waitUntil: "commit" });
    await page.waitForFunction(isReady, undefined, { timeout: 60_000 });
  }
}

if (args.includes("--resize")) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await open(page, `${base}/?quality=${quality}`);
  const chapters: number = await page.evaluate(() => document.querySelectorAll("[data-chapter]").length);
  for (let c = 1; c < chapters; c++) {
    await page.evaluate((i: number) => document.querySelector(`[data-chapter="${i}"]`)?.scrollIntoView({ block: "center" }), c);
    for (const [w, h] of [[1440, 900], [390, 844], [844, 390], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(1800);
      await page.screenshot({ path: join(out, `resize-ch${c}-${w}x${h}.png`) });
    }
  }
  await page.close();
} else {
  const only = flag("chapters")?.split(",").map(Number);
  for (const [w, h] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await open(page, `${base}/?quality=${quality}&shot=0`);
    const chapters: number = await page.evaluate(() => document.querySelectorAll("[data-chapter]").length);
    for (let c = 0; c < chapters; c++) {
      if (only && !only.includes(c)) continue;
      await open(page, `${base}/?quality=${quality}&shot=${c}`);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(out, `ch${c}-${w}x${h}.png`) });
    }
    await page.close();
  }
}
await browser.close();
console.log(`screenshots in ${out}`);
