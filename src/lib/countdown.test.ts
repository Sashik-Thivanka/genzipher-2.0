import { expect, test } from "bun:test";
import { timeLeft } from "./countdown";

const T = Date.parse("2026-12-12T10:00:00+05:30");

test("counts whole days, hours, minutes and seconds", () => {
  expect(timeLeft(T, Date.parse("2026-12-03T10:00:00+05:30"))).toEqual({ days: 9, hours: 0, minutes: 0, seconds: 0 });
  expect(timeLeft(T, T - 1000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 });
  expect(timeLeft(T, T - (26 * 3600 + 61) * 1000)).toEqual({ days: 1, hours: 2, minutes: 1, seconds: 1 });
});

test("holds at zero after the target", () => {
  expect(timeLeft(T, T + 5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
});

test("timeLeft is time-zone independent", () => {
  // The same instant written in two zones gives the same answer.
  expect(timeLeft(T, Date.parse("2026-12-11T23:30:00Z"))).toEqual(timeLeft(T, Date.parse("2026-12-12T05:00:00+05:30")));
});
