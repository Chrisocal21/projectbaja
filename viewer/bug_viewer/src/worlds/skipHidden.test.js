import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skipHiddenScene, skipHidden } from './skipHidden.js';

const x = o => o.matrixWorld.elements[12];
function world() {
  const scene = new THREE.Scene(), a = new THREE.Group(), shown = new THREE.Mesh(), hidden = new THREE.Group(), inner = new THREE.Mesh(), deep = new THREE.Mesh();
  scene.add(a); a.add(shown, hidden); hidden.add(inner); inner.add(deep);
  shown.position.x = 1; hidden.position.x = 2; inner.position.x = 3; deep.position.x = 4; hidden.visible = false;
  scene.updateMatrixWorld();
  return { scene, a, shown, hidden, inner, deep };
}

test('the per-frame walk leaves hidden branches alone and brings them fully up to date the frame they are shown', () => {
  const { scene, a, shown, hidden, inner, deep } = world(), off = skipHiddenScene(scene);
  a.position.x = 100; scene.updateMatrixWorld();                                  // what the renderer calls before each draw
  assert.equal(x(shown), 101);
  assert.equal(x(inner), 5);                                                      // hidden: still where it was
  hidden.visible = true; scene.updateMatrixWorld();
  assert.equal(x(hidden), 102); assert.equal(x(inner), 105); assert.equal(x(deep), 109);
  inner.visible = false; a.position.x = 200; scene.updateMatrixWorld(); inner.visible = true; scene.updateMatrixWorld();
  assert.equal(x(deep), 209);                                                     // a branch hidden inside a shown one, the same
  off();
});

test('asking for it still works: explicit updates, getWorldPosition, a camera in the scene, and switching it off', () => {
  const { scene, a, inner, deep } = world(), off = skipHiddenScene(scene), cam = new THREE.PerspectiveCamera();
  a.add(cam); cam.position.x = 7;
  a.position.x = 50; scene.updateMatrixWorld();
  assert.equal(x(cam), 57); assert.deepEqual(cam.matrixWorldInverse.elements[12], -57);   // its own updateMatrixWorld still runs
  assert.equal(inner.getWorldPosition(new THREE.Vector3()).x, 55);                // asks, so it is right
  a.position.x = 60; scene.updateMatrixWorld(true);                               // an explicit full update walks everything
  assert.equal(x(deep), 69);
  a.position.x = 70; scene.updateMatrixWorld(); assert.equal(x(deep), 69);
  skipHidden.on = false; scene.updateMatrixWorld(); assert.equal(x(deep), 79); skipHidden.on = true;
  a.position.x = 80; scene.updateMatrixWorld(); off(); scene.updateMatrixWorld(); assert.equal(x(deep), 89);   // off(): back to three's way
  const other = world(); other.a.position.x = 10; other.scene.updateMatrixWorld(); assert.equal(x(other.deep), 19);   // a scene it was never switched on for
});
