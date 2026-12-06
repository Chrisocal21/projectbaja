import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFarStandIn, farStandIn } from './farStandIn.js';
import { HIDDEN } from '../game/carBake.js';
import { setCullCamera } from './sizeCull.js';

const paint = () => new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.8 });
function place() {
  const root = new THREE.Group(), shop = new THREE.Group(); root.add(shop);
  const walls = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(), paint()); m.position.set(i * 3, 0, 0); shop.add(m); return m; });
  const lone = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: '#2f5f9e' })); shop.add(lone);
  const lamp = new THREE.PointLight(); shop.add(lamp);
  const faraway = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(), paint()); m.position.set(500 + i, 0, 0); root.add(m); return m; });
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 2, 1000);
  root.updateMatrixWorld(true);
  return { root, shop, walls, lone, lamp, faraway, cam };
}
const hidden = o => o.layers.isEnabled(HIDDEN) && !o.layers.isEnabled(0);
const merged = root => root.children.filter(o => o.userData.farStandIn);
const run = (step, root, cam, n, dt = 0.5) => { let r = 0; for (let i = 0; i < n; i++) { root.updateMatrixWorld(); r = step(root, cam, dt); } return r; };
const opts = { center: [0, 0], placeR: 100, near: 200, gap: 20, settle: 1, refresh: 5, now: () => 0 };

test('far off, the place is drawn merged by look; near, the real meshes are back', () => {
  const { root, walls, lone, lamp, faraway, cam } = place(), step = createFarStandIn(opts);
  assert.equal(run(step, root, cam, 4), 1);                                       // look, look again a second later, build, swap
  const [m] = merged(root); assert.equal(m.userData.farStandIn, 5);                // the blue one too: colour and finish ride on the vertices
  assert.ok(walls.every(hidden) && hidden(lone)); assert.ok(faraway.every(o => !hidden(o)));   // what is past placeR stays as it is
  const col = m.geometry.attributes.color, rm = m.geometry.attributes.rm, last = col.count - 1;
  const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  assert.ok(close([col.getX(0), col.getY(0), col.getZ(0)], walls[0].material.color.toArray()));
  assert.ok(close([col.getX(last), col.getY(last), col.getZ(last)], lone.material.color.toArray()));
  assert.ok(Math.abs(rm.getX(0) - 0.8) < 1e-6 && rm.getX(last) === 1 && rm.getY(0) === 0);
  assert.ok(m.material !== walls[0].material && m.material.vertexColors && m.material.color.getHex() === 0xffffff);
  assert.ok(lamp.visible && walls.every(o => o.visible));                         // lights and `visible` are never touched
  m.geometry.computeBoundingBox(); assert.deepEqual(m.geometry.boundingBox.max.toArray(), [9.5, 0.5, 0.5]);
  const NL = String.fromCharCode(10), sh = { vertexShader: ['#include <common>', '#include <begin_vertex>'].join(NL), fragmentShader: ['#include <common>', '#include <roughnessmap_fragment>', '#include <metalnessmap_fragment>'].join(NL) };
  m.material.onBeforeCompile(sh); assert.ok(sh.fragmentShader.includes('roughnessFactor = vRM.x') && sh.fragmentShader.includes('metalnessFactor = vRM.y') && sh.vertexShader.includes('vRM = rm'));
  cam.position.set(0, 2, 210); assert.equal(run(step, root, cam, 1), 1);         // inside the gap: stays merged
  cam.position.set(0, 2, 150); assert.equal(run(step, root, cam, 1), 0);
  assert.ok(walls.every(o => !hidden(o))); assert.equal(merged(root).length, 0);
  cam.position.set(0, 2, 1000); run(step, root, cam, 4); assert.equal(merged(root)[0].geometry, m.geometry);   // what was built is used again
  farStandIn.on = false; run(step, root, cam, 1); assert.equal(merged(root).length, 0); farStandIn.on = true;
});

