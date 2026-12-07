"use client";

import { useMemo } from "react";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { type Face, STELA } from "./layout";
import type { Materials } from "./materials";
import { stelaGeometry } from "./stela";

const ROUNDS = SURFACES.filter((s) => s.id.startsWith("round-"));

/** Chapter 5: the two rounds, carved on stelae either side of the aisle before Anubis. */
export function RoundStelae({ materials: m, carve }: { materials: Materials; carve: CarveTier }) {
  const stones = useMemo(
    () => ROUNDS.map((_, i) => ({ build: (face: Face) => stelaGeometry(face, STELA.depth, 31 + i * 7), material: m.tabletStone })),
    [m.tabletStone],
  );
  // The hall is lit by its torches and the oculus alone: the stelae glow a little more than those outside.
  return (
    <group>
      {ROUNDS.map((s, i) => (
        <CarvedFace key={s.id} surface={s} createMaterial={m.createCarved} base={m.tabletPhoto.map.image as ImageBitmap} carve={carve} stone={stones[i]} glow={0.75} />
      ))}
    </group>
  );
}
