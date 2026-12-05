import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCarBake, canBake, lookKey, HIDDEN, carBake } from './carBake.js';

const paint = () => new THREE.MeshStandardMaterial({ color: '#739ca6', roughness: 0.72 });
function car() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const parts = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(), paint()); m.position.x = i * 2; body.add(m); return m; });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 }));
  const chrome = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: '#e7e7e7', metalness: 1 }));
  const wheel = new THREE.Mesh(new THREE.BoxGeometry(), paint()); wheel.position.z = 3;
  body.add(glass, chrome, wheel);
  return { root, parts, glass, chrome, wheel };
}
const run = (step, root, n, dt = 0.25, inCar = true) => { let r = 0; for (let i = 0; i < n; i++) r = step(root, inCar, dt); return r; };
const merged = root => root.children.filter(o => o.userData.carBake);

test('what can be merged, and what makes two parts look the same', () => {
  const { parts, glass, chrome } = car();
  assert.ok(canBake(parts[0]) && canBake(chrome));
  assert.ok(!canBake(glass));                                                   // see-through: drawn back to front, left alone
  const hooked = new THREE.Mesh(new THREE.BoxGeometry(), paint()); hooked.onBeforeRender = () => {};
  assert.ok(!canBake(hooked));                                                  // someone else's draw hook
  assert.ok(!canBake(new THREE.InstancedMesh(new THREE.BoxGeometry(), paint(), 3)));
  assert.equal(lookKey(paint()), lookKey(paint()));                             // two copies of one paint
  const chipped = paint(); chipped.color.set('#8a8a84');
  assert.notEqual(lookKey(paint()), lookKey(chipped));
  const a = paint(), b = paint(); a.userData.weathered = b.userData.weathered = 'paint'; a.userData.wearRoot = 'car1'; b.userData.wearRoot = 'car2';
  assert.notEqual(lookKey(a), lookKey(b));                                      // worn the same but glued to different cars
});

test('in the car, parts that look the same are drawn as one once they have been still; out of it, as they were', () => {
  const { root, parts, glass, chrome, wheel } = car(), step = createCarBake({ now: () => 0 });
  assert.equal(run(step, root, 3), 0);                                          // looking: still for 0.5 s first
  assert.equal(step(root, true, 0.016), 1);                                     // built and swapped in
  const [m] = merged(root);
  assert.equal(m.userData.carBake, 4);                                          // the three panels and the wheel share a paint
  assert.ok(parts.every(p => p.layers.mask === (1 << HIDDEN) >>> 0) && wheel.layers.mask !== 1);
  assert.equal(glass.layers.mask, 1); assert.equal(chrome.layers.mask, 1);      // alone or see-through: drawn as before
  m.geometry.computeBoundingBox();
  assert.deepEqual(m.geometry.boundingBox.min.toArray(), [-0.5, -0.5, -0.5]);   // in the car's own space, where the parts are
  assert.deepEqual(m.geometry.boundingBox.max.toArray(), [4.5, 0.5, 3.5]);
  assert.equal(m.material, parts[0].material);                                  // drawn with one of their own materials
  assert.equal(step(root, false, 0.016), 0);                                    // got out: the real parts are back
  assert.equal(merged(root).length, 0); assert.ok(parts.every(p => p.layers.mask === 1));
  run(step, root, 4);
  assert.equal(merged(root)[0].geometry, m.geometry);                           // back in: what was built is used again
  carBake.on = false; step(root, true, 0.016); assert.equal(merged(root).length, 0); carBake.on = true;
});

test('a change puts the parts back; a part that moves is never merged again', () => {
  const { root, parts, wheel } = car(), step = createCarBake({ now: () => 0 });
  run(step, root, 4); assert.equal(merged(root)[0].userData.carBake, 4);
  parts[1].material.color.set('#8a8a84');                                       // a chip on one panel
  assert.equal(run(step, root, 1), 0); assert.equal(parts[1].layers.mask, 1);
  run(step, root, 4); assert.equal(merged(root)[0].userData.carBake, 3);        // merged again without it
  wheel.rotation.x = 0.3;                                                       // turns out to move
  run(step, root, 1); assert.equal(merged(root).length, 0);
  run(step, root, 4); assert.equal(merged(root)[0].userData.carBake, 2);
  wheel.rotation.x = 0; run(step, root, 6); assert.equal(merged(root)[0].userData.carBake, 2);
  parts[2].visible = false;                                                     // taken off
  run(step, root, 1); assert.equal(merged(root).length, 0);
  assert.equal(run(step, root, 4), 0);                                          // one left with that paint: nothing to merge
  parts[0].removeFromParent(); run(step, root, 4); assert.equal(merged(root).length, 0);
});

test('a mirrored part keeps its faces outward, and the building is spread over frames', () => {
  const root = new THREE.Group(), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2]);
  const a = new THREE.Mesh(geo, paint()), b = new THREE.Mesh(geo, paint()); b.scale.x = -1; root.add(a, b);
  const step = createCarBake({ now: () => 0 }); run(step, root, 4);
  const g = merged(root)[0].geometry, p = g.attributes.position, ix = g.index.array, n = new THREE.Vector3(), t = new THREE.Triangle();
  for (const k of [0, 3]) { t.setFromAttributeAndIndices(p, ix[k], ix[k + 1], ix[k + 2]).getNormal(n); assert.ok(n.z > 0.99); }   // both face +z
  const { root: r2 } = car(), more = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: '#e7e7e7', metalness: 1 }));
  r2.children[0].add(more);
  let t0 = 0; const slow = createCarBake({ budgetMs: 1, now: () => (t0 += 5) });
  assert.equal(run(slow, r2, 3), 0);
  assert.equal(slow(r2, true, 0.016), 0);                                       // out of time after one look
  assert.equal(slow(r2, true, 0.016), 2);                                       // the second, then both swapped in together
});
