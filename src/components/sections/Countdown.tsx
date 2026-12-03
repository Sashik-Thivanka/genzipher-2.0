"use client";

import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { timeLeft } from "@/lib/countdown";

const KEYS = ["days", "hours", "minutes", "seconds"] as const;

/**
 * The hero's countdown to the current milestone (`site.countdown`): days,
 * hours, minutes and seconds, as the design system's Countdown Units. Holds
 * at zero once the target passes, until the next milestone is set by hand.
 * Screen readers get the label and the date once, not a ticking clock.
 */
export function Countdown() {
  const c = site.countdown;
  const target = Date.parse(c.target);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  const left = timeLeft(target, now ?? target);
  const date = new Date(target).toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <p className="label max-w-[8rem] text-secondary">
        {c.label}
        <span className="sr-only"> {date}, Sri Lanka time</span>
      </p>
      <div aria-hidden className="flex gap-1.5 sm:gap-3">
        {KEYS.map((k, i) => (
          <p key={k} className="flex w-[4.75rem] flex-col items-center gap-1.5 rounded-lg border border-line bg-surface/80 px-1 py-3 sm:w-[5.25rem] sm:py-4">
            <span className="display tabular text-[1.75rem] leading-none tracking-normal text-primary sm:text-[2.25rem]">
              {now === null ? "––" : String(left[k]).padStart(2, "0")}
            </span>
            <span className="label-micro text-secondary">{c.units[i]}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
