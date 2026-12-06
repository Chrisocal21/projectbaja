import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeKitParts, mergeKey } from './kitMerge.js';

const part = (color, o = {}) => {
  const mat = new THREE.MeshStandardMaterial({ color, metalness: o.metal ?? 0.08, roughness: o.rough ?? 0.55, side: THREE.DoubleSide, transparent: !!o.glass });
  mat.name = o.name || color;
  return { geo: new THREE.BoxGeometry(1, 1, 1), mat, tinted: !!o.tint, lit: !!o.lit, glass: !!o.glass };
};

test('parts that differ only in colour become one part with vertex colours', () => {
  const out = mergeKitParts([part('#ff0000'), part('#00ff00'), part('#0000ff')]);
  assert.equal(out.length, 1);
  const p = out[0], col = p.geo.getAttribute('color'), n = p.geo.getAttribute('position').count;
  assert.equal(n, 72); assert.equal(p.merged, 3); assert.ok(p.mat.vertexColors); assert.equal(p.mat.color.getHex(), 0xffffff);
  assert.deepEqual([col.getX(0), col.getY(0), col.getZ(0)], [1, 0, 0]);
  assert.deepEqual([col.getX(n - 1), col.getY(n - 1), col.getZ(n - 1)], [0, 0, 1]);
  assert.equal(p.geo.index.count, 36 * 3);
});

test('metalness, roughness, tint, lamps and glass keep parts apart', () => {
  const parts = [part('#111111'), part('#222222', { metal: 0.62 }), part('#333333'), part('#444444', { rough: 0.22 }),
    part('#ffffff', { tint: true }), part('#ffffff', { tint: true }), part('#eeeeee', { lit: true }), part('#eeeeee', { lit: true }), part('#88aacc', { glass: true })];
  const out = mergeKitParts(parts);
  // plain 0.08/0.55 (2), alloy, glass-rough, tinted (2), two lamps on their own, glass on its own
  assert.equal(out.length, 7);
  assert.equal(out.filter(p => p.merged).length, 2);
  const t = out.find(p => p.tinted); assert.equal(t.merged, 2); assert.equal(t.geo.getAttribute('color').getX(0), 1);
  assert.equal(out.filter(p => p.lit).length, 2); assert.equal(mergeKey(parts[6]), null); assert.equal(mergeKey(parts[8]), null);
});

test('a part alone is left exactly as it was, and the merged list keeps the first part\'s place', () => {
  const a = part('#123456', { metal: 0.9 }), b = part('#111111'), c = part('#222222');
  const out = mergeKitParts([a, b, c]);
  assert.equal(out[0], a); assert.equal(out[1].merged, 2);
});
