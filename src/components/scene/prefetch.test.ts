import { afterAll, beforeAll, expect, test } from "bun:test";

const fetched: string[] = [];
const real = { fetch: globalThis.fetch, bitmap: (globalThis as { createImageBitmap?: unknown }).createImageBitmap };

beforeAll(() => {
  globalThis.fetch = (async (url: string) => {
    fetched.push(url);
    return new Response(new Blob(["x"]));
  }) as typeof fetch;
  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = async () => ({ width: 1, height: 1 });
});
afterAll(() => {
  globalThis.fetch = real.fetch;
  (globalThis as { createImageBitmap?: unknown }).createImageBitmap = real.bitmap;
});

test("startImageFetch fetches each image once per size", async () => {
  const { startImageFetch } = await import("./prefetch");
  await Promise.all(Object.values(startImageFetch(1024)));
  await Promise.all(Object.values(startImageFetch(1024)));
  expect(fetched.length).toBe(8);
  expect(new Set(fetched).size).toBe(8);
  expect(fetched).toContain("/textures/sand/1024/color.avif");

  await Promise.all(Object.values(startImageFetch(2048)));
  expect(fetched.length).toBe(16);
  expect(fetched).toContain("/textures/tablet/2048/height.avif");
});

test("prefetch stays free of three.js", async () => {
  const src = await Bun.file(new URL("./prefetch.ts", import.meta.url)).text();
  expect(src).not.toMatch(/from "three"/);
});
