import * as THREE from "three";
import { IMAGE_MAPS, IMAGE_SETS, type ImageMap, type ImageSetName, type ImageSize, startImageFetch } from "./prefetch";

/**
 * The world's photographed textures (CC0, Poly Haven; see
 * public/textures/LICENSE.md). Each set has a colour map and a greyscale
 * height map (used as a bump map: the stone is matte Lambert, so roughness
 * and normal maps would cost bytes and show nothing), at 2048 for the high
 * tier and 1024 for the low tier. The painted reliefs, joints and hieroglyphs are
 * still drawn at runtime, now over these photographs.
 */
export { IMAGE_MAPS, IMAGE_SETS, imageUrl } from "./prefetch";
export type { ImageMap, ImageSetName, ImageSize } from "./prefetch";

export type ImageSet = { color: THREE.Texture; height: THREE.Texture };
export type ImageSets = Record<ImageSetName, ImageSet>;

/**
 * Wrap every set's photos in textures, downloading them if the page hasn't started to already.
 * `onEach` runs as each image lands, for the preloader.
 */
export async function loadImageSets(size: ImageSize, onEach?: () => void): Promise<ImageSets> {
  const bitmaps = startImageFetch(size);
  const load = (set: ImageSetName, map: ImageMap) =>
    bitmaps[`${set}/${map}`].then((bitmap) => {
      const tex = new THREE.Texture(bitmap);
      tex.colorSpace = map === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      tex.flipY = false;
      tex.needsUpdate = true;
      onEach?.();
      return tex;
    });
  const entries = await Promise.all(
    IMAGE_SETS.map(async (set) => {
      const [color, height] = await Promise.all(IMAGE_MAPS.map((map) => load(set, map)));
      return [set, { color, height }] as const;
    }),
  );
  return Object.fromEntries(entries) as ImageSets;
}

export function disposeImageSets(sets: ImageSets) {
  for (const set of Object.values(sets)) for (const tex of Object.values(set)) tex.dispose();
}
