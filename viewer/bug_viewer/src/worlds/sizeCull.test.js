import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tooSmall, farLimit, installSizeCull, setCullCamera, setGlowFar } from './sizeCull.js';

const K = 360 / Math.tan(Math.PI / 6);   // 720 px tall, 60 degree field of view

test('the draw distance grows with the size', () => {
  assert.ok(farLimit(0.1, K) > 50 && farLimit(0.1, K) < 70, String(farLimit(0.1, K)));   // a small lens: about 60 m
  assert.ok(farLimit(1, K) > 600);                                                        // a crate: past 600 m
  assert.ok(farLimit(8, K) > 4300);                                                       // a barn: past the day fog
  assert.ok(!tooSmall(1, 500 ** 2, K)); assert.ok(tooSmall(1, 700 ** 2, K));
});

test('three culls a small far mesh, keeps a near one, a big one, a glowing one and one marked keepFar', () => {
  installSizeCull();
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 5000); cam.position.set(0, 2, 0); cam.lookAt(0, 2, -100); cam.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const at = (z, r, mat) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r), mat || new THREE.MeshStandardMaterial()); m.position.set(0, 2, -z); m.updateMatrixWorld(); return m; };
  setCullCamera(cam, 720);
  assert.ok(frustum.intersectsObject(at(40, 0.1)));
  assert.ok(!frustum.intersectsObject(at(200, 0.1)));
  assert.ok(frustum.intersectsObject(at(2000, 8)));
  assert.ok(frustum.intersectsObject(at(200, 0.1, new THREE.MeshStandardMaterial({ emissive: '#ff2a1a', emissiveIntensity: 2 }))));
  setGlowFar(false); assert.ok(!frustum.intersectsObject(at(200, 0.1, new THREE.MeshStandardMaterial({ emissive: '#ff2a1a', emissiveIntensity: 2 })))); setGlowFar(true);   // by day a lamp is judged by its size
  const kf = at(200, 0.1); kf.userData.keepFar = true; assert.ok(frustum.intersectsObject(kf));
  const scaled = at(200, 0.1); scaled.scale.setScalar(20); scaled.updateMatrixWorld(); assert.ok(frustum.intersectsObject(scaled));   // scale counts
  assert.ok(!frustum.intersectsObject(at(-50, 0.5)));   // behind the camera: three's own test still decides
  setCullCamera(new THREE.OrthographicCamera(), 720);   // an orthographic draw switches it off
  assert.ok(frustum.intersectsObject(at(200, 0.1)));
});

test("the sun's shadow pass skips a caster only when its shadow can't reach the view", async () => {
  const { setShadowSun, sizeCullScene } = await import('./sizeCull.js');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 5000);
  cam.position.set(0, 2, 0); cam.lookAt(0, 2, -100); cam.updateMatrixWorld();
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; scene.add(sun, sun.target);
  const caster = (x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); m.position.set(x, 1, z); m.updateMatrixWorld(); return m; };
  const shadowFr = sun.shadow.getFrustum(), all = new THREE.Frustum(); all.planes.forEach(p => p.set(new THREE.Vector3(1, 0, 0), 1e9));   // stand-in: the shadow camera sees everything
  shadowFr.planes.forEach((p, i) => p.copy(all.planes[i]));
  const off = sizeCullScene(scene); setShadowSun(sun);
  const pole = z => { const m = caster(0, z); m.scale.set(0.3, 10, 0.3); m.position.y = 5; m.updateMatrixWorld(); return m; };   // 10 m tall
  const pass = (sunAt) => { sun.position.set(...sunAt); sun.target.position.set(0, 0, 0); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); scene.onBeforeRender({ domElement: { height: 720 } }, scene, cam, null); return [shadowFr.intersectsObject(caster(0, 20)), shadowFr.intersectsObject(caster(0, -20)), all.intersectsObject(caster(0, 20)), shadowFr.intersectsObject(pole(15))]; };
  assert.deepEqual(pass([0, 50, -60]), [false, true, true, false]);   // sun ahead: shadows of things behind you fall further behind (skipped); a box ahead is kept; other passes untouched
  assert.deepEqual(pass([0, 20, 60]), [true, true, true, true]);      // low sun behind you: a 10 m pole 15 m back throws its shadow forward into view: kept (so is the box: the light is followed
                                                                     // down to SHADOW_DROP below you, as the ground isn't known here, so with a low sun it keeps more than it must)
  const { shadowTrim } = await import('./sizeCull.js');
  Object.assign(sun.shadow.camera, { left: -36, right: 36 }); sun.shadow.mapSize.set(1024, 1024);   // the garage's shadow map: a texel is 7 cm, so specks are under 14 cm round
  const ball = r => { const m = new THREE.Mesh(new THREE.SphereGeometry(r)); m.position.set(0, 1, -10); m.updateMatrixWorld(); return m; };
  const specks = () => { scene.onBeforeRender({ domElement: { height: 720 } }, scene, cam, null); return [shadowFr.intersectsObject(ball(0.1)), shadowFr.intersectsObject(ball(0.3)), all.intersectsObject(ball(0.1))]; };
  assert.deepEqual(specks(), [false, true, true]);   // a bolt 10 m ahead casts no shadow, a 30 cm part does, and the bolt itself is still drawn
  shadowTrim.small = false; assert.deepEqual(specks(), [true, true, true]); shadowTrim.small = true;
  setShadowSun(null); off();
});
