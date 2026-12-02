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
  if (now !== null && now >= target) return <p className="text-sm leading-snug text-secondary">{closed}</p>;
  const parts = split(target - (now ?? target));
  const date = new Date(target).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex flex-wrap items-center gap-3" role="timer" aria-label={`${label} ${date}`}>
      <p className="label mr-2 max-w-[7rem] text-secondary">{label}</p>
      {/* Countdown Unit (design system): a surface tile, the value in serif, the unit as an overline. */}
      {parts.map((p) => (
        <p key={p.key} className="flex w-[5.5rem] flex-col items-center gap-2 rounded-lg border border-line bg-surface px-3 py-4">
          <span className="display tabular text-[2.5rem] leading-none tracking-normal text-primary">{now === null ? "––" : String(p.value).padStart(2, "0")}</span>
          <span className="label text-secondary">{p.label}</span>
        </p>
      ))}
    </div>
  );
}
