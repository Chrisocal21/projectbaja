import test from 'node:test';
import assert from 'node:assert/strict';
import { obstaclesNear } from './obstacleGrid.js';

test('the grid gives every obstacle a car body near (x, z) could touch, in list order, and no far ones', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const list = Array.from({ length: 3000 }, () => [r() * 2000 - 1000, r() * 2000 - 1000, 0.3 + r() * 5, 99]);
  for (let q = 0; q < 300; q++) {
    const x = r() * 2000 - 1000, z = r() * 2000 - 1000, reach = 1 + r() * 6;
    const want = list.filter(o => Math.abs(o[0] - x) <= reach + o[2] + 0.85 && Math.abs(o[1] - z) <= reach + o[2] + 0.85);
    const got = obstaclesNear(list, x, z, reach);
    for (const o of want) assert.ok(got.includes(o));   // nothing that could be hit is left out
    assert.deepEqual(got.map(o => list.indexOf(o)), [...got.map(o => list.indexOf(o))].sort((a, b) => a - b));   // list order, once each
    assert.equal(new Set(got).size, got.length);
    for (const o of got) assert.ok(Math.abs(o[0] - x) < reach + o[2] + 0.85 + 32 && Math.abs(o[1] - z) < reach + o[2] + 0.85 + 32);   // only nearby ones
  }
  assert.deepEqual(obstaclesNear([], 0, 0, 5), []);
});
