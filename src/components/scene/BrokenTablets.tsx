"use client";

import { useEffect, useMemo } from "react";
import { brokenTabletGeometry } from "./broken";
import { CarvedFace } from "./carve/CarvedFace";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { duneHeight } from "./Desert";
import { driftGeometry } from "./drift";
import { type Face, PARTNER_BANK, PARTNER_FACE, PARTNER_TABLETS } from "./layout";
import type { Materials } from "./materials";
import { createSandMaterial } from "./shaders";

/** Even seeds drop their fragments to the left, odd to the right: outward from the pairs' middle. */
const seedFor = (index: number) => 10 + index;

/**
 * Chapter 7: outside the east door at dawn, four tablets lie broken and
 * half-buried, tipped back in the sand, one per partner category, each
 * carved with its category and who (if anyone yet) fills it. The pieces of
 * their lost tops lie beside them; sand has drifted against their feet.
 */
export function BrokenTablets({ materials: m, carve }: { materials: Materials; carve: CarveTier }) {
  const sand = useMemo(() => createSandMaterial(m.sandPhoto), [m.sandPhoto]);
  const drift = useMemo(() => driftGeometry(), []);
  const tablets = useMemo(
    () =>
      PARTNER_TABLETS.map((t) => ({
        t,
        surface: SURFACES.find((s) => s.id === `partner-${t.index}`)!,
        stone: { build: (face: Face) => brokenTabletGeometry(face, seedFor(t.index)).slab, material: m.tabletStone },
        // Every class shares one face size, so the fragments are built once.
        fragments: brokenTabletGeometry(PARTNER_FACE.wide, seedFor(t.index)).fragments,
      })),
    [m.tabletStone],
  );
  useEffect(
    () => () => {
      tablets.forEach((x) => x.fragments.dispose());
      drift.dispose();
      sand.mat.dispose();
    },
    [tablets, drift, sand],
  );

  const bankGround = duneHeight(PARTNER_BANK.x, PARTNER_BANK.z);
  return (
    <group>
      {/* The bank of sand the rear pair stand in. */}
      <mesh
        geometry={drift}
        material={sand.mat}
        position={[PARTNER_BANK.x, bankGround, PARTNER_BANK.z]}
        scale={[PARTNER_BANK.halfX, PARTNER_BANK.height, PARTNER_BANK.halfZ]}
        receiveShadow
      />
      {tablets.map(({ t, surface, stone, fragments }) => {
        const [rx, ry, rz] = surface.rotation;
        const ground = duneHeight(t.x, t.z);
        return (
          <group key={t.index}>
            <CarvedFace surface={surface} createMaterial={m.createCarved} base={m.tabletPhoto.map.image as ImageBitmap} carve={carve} stone={stone} />
            <group position={surface.center} rotation={[rx, ry, rz, "YXZ"]}>
              <mesh geometry={fragments} material={m.tabletStone} castShadow receiveShadow />
            </group>
            {/* Sand banked behind the slab. */}
            <group position={[t.x, ground, t.z]} rotation-y={ry}>
              <mesh geometry={drift} material={sand.mat} position={[0.3, 0, -0.9]} scale={[1.6, 0.5, 1.2]} receiveShadow />
            </group>
          </group>
        );
      })}
    </group>
  );
}
