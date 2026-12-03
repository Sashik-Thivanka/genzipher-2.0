import { expect, test } from "bun:test";
import { site } from "@/content/site";
import { nextMilestone } from "./milestones";

const ats = site.journey.milestones.map((m) => m.at);

test("the introductory session is next before Dec 19", () => {
  expect(nextMilestone(ats, Date.parse("2026-12-03T12:00:00+05:30"))).toBe(0);
});

test("moves on once a milestone starts", () => {
  expect(nextMilestone(ats, Date.parse("2026-12-19T19:00:01+05:30"))).toBe(1);
});

test("none after the final starts", () => {
  expect(nextMilestone(ats, Date.parse("2027-01-30T08:00:01+05:30"))).toBe(-1);
});
