import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { isNew, createWarmup } from './shaderWarmup.js';

test('each material is handed over once for each way it is drawn, and again after it changes', () => {
  const mat = new THREE.MeshStandardMaterial(), geo = new THREE.BoxGeometry();
  assert.ok(isNew(new THREE.Mesh(geo, mat)));
  assert.ok(!isNew(new THREE.Mesh(geo, mat)));                       // a second mesh with the same material: already built
  assert.ok(isNew(new THREE.InstancedMesh(geo, mat, 4)));             // drawn as copies: another shader
  const tinted = new THREE.InstancedMesh(geo, mat, 4); tinted.setColorAt(0, new THREE.Color('red'));
  assert.ok(isNew(tinted));                                           // copies with their own colours: another again
  mat.alphaTest = 0.5; mat.needsUpdate = true;
  assert.ok(isNew(new THREE.Mesh(geo, mat)));                         // the material changed
  assert.ok(!isNew(new THREE.Group()) && !isNew(new THREE.PointLight()));
  const glass = new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide });
  assert.ok(isNew(new THREE.Mesh(geo, glass)));
  glass.needsUpdate = true; glass.needsUpdate = true;                 // three does this drawing it back then front, every frame
  assert.ok(!isNew(new THREE.Mesh(geo, glass)));
});

test('the warm-up builds new materials for the lights that are on, a few at a time', () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), lamp = new THREE.PointLight(); sun.castShadow = true; lamp.visible = false;
  const hidden = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); hidden.visible = false;
  scene.add(sun, lamp, new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), hidden);
  const calls = [];
  const gl = { compile(obj, cam, target) { const got = []; obj.traverse(o => got.push(o)); const lights = []; target.traverseVisible(o => { if (o.isLight) lights.push(o); }); calls.push({ n: got.length, real: target === scene, lights: lights.length }); } };
  const cam = new THREE.PerspectiveCamera(), step = createWarmup({ budgetMs: 1e9 });
  assert.equal(step(gl, scene, cam, 0.016), 2);                       // hidden things too: night lamps, far projects
  assert.deepEqual(calls, [{ n: 1, real: false, lights: 1 }, { n: 1, real: false, lights: 1 }]);   // the sun, not the hidden lamp
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  assert.equal(step(gl, scene, cam, 0.5), 0);                         // looks again only once a second
  assert.equal(step(gl, scene, cam, 0.6), 1); assert.equal(step(gl, scene, cam, 2), 0);
  const slow = createWarmup({ budgetMs: 0 }), mat = new THREE.MeshBasicMaterial();
  const gone = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); scene.add(gone);
  for (let i = 0; i < 5; i++) scene.add(new THREE.Mesh(new THREE.BoxGeometry(), mat.clone()));
  assert.equal(slow(gl, scene, cam, 0), 1); gone.removeFromParent();  // one a frame when out of time
  let total = 1; for (let i = 0; i < 10; i++) total += slow(gl, scene, cam, 0);
  assert.equal(total, 5);                                             // the five; the one taken out of the scene meanwhile is skipped
});
