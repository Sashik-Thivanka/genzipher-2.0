/**
 * Sponsors' logos for the partners' monument, loaded once per URL. A logo that fails to load is
 * left off its stone (null), and the carving goes ahead without it.
 */
const cache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadLogo(src: string): Promise<HTMLImageElement | null> {
  let p = cache.get(src);
  if (!p) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    p = img.decode().then(
      () => img,
      () => null,
    );
    cache.set(src, p);
  }
  return p;
}

/** The largest box of `aspect` (width / height) inside `box`, centred in it. */
export function containBox(box: { x: number; y: number; w: number; h: number }, aspect: number) {
  const w = Math.min(box.w, box.h * aspect);
  const h = w / aspect;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}
