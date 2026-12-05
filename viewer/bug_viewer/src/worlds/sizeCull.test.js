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
