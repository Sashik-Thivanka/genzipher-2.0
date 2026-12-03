import * as THREE from "three";

/**
 * The world's photographed textures (CC0, Poly Haven; see
 * public/textures/LICENSE.md). Each set has a colour map and a greyscale
 * height map (used as a bump map: the stone is matte Lambert, so roughness
 * and normal maps would cost bytes and show nothing), at 2048 for the high
 * tier and 1024 for the low tier. The painted reliefs, joints and hieroglyphs are
 * still drawn at runtime, now over these photographs.
 */
export const IMAGE_SETS = ["sand", "sandstone", "granite", "tablet"] as const;
export const IMAGE_MAPS = ["color", "height"] as const;
export type ImageSetName = (typeof IMAGE_SETS)[number];
export type ImageMap = (typeof IMAGE_MAPS)[number];
export type ImageSize = 2048 | 1024;

export type ImageSet = { color: THREE.Texture; height: THREE.Texture };
export type ImageSets = Record<ImageSetName, ImageSet>;

export const imageUrl = (set: ImageSetName, size: ImageSize, map: ImageMap) => `/textures/${set}/${size}/${map}.avif`;

/**
 * Download and decode every set (off the main thread, as ImageBitmaps).
 * `onEach` runs as each image lands, for the preloader.
 */
export async function loadImageSets(size: ImageSize, onEach?: () => void): Promise<ImageSets> {
  const loader = new THREE.ImageBitmapLoader();
  // Flip at decode time: ImageBitmap textures ignore flipY.
  loader.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const load = (set: ImageSetName, map: ImageMap) =>
    loader.loadAsync(imageUrl(set, size, map)).then((bitmap: ImageBitmap) => {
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
