import * as THREE from "three";
import type { Quality } from "@/lib/quality";
import { floorTexture, glowTexture, reliefTexture, starCeilingTexture } from "./textures";

/**
 * The world's few materials, created once and shared. Lambert for stone and
 * sand (cheap, matte, right for sandstone); Phong only where metal must
 * catch light. Bump maps reuse the colour textures, so they cost no memory.
 */
export function createMaterials(q: Quality) {
  const relief = reliefTexture(q.textureSize, "wall");
  const frieze = reliefTexture(q.textureSize, "frieze");
  const stars = starCeilingTexture(q.textureSize / 2);
  const floor = floorTexture(q.textureSize / 2);
  const glow = glowTexture();

  const stone = new THREE.MeshLambertMaterial({ map: relief, color: "#f3e2c2" });
  const friezeStone = new THREE.MeshLambertMaterial({ map: frieze, color: "#f3e2c2" });
  if (q.bump) {
    stone.bumpMap = relief;
    stone.bumpScale = 1.4;
    friezeStone.bumpMap = frieze;
    friezeStone.bumpScale = 1.6;
  }

  return {
    stone,
    frieze: friezeStone,
    ceiling: new THREE.MeshLambertMaterial({ map: stars }),
    floor: new THREE.MeshLambertMaterial({ map: floor, color: "#d8c3a2" }),
    plain: new THREE.MeshLambertMaterial({ color: "#c49d68" }),
    gold: new THREE.MeshPhongMaterial({
      color: "#c9982c",
      specular: "#ffe7a8",
      shininess: 70,
      emissive: "#3b2405",
    }),
    carnelian: new THREE.MeshPhongMaterial({
      color: "#a8301f",
      specular: "#ffb39a",
      shininess: 50,
      emissive: "#2a0603",
      flatShading: true,
    }),
    glow,
    textures: [relief, frieze, stars, floor, glow],
  };
}

export type Materials = ReturnType<typeof createMaterials>;

export function disposeMaterials(m: Materials) {
  m.textures.forEach((t) => t.dispose());
  [m.stone, m.frieze, m.ceiling, m.floor, m.plain, m.gold, m.carnelian].forEach((mat) => mat.dispose());
}
