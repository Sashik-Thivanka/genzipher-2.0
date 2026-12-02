import type * as THREE from "three";
import { anubisGeometry, sphinxGeometry } from "./geometry";
import { frame, staged } from "./materials";

type Built<G> = G extends (...args: never[]) => Generator<void, infer R, void> ? R : never;

export type Statues = {
  sphinx: Built<typeof sphinxGeometry>;
  anubis: Built<typeof anubisGeometry>;
};

/**
 * Sculpt the sphinx and Anubis a few milliseconds per frame, before the world
 * mounts (see sculpt.ts). `res` is the tier's sculpting cell scale.
 */
export async function buildStatues(res: number): Promise<Statues> {
  const sphinx = await staged(sphinxGeometry(res));
  await frame();
  const anubis = await staged(anubisGeometry(res));
  return { sphinx, anubis };
}

export function disposeStatues(s: Statues) {
  const all: THREE.BufferGeometry[] = [...Object.values(s.sphinx), ...Object.values(s.anubis)];
  all.forEach((g) => g.dispose());
}
