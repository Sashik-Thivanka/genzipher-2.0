"use client";

import { useEffect, useMemo } from "react";
import { anubisGeometry } from "./geometry";
import { ANUBIS } from "./layout";
import type { Materials } from "./materials";

type Props = { materials: Materials };

/**
 * Anubis in the Hall of Ma'at: the jackal recumbent on his shrine, standing
 * in the shaft of light from the oculus where the hearts were weighed. Three
 * draw calls: dark stone, gilding and the carved chest.
 */
export function Anubis({ materials: m }: Props) {
  const geo = useMemo(() => anubisGeometry(), []);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  return (
    <group position={[ANUBIS.x, 0, ANUBIS.z]} scale={ANUBIS.scale}>
      <mesh geometry={geo.jackal} material={m.basalt} castShadow receiveShadow />
      <mesh geometry={geo.gold} material={m.gold} castShadow />
      <mesh geometry={geo.chest} material={m.frieze} castShadow receiveShadow />
    </group>
  );
}
