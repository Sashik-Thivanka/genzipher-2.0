import * as THREE from "three";
import type { Quality } from "@/lib/quality";
import {
  capitalTexture,
  corniceTexture,
  floorTexture,
  frondTexture,
  glowTexture,
  moonTexture,
  reliefTextures,
  sculptureTexture,
  skyTexture,
  starCeilingTexture,
} from "./textures";
import { withTempleShading } from "./shaders";

const CONTACT = { contact: true };
const FLAT = { contact: false };

/** Wait a frame: texture painting is split up so it never blocks scrolling for long. */
export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Run a painter generator, one stage per frame. */
async function staged<T>(gen: Generator<void, T, void>) {
  let step = gen.next();
  while (!step.done) {
    await frame();
    step = gen.next();
  }
  return step.value;
}

/**
 * The world's materials, created once and shared. Lambert for stone, sand
 * and sculpture (cheap, matte, right for sandstone and granite); Phong only
 * where metal must catch light. Height maps exist on the high tier only.
 */
export async function createMaterials(q: Quality) {
  const size = q.textureSize;
  const wall = await staged(reliefTextures(size, "wall", q.bump));
  await frame();
  const frieze = await staged(reliefTextures(size, "frieze", q.bump));
  await frame();
  const cornice = corniceTexture(size / 2);
  const capital = capitalTexture(size / 2);
  await frame();
  const sculpture = sculptureTexture(size / 2);
  await frame();
  const floor = floorTexture(size / 2);
  await frame();
  const stars = starCeilingTexture(size / 2);
  await frame();
  const sky = skyTexture(size / 2);
  const moon = moonTexture();
  const frond = frondTexture();
  const glow = glowTexture();

  const stone = withTempleShading(new THREE.MeshLambertMaterial({ map: wall.map, color: "#f4e4c6" }), CONTACT);
  const friezeStone = withTempleShading(new THREE.MeshLambertMaterial({ map: frieze.map, color: "#f4e4c6" }), CONTACT);
  if (wall.height && frieze.height) {
    stone.bumpMap = wall.height;
    stone.bumpScale = 2.2;
    friezeStone.bumpMap = frieze.height;
    friezeStone.bumpScale = 2.4;
  }

  const textures = [wall.map, wall.height, frieze.map, frieze.height, cornice, capital, sculpture, floor, stars, sky, moon, frond, glow].filter(
    (t): t is THREE.CanvasTexture => t !== null,
  );

  return {
    stone,
    frieze: friezeStone,
    painted: withTempleShading(new THREE.MeshLambertMaterial({ map: cornice }), CONTACT),
    capital: withTempleShading(new THREE.MeshLambertMaterial({ map: capital }), CONTACT),
    granite: withTempleShading(new THREE.MeshLambertMaterial({ map: sculpture, color: "#a8857c" }), CONTACT),
    statue: withTempleShading(new THREE.MeshLambertMaterial({ map: sculpture, color: "#e6c896" }), CONTACT),
    ceiling: withTempleShading(new THREE.MeshLambertMaterial({ map: stars }), FLAT),
    floor: withTempleShading(new THREE.MeshLambertMaterial({ map: floor, color: "#e2cfb0" }), FLAT),
    wood: new THREE.MeshLambertMaterial({ map: sculpture, color: "#5a3e28" }),
    trunk: new THREE.MeshLambertMaterial({ map: sculpture, color: "#4a3523" }),
    frond: new THREE.MeshLambertMaterial({ map: frond, alphaTest: 0.45, side: THREE.DoubleSide }),
    gold: new THREE.MeshPhongMaterial({ color: "#c9982c", specular: "#ffe7a8", shininess: 70, emissive: "#3b2405" }),
    carnelian: new THREE.MeshPhongMaterial({
      color: "#a8301f",
      specular: "#ffb39a",
      shininess: 50,
      emissive: "#2a0603",
      flatShading: true,
    }),
    sky,
    moon,
    glow,
    textures,
  };
}

export type Materials = Awaited<ReturnType<typeof createMaterials>>;

export function disposeMaterials(m: Materials) {
  m.textures.forEach((t) => t.dispose());
  Object.values(m).forEach((v) => {
    if (v instanceof THREE.Material) v.dispose();
  });
}
