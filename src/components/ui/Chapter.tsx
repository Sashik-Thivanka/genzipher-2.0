import type { ReactNode } from "react";
import type { ChapterId } from "@/content/site";
import type { VeilKind } from "@/lib/stage";

type Props = {
  id: ChapterId;
  /** Page order (the chapter index). */
  index: number;
  /** Which side of the view the fixed veil darkens while this chapter is on screen. */
  veil: VeilKind;
  children: ReactNode;
  className?: string;
};

/**
 * A chapter of the journey: one section and one camera shot. Blocks inside
 * marked `data-depth` move with the camera (see lib/stage); the veil keeps
 * them legible over the scene.
 */
export function Chapter({ id, index, veil, children, className = "" }: Props) {
  return (
    <section id={id} data-chapter={index} data-veil={veil} aria-labelledby={`${id}-title`} className={`relative ${className}`}>
      {children}
    </section>
  );
}
