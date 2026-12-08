/**
 * Walk the live page stop by stop, and profile its load. Development only.
 *
 *   bun scripts/review-walk.ts [baseUrl] --size 390x844 --quality low [--mobile] [--cpu 4]
 *                              [--out dir] [--no-shots] [--only door,round] [--params a=1&b=2]
 *
 * One browser, one page: this machine (and the user) allow one browser at a time. Writes
 * report.json (load timeline, performance marks, long tasks, transfer sizes, console errors) and,
 * unless --no-shots, a screenshot at every stop: each chapter's composed shot, each door
 * ([data-gate]) and each named waypoint ([data-waypoint]).
 *
 * Times in the report are milliseconds after the HTML's first byte, so a headless browser's own
 * start-up stall doesn't count.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const PW = join(homedir(), ".npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs");
// Playwright's own headless Chromium when it is installed: Helium bundles uBlock Origin, which on every
// fresh profile compiles its filter lists alongside the page and then reloads it, 12-26 s in.
const shell = (() => {
  const root = join(homedir(), ".cache/ms-playwright");
  const dir = existsSync(root) ? readdirSync(root).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop() : undefined;
  const bin = dir && join(root, dir, "chrome-headless-shell-linux64/chrome-headless-shell");
  return bin && existsSync(bin) ? bin : undefined;
})();
const BROWSER = process.env.GZ_BROWSER ?? shell ?? "/opt/helium-browser-bin/helium";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:3100";
const [w, h] = (flag("size") ?? "390x844").split("x").map(Number);
const quality = flag("quality") ?? "low";
const mobile = args.includes("--mobile");
const cpu = Number(flag("cpu") ?? 1);
const shots = !args.includes("--no-shots");
const only = flag("only")?.split(",");
const extra = flag("params");
const out = flag("out") ?? join(process.env.CLAUDE_SCRATCHPAD ?? tmpdir(), "review-walk", `${w}x${h}-${quality}`);
mkdirSync(out, { recursive: true });

const { chromium } = await import(PW);
const browser = await chromium.launch({ executablePath: BROWSER, args: ["--use-gl=angle", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
await context.addInitScript(() => {
  const g = window as unknown as { __gzLong: number[][] };
  g.__gzLong = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) g.__gzLong.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
});
const page = await context.newPage();
const errors: string[] = [];
page.on("console", (m: { type: () => string; text: () => string }) => {
  if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()}: ${m.text()}`);
});
page.on("pageerror", (e: Error) => errors.push(`pageerror: ${e.message}`));
page.on("response", (r: { status: () => number; url: () => string }) => {
  if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
});

// Open a small file on the same origin first, so the real load doesn't swap renderer processes
// (which detaches the frame under CPU throttling), and warm the GPU process there: a fresh headless
// browser can stall its first frames for many seconds, which would otherwise count against the page.
await page.goto(`${base}/brand/mark.svg`, { timeout: 60_000 });
await page.evaluate(
  () =>
    new Promise<void>((resolve) => {
      (document.createElementNS("http://www.w3.org/1999/xhtml", "canvas") as HTMLCanvasElement).getContext("webgl2");
      let n = 0;
      const tick = () => (++n >= 30 ? resolve() : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    }),
);
if (cpu > 1) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
}

errors.length = 0; // the warm-up file's own favicon 404
// Every document the page loads from here on: more than one means something reloaded it mid-run.
let documents = 0;
page.on("domcontentloaded", () => documents++);
const started = Date.now();
// ?debug exposes the renderer in production, so the report can count triangles.
const url = `${base}/?quality=${quality}&debug${extra ? `&${extra}` : ""}`;
// Under CPU throttling headless Chromium now and then aborts the page's request: try once more.
await page.goto(url, { waitUntil: "commit", timeout: 60_000 }).catch(() => page.goto(url, { waitUntil: "commit", timeout: 60_000 }));

// Load timeline: preloader phase and scene state, polled every 100 ms (in page time).
const phases: { key: string; at: number }[] = [];
for (let i = 0; i < 1800; i++) {
  const s = await page
    .evaluate(() => ({
      key: `${document.documentElement.dataset.scene ?? "-"}|${document.querySelector(".preloader")?.getAttribute("data-phase") ?? "none"}`,
      at: Math.round(performance.now()),
    }))
    .catch(() => null);
  if (s && phases[phases.length - 1]?.key !== s.key) phases.push(s);
  if (s?.key === "ready|none") break;
  await page.waitForTimeout(100);
}
await page.waitForTimeout(4000);

const load = await page.evaluate(() => {
  const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  // Zero is the HTML's first byte: headless browsers can stall for seconds before it.
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const first = nav?.responseStart ?? Math.min(...res.map((r) => r.startTime));
  const sum = (test: (r: PerformanceResourceTiming) => boolean) => res.filter(test).reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0);
  const long = (window as unknown as { __gzLong: number[][] }).__gzLong;
  return {
    firstRequest: Math.round(first),
    fcp: Math.round((performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0) - first),
    marks: performance.getEntriesByType("mark").map((m) => [m.name, Math.round(m.startTime - first)] as const),
    longTasks: long.map(([s, d]) => [s - Math.round(first), d]).sort((a, b) => b[1] - a[1]).slice(0, 15),
    bytes: {
      js: sum((r) => r.name.endsWith(".js")),
      css: sum((r) => r.name.endsWith(".css")),
      fonts: sum((r) => /\.woff2?$/.test(r.name)),
      images: sum((r) => /\.(avif|webp|png|jpe?g|svg)/.test(r.name)),
      total: sum(() => true),
    },
    resources: res.map((r) => [r.name.replace(location.origin, ""), Math.round(r.startTime - first), Math.round(r.responseEnd - first)] as const),
    triangles: (window as unknown as { __gzRenderer?: { info: { render: { triangles: number } } } }).__gzRenderer?.info.render.triangles ?? null,
  };
});
const timeline = phases.map((p) => ({ key: p.key, at: p.at - load.firstRequest }));

const stops: { name: string; y: number }[] = await page.evaluate(() => {
  const vh = innerHeight;
  const sy = scrollY;
  const max = document.documentElement.scrollHeight - vh;
  const list: { name: string; y: number }[] = [];
  // Chapter stops are the page's own anchors (lib/journey, exposed with ?debug); the centre rule is a fallback.
  const anchors = (window as unknown as { __gzJourney?: { anchors: number[] } }).__gzJourney?.anchors;
  document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((el, i) => {
    const r = (el.querySelector("[data-chapter-anchor]") ?? el).getBoundingClientRect();
    const y = anchors?.[i] ?? (i === 0 ? 0 : Math.min(max, Math.max(0, r.top + sy + r.height / 2 - vh / 2)));
    list.push({ name: `ch${i}-${el.id}`, y });
  });
  const waypoint = (el: Element, name: string) => {
    const hold = (Number(el.getAttribute("data-hold")) || 0) * vh;
    list.push({ name, y: el.getBoundingClientRect().top + sy - vh * 0.62 + hold / 2 });
  };
  document.querySelectorAll("[data-gate]").forEach((el, i) => waypoint(el, `door${i + 1}`));
  document.querySelectorAll<HTMLElement>("[data-waypoint]").forEach((el) => waypoint(el, el.dataset.waypoint!));
  return list.sort((a, b) => a.y - b.y);
});

// At each stop: the veil's strength (lib/stage) and which carved copy is on the stone.
const probe = () =>
  page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    const veil = Object.fromEntries(["even", "left", "right", "center", "bottom"].map((k) => [k, Number(css.getPropertyValue(`--veil-${k}`)) || 0]));
    const carved = Array.from(document.querySelectorAll<HTMLElement>("[data-carved]"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      })
      .map((el) => `${el.dataset.carved}:${el.dataset.legible ?? "-"}`);
    // Wayfinding: the header's and the rail's current chapter, and the phone's door counter if showing.
    const text = (sel: string) => document.querySelector(sel)?.textContent?.trim().replace(/\s+/g, " ") ?? null;
    const counter = Array.from(document.querySelectorAll<HTMLElement>("p[aria-hidden]")).find((p) => /^Door \d/.test(p.textContent ?? ""));
    const way = {
      header: text('header [aria-current="true"]'),
      rail: text('nav[aria-label="Journey"] [aria-current="step"]'),
      door: counter && getComputedStyle(counter).opacity !== "0" && getComputedStyle(counter).display !== "none" ? counter.textContent : null,
    };
    // Triangles in the last frame (shadow passes included); needs the renderer exposed (?debug in production).
    const tri = (window as unknown as { __gzRenderer?: { info: { render: { triangles: number } } } }).__gzRenderer?.info.render.triangles ?? null;
    return { veil, carved, way, tri };
  });
const seen: Record<string, Awaited<ReturnType<typeof probe>>> = {};

if (shots) {
  let n = 0;
  for (const s of stops) {
    n++;
    if (only && !only.some((o) => s.name.includes(o))) continue;
    await page.evaluate((y: number) => window.scrollTo(0, y), s.y);
    await page.waitForTimeout(3200);
    await page.screenshot({ path: join(out, `${String(n).padStart(2, "0")}-${s.name}.png`) });
    seen[s.name] = await probe();
  }
}

const reloads = documents - 1;
const report = { size: `${w}x${h}`, quality, mobile, cpu, browser: BROWSER, reloads, wallMs: Date.now() - started, timeline, ...load, errors: errors.slice(0, 40), stops, seen };
writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify({ out, timeline, fcp: load.fcp, marks: load.marks, longTasks: load.longTasks.slice(0, 6), bytes: load.bytes, triangles: load.triangles, errors: errors.length, reloads }));
