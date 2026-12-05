import test from 'node:test';
import assert from 'node:assert/strict';
import { flocksNear, flockBird, vulturesNear, FLOCK_CELL } from './birds.js';

test('flocks stay with their own patch of ground, not with you', () => {
  const a = flocksNear(100, 100, 50), b = flocksNear(130, 90, 50);
  assert.deepEqual(a.map(f => f.id).sort(), b.map(f => f.id).sort());
  for (const f of a) assert.deepEqual(f, b.find(g => g.id === f.id));
  for (const f of a) assert.ok(Math.hypot(f.x - 100, f.z - 100) < FLOCK_CELL * 2.5);
});

test('no flock over land that is not farmland', () => {
  assert.equal(flocksNear(0, 0, 10, () => false).length, 0);
});

test('birds keep close to their flock, low over the ground, and turn the way they fly', () => {
  for (const f of flocksNear(-2000, 900, 0).concat(flocksNear(4000, -300, 0))) for (let b = 0; b < f.n; b++) for (const t of [0, 7.3, 120]) {
    const p = flockBird({ ...f }, b, t);
    assert.ok(Math.hypot(p.x - f.x, p.z - f.z) <= 16.5 && p.y > 0 && p.y < 40);
    const q = flockBird({ ...f }, b, t + 0.01), dir = Math.atan2(q.x - p.x, q.z - p.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(dir - p.heading), Math.cos(dir - p.heading))) < 0.05);
  }
});

test('vultures circle high and turn the way they fly', () => {
  const v = vulturesNear(500, 500, 30), w = vulturesNear(500, 500, 30.01);
  assert.ok(v.length > 0);
  v.forEach((p, i) => { assert.ok(p.y > 60); const dir = Math.atan2(w[i].x - p.x, w[i].z - p.z); assert.ok(Math.abs(Math.atan2(Math.sin(dir - p.heading), Math.cos(dir - p.heading))) < 0.05); });
});
