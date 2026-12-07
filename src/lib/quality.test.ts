import { expect, test } from "bun:test";
import { hintTier } from "./quality";

test("hintTier: a capable desktop is high", () => {
  expect(hintTier({ cores: 8, memory: 8, coarse: false, smallScreen: false })).toBe("high");
});

test("hintTier: four cores or less is low", () => {
  expect(hintTier({ cores: 4, memory: 8, coarse: false, smallScreen: false })).toBe("low");
});

test("hintTier: little memory is low", () => {
  expect(hintTier({ cores: 8, memory: 4, coarse: false, smallScreen: false })).toBe("low");
});

test("hintTier: a phone is low", () => {
  expect(hintTier({ cores: 8, memory: 8, coarse: true, smallScreen: true })).toBe("low");
});
