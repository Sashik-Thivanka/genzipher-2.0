import type { ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import type { VeilKind } from "@/lib/stage";

type Props = {
  id: ChapterId;
  /** Page order (the chapter index). */
  index: number;
  /**
   * Which side of the view the fixed veil darkens while this chapter is on screen. Only the last three
   * chapters have one; without it the text sits straight on the scene with its own halo.
   */
  veil?: VeilKind;
  children: ReactNode;
  className?: string;
  /** Viewport heights of scroll the camera holds still on this chapter's shot (for reading a carving). */
  hold?: number;
  /** The chapter's text sits over a bright sky (the sunrise): its veil darkens further. */
  deep?: boolean;
};

/**
 * A chapter of the journey: one section and one camera shot. Blocks inside
 * marked `data-depth` move with the camera (see lib/stage); the veil keeps
 * them legible over the scene.
 */
export function Chapter({ id, index, veil, hold, deep, children, className = "" }: Props) {
  return (
    <section id={id} data-chapter={index} data-chapter-hold={hold} data-veil={veil} data-veil-deep={deep || undefined} aria-labelledby={`${id}-title`} className={`relative ${className}`}>
      {children}
    </section>
  );
}
