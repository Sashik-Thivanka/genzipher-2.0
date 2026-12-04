"use client";

import { Fragment, useRef, type ElementType } from "react";
import { parseAccents } from "@/lib/accents";
import { SCRAMBLE_GLYPHS } from "@/lib/glyphs";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { afterPreloader } from "@/lib/loading";

type Props = {
  text: string;
  as?: ElementType;
  id?: string;
  className?: string;
  /** Seconds for the full decode. */
  duration?: number;
  /** "mount" decodes immediately, "view" when scrolled into view, "hover" on each hover. */
  trigger?: "mount" | "view" | "hover";
  /** Seconds to wait before a mount decode starts. */
  delay?: number;
};


const randomGlyph = () => SCRAMBLE_GLYPHS[(Math.random() * SCRAMBLE_GLYPHS.length) | 0];
const scramble = (chars: string[], keep: number) =>
  chars.map((c, i) => (i < keep ? c : randomGlyph())).join("");

/**
 * Text that starts as hieroglyphs and resolves left to right into its real
 * letters.
 *
 * Each word is its own inline box: the real word stays in the flow, sizes the
 * box and is what screen readers get; while a decode runs it goes transparent
 * and an aria-hidden overlay shows the scramble, clipped to that word. Words
 * wrap exactly like the real heading, so multi-line titles decode in place and
 * layout never shifts. Before JS (and with reduced motion) the real text shows.
 */
export function DecodeText({ text, as: Tag = "span", id, className = "", duration = 1.2, trigger = "mount", delay = 0 }: Props) {
  const root = useRef<HTMLElement>(null);
  const words = parseAccents(text);

  const { contextSafe } = useGSAP(
    (_, safe) => {
      if (!root.current || trigger === "hover" || prefersReducedMotion()) return;
      const overlays = overlaysOf(root.current);
      // Waiting for scroll: start scrambled so the reveal reads as a decode.
      if (trigger === "view") {
        overlays.forEach((o) => (o.el.textContent = scramble(o.chars, 0)));
        root.current.toggleAttribute("data-decoding", true);
      }
      const el = root.current;
      if (trigger === "view") decode(el, overlays, duration, el, delay);
      // A decode on mount waits for the preloader, so it plays where it can be seen.
      else return afterPreloader(safe!(() => decode(el, overlays, duration, null, delay)));
    },
    { dependencies: [text, duration, trigger, delay], scope: root },
  );

  const onHover = contextSafe((e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (!prefersReducedMotion()) decode(el, overlaysOf(el), duration * 0.6, null, 0);
  });

  return (
    <Tag
      ref={root}
      id={id}
      className={`decode ${className}`}
      onMouseEnter={trigger === "hover" ? onHover : undefined}
    >
      {words.map(({ word, accent }, i) => (
        <Fragment key={`${i}-${word}`}>
          <span className={`relative inline-block max-w-full ${accent ? "accent" : ""}`}>
            <span className="decode-real">{word}</span>
            <span
              aria-hidden
              data-decode-word
              className="decode-overlay pointer-events-none absolute inset-0 overflow-hidden whitespace-nowrap"
            >
              {word}
            </span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}

type Overlay = { el: HTMLElement; chars: string[]; offset: number };

function overlaysOf(root: HTMLElement): Overlay[] {
  let offset = 0;
  return Array.from(root.querySelectorAll<HTMLElement>("[data-decode-word]")).map((el) => {
    const chars = Array.from(el.previousElementSibling?.textContent ?? "");
    const o = { el, chars, offset };
    offset += chars.length;
    return o;
  });
}

/** One live decode per element: re-hover restarts cleanly instead of stacking tweens. */
const running = new WeakMap<HTMLElement, gsap.core.Tween>();

function decode(root: HTMLElement, overlays: Overlay[], duration: number, scrollTrigger: HTMLElement | null, delay: number) {
  running.get(root)?.kill();
  overlays.forEach((o) => delete o.el.dataset.done);
  const total = overlays.reduce((n, o) => n + o.chars.length, 0);
  const state = { p: 0 };
  const tween = gsap.to(state, {
    p: 1,
    duration,
    delay,
    ease: "power1.inOut",
    scrollTrigger: scrollTrigger ? { trigger: scrollTrigger, start: "top 82%", once: true } : undefined,
    onStart: () => root.toggleAttribute("data-decoding", true),
    onUpdate: () => {
      const keep = Math.floor(state.p * total);
      for (const o of overlays) {
        if (keep >= o.offset + o.chars.length && o.el.dataset.done) continue;
        o.el.textContent = scramble(o.chars, keep - o.offset);
        if (keep >= o.offset + o.chars.length) o.el.dataset.done = "1";
      }
    },
    onComplete: () => {
      overlays.forEach((o) => {
        o.el.textContent = o.chars.join("");
        delete o.el.dataset.done;
      });
      root.toggleAttribute("data-decoding", false);
    },
  });
  running.set(root, tween);
}