test('worn parts merge only with parts that look exactly the same', () => {
  const { root, shop, cam } = place(), step = createFarStandIn(opts), worn = () => { const m = paint(); m.userData.weathered = 'paint'; m.userData.wearRoot = 'car'; return m; };
  const a = new THREE.Mesh(new THREE.BoxGeometry(), worn()), b = new THREE.Mesh(new THREE.BoxGeometry(), worn()), c = new THREE.Mesh(new THREE.BoxGeometry(), worn());
  c.material.color.set('#ff0000'); shop.add(a, b, c);
  run(step, root, cam, 4);
  const w = merged(root).find(m => m.material === a.material); assert.equal(w.userData.farStandIn, 2);
  assert.equal(merged(root).find(m => m.material === c.material).userData.farStandIn, 1);   // the red one: on its own, with its own material
});

test('what moves or changes is left out; hidden, gone and new things are noticed', () => {
  const { root, shop, walls, cam } = place(), step = createFarStandIn(opts);
  run(step, root, cam, 1); walls[3].position.y = 1; run(step, root, cam, 3);     // moved between the two looks
  assert.equal(merged(root)[0].userData.farStandIn, 4); assert.ok(!hidden(walls[3]));
  walls[2].rotation.y = 0.5; assert.equal(run(step, root, cam, 1), 0);            // moves while merged: all back
  assert.ok(walls.every(o => !hidden(o)));
  run(step, root, cam, 4); assert.equal(merged(root)[0].userData.farStandIn, 3);
  walls[1].material.color.set('#ffffff'); assert.equal(run(step, root, cam, 1), 0);   // its look changes: back, and left out
  run(step, root, cam, 4); assert.equal(merged(root)[0].userData.farStandIn, 2);
  const more = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(), paint()); m.position.set(0, 5 + i, 3); shop.add(m); return m; });
  run(step, root, cam, 14);                                                       // the next look round takes the new ones in
  assert.equal(merged(root)[0].userData.farStandIn, 4); assert.ok(more.every(hidden));
  more[0].visible = false; assert.equal(run(step, root, cam, 1), 0);              // the game hides one: back at once
  more[1].removeFromParent(); run(step, root, cam, 4); assert.equal(merged(root)[0].userData.farStandIn, 2);
});

test('sorted by size the way the size cull would: too small to see is only hidden, the rest drawn out to where it would still show', () => {
  const { root, shop, walls, lone, cam } = place();
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.02), paint()); shop.add(bolt);
  const barn = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), paint()); barn.position.x = 30; shop.add(barn);
  cam.updateMatrixWorld(); setCullCamera(cam, 720);                                 // k ~ 1,000 px: a 0.87 m box shows to ~870 m, the barn ~35 km
  const step = createFarStandIn(opts); run(step, root, cam, 4);
  assert.ok(hidden(bolt) && !merged(root).some(m => m.userData.farStandIn && m.geometry.attributes.position.count > 1e4));   // the bolt: hidden, in nothing
  const small = merged(root).find(m => m.userData.limit < 2000), big = merged(root).find(m => m.userData.limit > 2000);
  assert.ok(small && big && walls.every(hidden) && hidden(lone) && hidden(barn));
  assert.ok(small.layers.isEnabled(0) && big.layers.isEnabled(0));                // 1 km off: both drawn
  cam.position.set(0, 2, 3000); run(step, root, cam, 1);
  assert.ok(!small.layers.isEnabled(0) && big.layers.isEnabled(0));              // 3 km off: only the barn
  setCullCamera(null, 0);
});

test('two stand-ins over one group never take each other\'s parts', () => {
  const { root, walls, cam } = place(), a = createFarStandIn(opts), b = createFarStandIn({ ...opts, center: [6, 0] });   // both reach the walls
  for (let i = 0; i < 5; i++) { root.updateMatrixWorld(); a(root, cam, 0.5); b(root, cam, 0.5); }
  const ms = merged(root), total = ms.reduce((n, m) => n + m.userData.farStandIn, 0);
  assert.equal(total, 5); assert.ok(walls.every(hidden));                          // each part in exactly one merged mesh
  a.undo(); assert.ok(merged(root).reduce((n, m) => n + m.userData.farStandIn, 0) < 5);   // a's go back; b keeps its own (if it had any)
});
