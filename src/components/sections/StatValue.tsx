"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

type Props = { value: number; prefix?: string; suffix?: string; display?: string };

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/**
 * A figure that counts up once when it scrolls into view. The final value is
 * server-rendered, so it reads correctly without JS and with reduced motion;
 * the width is reserved by the final value, so counting never shifts layout.
 */
export function StatValue({ value, prefix = "", suffix = "", display }: Props) {
  const out = useRef<HTMLSpanElement>(null);
  const final = display ?? fmt(value);

  useGSAP(() => {
    if (display || !out.current) return;
    const el = out.current;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const state = { n: 0 };
      el.textContent = fmt(0);
      gsap.to(state, {
        n: value,
        duration: 1.8,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
        onUpdate: () => {
          el.textContent = fmt(state.n);
        },
      });
      return () => {
        el.textContent = final;
      };
    });
  });

  return (
    <span className="tabular relative inline-grid">
      {/* Invisible final value reserves the width; the live value sits on top. */}
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {prefix ? <Mark>{prefix}</Mark> : null}
        {final}
        {suffix ? <Mark>{suffix}</Mark> : null}
      </span>
      <span className="col-start-1 row-start-1">
        {prefix ? <Mark>{prefix}</Mark> : null}
        <span ref={out}>{final}</span>
        {suffix ? <Mark>{suffix}</Mark> : null}
      </span>
    </span>
  );
}

/** Units and prefixes ("Rs", "h", "Top") sit small beside the figure. */
function Mark({ children }: { children: string }) {
  return <span className="mx-[0.12em] align-[0.6em] text-[0.4em] tracking-[0.1em] text-papyrus/70">{children.trim()}</span>;
}
