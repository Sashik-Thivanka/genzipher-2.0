/**
 * The photographed textures' names and URLs, and their download. Free of three.js, so the page can
 * start the photos at first paint, while the 3D chunk is still on its way; scene/images.ts wraps the
 * bitmaps in textures once three.js is in.
 */
export const IMAGE_SETS = ["sand", "sandstone", "granite", "tablet"] as const;
export const IMAGE_MAPS = ["color", "height"] as const;
export type ImageSetName = (typeof IMAGE_SETS)[number];
export type ImageMap = (typeof IMAGE_MAPS)[number];
export type ImageSize = 2048 | 1024;
export type ImageKey = `${ImageSetName}/${ImageMap}`;

export const imageUrl = (set: ImageSetName, size: ImageSize, map: ImageMap) => `/textures/${set}/${size}/${map}.avif`;

const started = new Map<ImageSize, Record<ImageKey, Promise<ImageBitmap>>>();

/**
 * Download and decode every photo of one size (decoded off the main thread, as ImageBitmaps,
 * flipped at decode time since ImageBitmap textures ignore flipY). Started once per size: later
 * calls return the same promises, one per image.
 */
export function startImageFetch(size: ImageSize): Record<ImageKey, Promise<ImageBitmap>> {
  let all = started.get(size);
  if (all) return all;
  all = {} as Record<ImageKey, Promise<ImageBitmap>>;
  for (const set of IMAGE_SETS) {
    for (const map of IMAGE_MAPS) {
      all[`${set}/${map}`] = fetch(imageUrl(set, size, map))
        .then((res) => {
          if (!res.ok) throw new Error(`${res.status} ${res.url}`);
          return res.blob();
        })
        .then((blob) => createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }));
      // Started early, maybe for nothing (the scene can still turn out to be off): a failure is
      // reported to whoever awaits the image, never as an unhandled rejection.
      all[`${set}/${map}`].catch(() => {});
    }
  }
  started.set(size, all);
  return all;
}
