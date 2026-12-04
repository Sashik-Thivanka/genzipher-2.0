import type { CSSProperties, ReactNode } from "react";

/**
 * Copy the 3D world carves into stone. It stays in the page for screen
 * readers, search and the no-WebGL path, and turns transparent while the live
 * world shows the carving (see globals.css). `id` names the carved surface.
 */
export function CarvedCopy({ id, children, className = "", style }: { id: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div data-carved={id} className={className} style={style}>
      {children}
    </div>
  );
}
