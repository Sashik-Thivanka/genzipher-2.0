import type * as THREE from "three";
import { anubisGeometry, sphinxGeometry } from "./geometry";
import { staged } from "./staged";

type Built<G> = G extends (...args: never[]) => Generator<void, infer R, void> ? R : never;

export type Statues = {
  sphinx: Built<typeof sphinxGeometry>;
  anubis: Built<typeof anubisGeometry>;
};

/** Sculpt the sphinx a few milliseconds per frame, before the reveal (see sculpt.ts). `res` is the tier's sculpting cell scale. */
export const buildSphinx = (res: number): Promise<Statues["sphinx"]> => staged(sphinxGeometry(res));

/** Sculpt Anubis, after the reveal: he stands in the hall, out of the hero's sight. */
export const buildAnubis = (res: number): Promise<Statues["anubis"]> => staged(anubisGeometry(res));

export function disposeGeometries(set: Record<string, THREE.BufferGeometry>) {
  Object.values(set).forEach((g) => g.dispose());
}
