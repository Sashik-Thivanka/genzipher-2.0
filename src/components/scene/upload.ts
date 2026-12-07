import type * as THREE from "three";
import { frame, workBudget } from "./staged";

const TEXTURE_SLOTS = ["map", "bumpMap", "alphaMap", "emissiveMap"] as const;

/** Every texture `root`'s materials use, including shader-material uniforms and textures bound by shader patches. */
export function sceneTextures(root: THREE.Object3D) {
  const found = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mats = (obj as THREE.Mesh).material;
    for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
      for (const key of TEXTURE_SLOTS) {
        const tex = (m as unknown as Record<string, THREE.Texture | null>)[key];
        if (tex?.isTexture) found.add(tex);
      }
      for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) {
        if ((u.value as THREE.Texture | null)?.isTexture) found.add(u.value);
      }
      // Bound by a shader patch (see patchedTextures in shaders.ts).
      for (const t of (m.userData.gzTextures as THREE.Texture[] | undefined) ?? []) found.add(t);
    }
  });
  return [...found];
}

/** Upload textures to the GPU, as many per frame as the frame's budget allows. False if cancelled. */
export async function uploadTextures(gl: THREE.WebGLRenderer, textures: Iterable<THREE.Texture>, cancelled: () => boolean) {
  let start = performance.now();
  for (const tex of textures) {
    if (cancelled()) return false;
    if (performance.now() - start >= workBudget()) {
      await frame();
      start = performance.now();
    }
    gl.initTexture(tex);
  }
  return !cancelled();
}
