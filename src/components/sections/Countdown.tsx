"use client";

import { useEffect, useState } from "react";

type Props = {
  to: string;
  label: string;
  /** Shown instead of the clock once the deadline has passed. */
  closed: string;
};

const UNITS = [
  { key: "d", label: "Days", ms: 86_400_000 },
  { key: "h", label: "Hours", ms: 3_600_000 },
  { key: "m", label: "Minutes", ms: 60_000 },
] as const;

function split(remaining: number) {
  let rest = Math.max(0, remaining);
  return UNITS.map((u) => {
    const value = Math.floor(rest / u.ms);
    rest -= value * u.ms;
    return { ...u, value };
  });
}

/**
 * Days, hours and minutes to a deadline. Minute resolution on purpose: it
 * updates twice a minute instead of re-rendering every second. Once the
 * deadline passes it says so instead of sitting at zero.
 */
export function Countdown({ to, label, closed }: Props) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (Number.isNaN(target)) return null;
  if (now !== null && now >= target) return <p className="text-sm leading-snug text-papyrus/75">{closed}</p>;
  const parts = split(target - (now ?? target));
  const date = new Date(target).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex items-end gap-6" role="timer" aria-label={`${label} ${date}`}>
      <p className="label max-w-[7rem] text-sandstone">{label}</p>
      {parts.map((p) => (
        <p key={p.key} className="flex flex-col">
          <span className="display tabular text-4xl text-papyrus">{now === null ? "––" : String(p.value).padStart(2, "0")}</span>
          <span className="label mt-1.5 text-sandstone">{p.label}</span>
        </p>
      ))}
    </div>
  );
}
