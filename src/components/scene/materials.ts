import * as THREE from "three";
import type { Quality } from "@/lib/quality";
import type { ImageSets } from "./images";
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
import { type Detail, withTempleShading } from "./shaders";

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

/** A photo's mean colour, so detail can divide it out and keep the painted hue. */
function meanColor(tex: THREE.Texture) {
  const { c, ctx } = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    return { c, ctx: c.getContext("2d", { willReadFrequently: true })! };
  })();
  ctx.drawImage(tex.image as CanvasImageSource, 0, 0, c.width, c.height);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < px.length; i += 4) {
    r += px[i];
    g += px[i + 1];
    b += px[i + 2];
  }
  const n = (px.length / 4) * 255;
  // Means are in the texture's sRGB space; the shader samples linear values, so convert.
  return new THREE.Color().setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
}

/**
 * The world's materials, created once and shared. Lambert for stone, sand
 * and sculpture (cheap, matte, right for sandstone and granite); Phong only
 * where metal must catch light. Height maps exist on the high tier only.
 */
export async function createMaterials(q: Quality, images: ImageSets) {
  const size = q.textureSize;
  const mean = {
    sand: meanColor(images.sand.color),
    sandstone: meanColor(images.sandstone.color),
    granite: meanColor(images.granite.color),
    tablet: meanColor(images.tablet.color),
  };
  const detail = (set: keyof typeof mean, scale: number, mix: number): Detail => ({ map: images[set].color, mean: mean[set], scale, mix });
  const SANDSTONE = detail("sandstone", 2.4, 0.75);
  const GRANITE = detail("granite", 1.6, 0.7);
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

  const stone = withTempleShading(new THREE.MeshLambertMaterial({ map: wall.map, color: "#f4e4c6" }), { contact: true, detail: SANDSTONE });
  const friezeStone = withTempleShading(new THREE.MeshLambertMaterial({ map: frieze.map, color: "#f4e4c6" }), {
    contact: true,
    detail: SANDSTONE,
  });
  if (wall.height && frieze.height) {
    stone.bumpMap = wall.height;
    stone.bumpScale = 2.2;
    friezeStone.bumpMap = frieze.height;
    friezeStone.bumpScale = 2.4;
  }

  // Statues: sandstone sphinxes, darker quartzite colossi, and the striped cloth both wear.
  const statue = withTempleShading(new THREE.MeshLambertMaterial({ map: carved.map, color: "#e8d3ac" }), { contact: true, detail: SANDSTONE });
  const granite = withTempleShading(new THREE.MeshLambertMaterial({ map: carved.map, color: "#a89480" }), { contact: true, detail: GRANITE });
  const nemes = withTempleShading(new THREE.MeshLambertMaterial({ map: cloth.map, color: "#f2e6d0" }), CONTACT);
  // Anubis: dark polished stone that catches the oculus light along its back and ears.
  const basalt = withTempleShading(
    new THREE.MeshPhongMaterial({ map: carved.map, color: "#4a413a", specular: "#6b5c4c", shininess: 28 }),
    { contact: true, detail: detail("granite", 1.2, 0.35) },
  );
  // Obelisks: one stone each, inscribed down every face.
  const obelisk = withTempleShading(new THREE.MeshLambertMaterial({ map: monolith.map, color: "#f0dcbd" }), { contact: true, detail: SANDSTONE });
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
    painted: withTempleShading(new THREE.MeshLambertMaterial({ map: cornice }), { contact: true, detail: detail("sandstone", 2.4, 0.45) }),
    capital: withTempleShading(new THREE.MeshLambertMaterial({ map: capital }), { contact: true, detail: detail("sandstone", 2.4, 0.45) }),
    granite,
    statue,
    nemes,
    basalt,
    obelisk,
    ceiling: withTempleShading(new THREE.MeshLambertMaterial({ map: stars }), FLAT),
    floor: withTempleShading(new THREE.MeshLambertMaterial({ map: floor, color: "#e2cfb0" }), { contact: false, detail: detail("sandstone", 3, 0.6) }),
    /** Plain dressed stone for the bodies of stelae, door slabs, pillars and partner tablets. */
    tabletStone: withTempleShading(new THREE.MeshLambertMaterial({ color: "#dcc6a2" }), { contact: true, detail: detail("tablet", 2.2, 0.75) }),
    /** A fresh material for one carved panel: it gets that panel's carving maps (see CarvedFace). */
    createCarved: () => withTempleShading(new THREE.MeshLambertMaterial({ color: "#cdb48f" }), { contact: true }),
    /** Weathered stone for carved faces (stelae, door slabs, pillars, partner tablets). */
    tabletPhoto: { map: images.tablet.color, height: images.tablet.height, mean: mean.tablet },
    tabletDetail: detail("tablet", 2.2, 0.7),
    sandPhoto: { map: images.sand.color, height: images.sand.height, mean: mean.sand },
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
