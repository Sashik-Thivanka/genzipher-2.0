import * as THREE from "three";

/** A low drift of sand: a squashed dome, paler on its crest. */
export function driftGeometry() {
  const g = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const crest = new THREE.Color("#d8bd92");
  const foot = new THREE.Color("#a5845c");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(foot).lerp(crest, pos.getY(i));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}
