"use client";

import { useThree } from "@react-three/fiber";
import { createContext, type ReactNode, useLayoutEffect, useRef } from "react";
import type * as THREE from "three";
import type { BehindQueue } from "./queue";
import { frame } from "./staged";
import { sceneTextures, uploadTextures } from "./upload";

/** The world's build queue for everything behind the hero (see queue.ts); null outside the world. */
export const BehindContext = createContext<BehindQueue | null>(null);

/**
 * A part built after the reveal: it mounts hidden, its shaders compile in parallel and its
 * textures upload within the frame budget, and only then does it show, so adding it never
 * stalls a frame. (three compiles hidden objects too; only lights must be visible.)
 */
export function Reveal({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const group = useRef<THREE.Group>(null);
  const done = useRef(onReady);
  useLayoutEffect(() => {
    done.current = onReady;
  });

  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    let cancelled = false;
    g.visible = false;
    (async () => {
      // Compile in the next frame, not in the task that mounted the part.
      await frame();
      if (cancelled) return;
      try {
        await gl.compileAsync(g, camera, scene);
      } catch {
        gl.compile(g, camera, scene);
      }
      if (!(await uploadTextures(gl, sceneTextures(g), () => cancelled))) return;
      // The world's shadows re-render only when the key light moves (Atmosphere): this part casts now.
      g.visible = true;
      gl.shadowMap.needsUpdate = true;
      done.current();
    })();
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera]);

  return <group ref={group}>{children}</group>;
}
