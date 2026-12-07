import { expect, test } from "bun:test";
import * as THREE from "three";
import { createSandMaterial, withTempleShading } from "./shaders";
import { sceneTextures } from "./upload";

const tex = () => new THREE.Texture();

test("sceneTextures finds textures bound only in a shader patch", () => {
  const sand = { map: tex(), height: tex(), mean: new THREE.Color(1, 1, 1) };
  const detail = { map: tex(), mean: new THREE.Color(1, 1, 1), scale: 1, mix: 0.5 };
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(), createSandMaterial(sand).mat));
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(), withTempleShading(new THREE.MeshLambertMaterial(), { contact: true, detail })));
  const found = sceneTextures(root);
  expect(found).toContain(sand.map);
  expect(found).toContain(sand.height);
  expect(found).toContain(detail.map);
});

test("sceneTextures finds the usual slots", () => {
  const map = tex();
  const bump = tex();
  const root = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshLambertMaterial({ map, bumpMap: bump }));
  expect(sceneTextures(root)).toEqual(expect.arrayContaining([map, bump]));
});
