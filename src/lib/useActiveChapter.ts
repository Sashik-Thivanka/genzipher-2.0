"use client";

import { useSyncExternalStore } from "react";
import { journey, subscribeActive } from "./journey";

/** Index of the chapter currently on screen (0 during SSR). */
export function useActiveChapter() {
  return useSyncExternalStore(
    subscribeActive,
    () => journey.active,
    () => 0,
  );
}
