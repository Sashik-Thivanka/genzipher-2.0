"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * The pointer in normalised device coordinates, for hover effects in the
 * scene. The page lies over the canvas, so the canvas never gets pointer
 * events: this listens on the window. Fine pointers only; null until the
 * pointer first moves (and always on touch screens).
 */
export function usePointerNdc() {
  const pointer = useRef<THREE.Vector2 | null>(null);
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      pointer.current ??= new THREE.Vector2();
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return pointer;
}
