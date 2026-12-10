"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { nextMilestone } from "@/lib/milestones";

/**
 * The journey list's live mark: the next milestone by date (the one still to
 * come) has its date set in gold. The date check runs on the client, so a
 * prerendered page never goes stale.
 */
export function GateProgress() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const list = marker.current?.parentElement?.querySelector<HTMLElement>("[data-gates]");
    if (!list) return;
    const next = nextMilestone(site.journey.milestones.map((m) => m.at), Date.now());
    const gates = Array.from(list.querySelectorAll<HTMLElement>("[data-gate]"));
    gates.forEach((g, i) => g.classList.toggle("is-next", i === next));
  }, []);

  return <span ref={marker} hidden />;
}
