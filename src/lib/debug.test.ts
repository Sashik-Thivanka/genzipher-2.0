import { expect, test } from "bun:test";
import { exposeForReview } from "./debug";

test("the renderer is exposed for review in development, and in production only with ?debug", () => {
  expect(exposeForReview("development", "")).toBe(true);
  expect(exposeForReview("production", "")).toBe(false);
  expect(exposeForReview("production", "?quality=low")).toBe(false);
  expect(exposeForReview("production", "?quality=low&debug")).toBe(true);
  expect(exposeForReview("production", "?debug=1")).toBe(true);
});
