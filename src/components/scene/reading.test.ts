import { expect, test } from "bun:test";
import * as THREE from "three";
import { readingLevel, veilReading, withReadingLight } from "./reading";
import { withTempleShading } from "./shaders";

test("a carving is lit for reading at its stop, and goes dark between stops", () => {
  expect(readingLevel(5, 5)).toBe(1);
  expect(readingLevel(5.1, 5)).toBe(1);
  expect(readingLevel(4.9, 5)).toBe(1);
  expect(readingLevel(6, 5)).toBe(0);
  const mid = readingLevel(5.5, 5);
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(1);
  expect(readingLevel(5, 5, 0.3)).toBeCloseTo(0.3, 9);
});

test("the reading light adds the surface's own colour, after the temple shading", () => {
  const { mat, uniform } = withReadingLight(withTempleShading(new THREE.MeshLambertMaterial(), { contact: false }));
  const shader = {
    uniforms: {} as Record<string, THREE.IUniform>,
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  } as unknown as THREE.WebGLProgramParametersWithUniforms;
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms.gzRead).toBe(uniform);
  expect(shader.fragmentShader).toContain("uniform vec3 gzRead;");
  const add = shader.fragmentShader.indexOf("outgoingLight += diffuseColor.rgb * gzRead;");
  expect(add).toBeGreaterThan(-1);
  expect(add).toBeLessThan(shader.fragmentShader.indexOf("#include <opaque_fragment>"));
  // The visitor's lamp (temple shading) is still there.
  expect(shader.fragmentShader).toContain("gzLamp");
  expect(mat.customProgramCacheKey()).toBe("gzTemple:0:0:read");
});

test("only a face whose stone carries its copy asks the page's veil to yield", () => {
  const carried = { painted: true, current: true, legible: true, still: false };
  expect(veilReading(0.8, carried)).toBe(0.8);
  // Copy on the page (too small or too faint on this screen): the veil keeps it readable.
  expect(veilReading(0.8, { ...carried, legible: false })).toBeNull();
  // Not painted yet, or painted for another screen shape: the page still shows the copy.
  expect(veilReading(0.8, { ...carried, painted: false })).toBeNull();
  expect(veilReading(0.8, { ...carried, current: false })).toBeNull();
  // Reduced motion reads the copy on the veil.
  expect(veilReading(0.8, { ...carried, still: true })).toBeNull();
});
