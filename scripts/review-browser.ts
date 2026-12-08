/**
 * The browser the review scripts drive. Development only.
 *
 * Playwright's own headless Chromium when it is installed: Helium bundles uBlock Origin, which on every
 * fresh profile compiles its filter lists alongside the page and then reloads it, 12-26 s in.
 * GZ_BROWSER overrides both.
 */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function reviewBrowser(): string {
  if (process.env.GZ_BROWSER) return process.env.GZ_BROWSER;
  const root = join(homedir(), ".cache/ms-playwright");
  const dir = existsSync(root) ? readdirSync(root).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop() : undefined;
  const shell = dir && join(root, dir, "chrome-headless-shell-linux64/chrome-headless-shell");
  return shell && existsSync(shell) ? shell : "/opt/helium-browser-bin/helium";
}
