"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { journey } from "@/lib/journey";
import { CarvedFace } from "./carve/CarvedFace";
import type { Face } from "./carve/layout";
import { SURFACES } from "./carve/surfaces";
import type { CarveTier } from "./carve/texels";
import { channelGeometry, doorClock, doorOpen, FITTINGS, keepCarving, sillGeometry, sinkAt, slabGeometry } from "./door";
import { DOOR, DOOR_FACE, DOOR_FACE_Y, DOOR_Z, gateIgnition } from "./layout";
import type { Materials } from "./materials";
import { withTempleShading } from "./shaders";
import { doorTexture } from "./textures";

const DOORS = SURFACES.filter((s) => s.id.startsWith("door-"));
/** The slab front's painted stone, in texels per metre. */
const FRONT_PX_PER_M = 96;

type Props = { materials: Materials; carve: CarveTier; still: boolean };

/**
 * Chapter 4: six stone slabs sealing the corridor's doors, each carved with
 * its milestone, strapped in bronze and painted with a winged sun. Through the
 * second half of a door's stop, the camera standing at its reading spot, the
 * slab sinks into a slot in the floor, riding in grooves up its jambs, and
 * the camera walks on through the open doorway. Scrolling back raises it
 * exactly (everything is a function of the scroll, and of camera z as a
 * backstop: see doorOpen).
 */
export function Doors({ materials: m, carve, still }: Props) {
  const shared = useMemo(() => {
    const tallest = Math.max(DOOR_FACE.wide.h, DOOR_FACE.tall.h) / 2;
    const map = doorTexture({
      width: 2 * DOOR.halfW,
      height: DOOR.height,
      pxPerM: FRONT_PX_PER_M,
      panelTop: DOOR_FACE_Y + tallest + FITTINGS.bead.w,
      panelFoot: DOOR_FACE_Y - tallest - FITTINGS.bead.w,
      straps: FITTINGS.straps,
      strapH: FITTINGS.strap.h,
    });
    return {
      map,
      front: withTempleShading(new THREE.MeshLambertMaterial({ map }), { contact: true, detail: m.tabletDetail }),
      bronze: new THREE.MeshPhongMaterial({ color: "#6f4b27", specular: "#d9ad6a", shininess: 55, emissive: "#160c05" }),
      channel: new THREE.MeshLambertMaterial({ color: "#140c06" }),
    };
  }, [m.tabletDetail]);
  const doors = useMemo(
    () =>
      DOORS.map((surface, i) => ({
        surface,
        z: DOOR_Z[i],
        stone: {
          build: (face: Face) => slabGeometry(face),
          material: [shared.front, m.tabletStone, shared.bronze] as THREE.Material[],
        },
        channel: channelGeometry(DOOR_Z[i]),
        sill: sillGeometry(DOOR_Z[i]),
      })),
    [m.tabletStone, shared],
  );
  useEffect(
    () => () => {
      for (const d of doors) {
        d.channel.dispose();
        d.sill.dispose();
      }
    },
    [doors],
  );
  useEffect(
    () => () => {
      shared.map.dispose();
      shared.front.dispose();
      shared.bronze.dispose();
      shared.channel.dispose();
    },
    [shared],
  );

  const slabs = useRef<(THREE.Group | null)[]>([]);
  // A door that is down frees its carving's textures; walking back paints it again.
  const [kept, setKept] = useState<readonly boolean[]>(() => DOORS.map(() => true));
  const keptNow = useRef(kept);
  const open = useRef(DOORS.map(() => 0));

  useFrame(({ camera }) => {
    const cz = camera.position.z;
    doors.forEach((d, i) => {
      const t = doorOpen(doorClock(journey.scroll, journey.doorHolds[i], journey.viewport), d.z, cz);
      // Reduced motion: shut until the camera cuts past, then down.
      open.current[i] = still ? (t > 0.5 ? 1 : 0) : t;
      const slab = slabs.current[i];
      if (slab) {
        slab.position.y = -sinkAt(open.current[i]);
        slab.visible = open.current[i] < 1;
      }
    });
    if (open.current.some((t, i) => keepCarving(t) !== keptNow.current[i])) {
      keptNow.current = open.current.map(keepCarving);
      setKept(keptNow.current);
    }
  });

  return (
    <group>
      {doors.map((d, i) => (
        <group key={d.surface.id}>
          <group
            ref={(g) => {
              slabs.current[i] = g;
            }}
          >
            <CarvedFace
              surface={d.surface}
              createMaterial={m.createCarved}
              base={m.tabletPhoto.map.image as ImageBitmap}
              carve={carve}
              paint={kept[i]}
              // Lit for reading once its lamps are, so it never shows through the copy ahead of it.
              ignition={(cz) => gateIgnition(d.z, cz)}
              stone={d.stone}
            />
          </group>
          <mesh geometry={d.channel} material={shared.channel} />
          <mesh geometry={d.sill} material={shared.bronze} />
        </group>
      ))}
    </group>
  );
}
