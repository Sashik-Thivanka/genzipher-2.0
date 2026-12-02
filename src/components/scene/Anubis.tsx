"use client";

import { ANUBIS } from "./layout";
import type { Materials } from "./materials";
import type { Statues } from "./statues";

type Props = { materials: Materials; /** The sculpted statue (statues.ts owns and disposes it). */ geo: Statues["anubis"] };

/**
 * Anubis in the Hall of Ma'at: the jackal recumbent on his shrine, standing
 * in the shaft of light from the oculus where the hearts were weighed. Three
 * draw calls: dark stone, gilding and the carved chest.
 */
export function Anubis({ materials: m, geo }: Props) {
  return (
    <group position={[ANUBIS.x, 0, ANUBIS.z]} scale={ANUBIS.scale}>
      <mesh geometry={geo.jackal} material={m.basalt} castShadow receiveShadow />
      <mesh geometry={geo.gold} material={m.gold} castShadow />
      <mesh geometry={geo.chest} material={m.frieze} castShadow receiveShadow />
    </group>
  );
}
