import * as THREE from "three";
import type { Quality } from "@/lib/quality";
import {
  capitalTexture,
  corniceTexture,
  floorTexture,
  frondTexture,
  glowTexture,
  moonTexture,
  nemesTextures,
  obeliskTextures,
  reliefTextures,
  sculptureTexture,
  skyTexture,
  starCeilingTexture,
  statueTextures,
} from "./textures";
import { withTempleShading } from "./shaders";

const CONTACT = { contact: true };
const FLAT = { contact: false };

/** Wait a frame: texture painting is split up so it never blocks scrolling for long. */
export const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Run a painter (or sculptor) generator, one stage per frame. */
export async function staged<T>(gen: Generator<void, T, void>) {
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
  const carved = await staged(statueTextures(size / 2, q.bump));
  await frame();
  const cloth = await staged(nemesTextures(size / 2, q.bump));
  await frame();
  const monolith = await staged(obeliskTextures(size / 4, q.bump));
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

  // Statues: sandstone sphinxes, darker quartzite colossi, and the striped cloth both wear.
  const statue = withTempleShading(new THREE.MeshLambertMaterial({ map: carved.map, color: "#e8d3ac" }), CONTACT);
  const granite = withTempleShading(new THREE.MeshLambertMaterial({ map: carved.map, color: "#a89480" }), CONTACT);
  const nemes = withTempleShading(new THREE.MeshLambertMaterial({ map: cloth.map, color: "#f2e6d0" }), CONTACT);
  // Anubis: dark polished stone that catches the oculus light along its back and ears.
  const basalt = withTempleShading(
    new THREE.MeshPhongMaterial({ map: carved.map, color: "#4a413a", specular: "#6b5c4c", shininess: 28 }),
    CONTACT,
  );
  // Obelisks: one stone each, inscribed down every face.
  const obelisk = withTempleShading(new THREE.MeshLambertMaterial({ map: monolith.map, color: "#f0dcbd" }), CONTACT);
  if (monolith.height) {
    obelisk.bumpMap = monolith.height;
    obelisk.bumpScale = 2.0;
  }
  if (carved.height && cloth.height) {
    statue.bumpMap = granite.bumpMap = basalt.bumpMap = carved.height;
    statue.bumpScale = granite.bumpScale = 1.4;
    basalt.bumpScale = 0.8;
    nemes.bumpMap = cloth.height;
    nemes.bumpScale = 1.8;
  }

  const textures = [
    wall.map,
    wall.height,
    frieze.map,
    frieze.height,
    cornice,
    capital,
    sculpture,
    carved.map,
    carved.height,
    cloth.map,
    cloth.height,
    monolith.map,
    monolith.height,
    floor,
    stars,
    sky,
    moon,
    frond,
    glow,
  ].filter(
    (t): t is THREE.CanvasTexture => t !== null,
  );

  return {
    stone,
    frieze: friezeStone,
    painted: withTempleShading(new THREE.MeshLambertMaterial({ map: cornice }), CONTACT),
    capital: withTempleShading(new THREE.MeshLambertMaterial({ map: capital }), CONTACT),
    granite,
    statue,
    nemes,
    basalt,
    obelisk,
    ceiling: withTempleShading(new THREE.MeshLambertMaterial({ map: stars }), FLAT),
    floor: withTempleShading(new THREE.MeshLambertMaterial({ map: floor, color: "#e2cfb0" }), FLAT),
    wood: new THREE.MeshLambertMaterial({ map: sculpture, color: "#5a3e28" }),
    trunk: new THREE.MeshLambertMaterial({ map: sculpture, color: "#4a3523" }),
    frond: new THREE.MeshLambertMaterial({ map: frond, alphaTest: 0.45, side: THREE.DoubleSide }),
    gold: new THREE.MeshPhongMaterial({ color: "#c9982c", specular: "#ffe7a8", shininess: 70, emissive: "#3b2405" }),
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
