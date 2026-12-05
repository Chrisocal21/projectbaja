import test from 'node:test';
import assert from 'node:assert/strict';
import { railPath, offsetPath, lineIndex, ballastAt, crossings, SIDINGS, BALLAST } from './railLine.js';

const path = railPath();

test('the track curves gently everywhere (no curve tighter than 145 m radius)', () => {
  for (let i = 10; i < path.length - 10; i++) {
    const a = path[i - 10], b = path[i], c = path[i + 10];
    const A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z);
    const cross = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
    if (cross > 1e-6) assert.ok(A * B * C / (2 * cross) > 145, `${b.x.toFixed(0)},${b.z.toFixed(0)}`);
  }
});

test('it keeps well off Walt\'s yard and its customer lot', () => {
  const yard = { x0: -42, x1: 42, z0: -36, z1: 60 };
  for (const p of path) {
    const dx = Math.max(yard.x0 - p.x, 0, p.x - yard.x1), dz = Math.max(yard.z0 - p.z, 0, p.z - yard.z1);
    assert.ok(Math.hypot(dx, dz) > 55, `${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  }
});

test('the nearest-track lookup agrees with a plain search', () => {
  const idx = lineIndex([path]);
  for (const [x, z] of [[100, 0], [130, -60], [-40, 470], [0, 0], [400, 400]]) {
    let best = 1e9; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); }
    const hit = idx.near(x, z, 60);
    if (best <= 60) assert.ok(hit && Math.abs(hit.d - best) < 1e-6, `${x},${z}`); else assert.equal(hit, null);
  }
});

test('the stone bed is flat on top and slopes to nothing at its foot', () => {
  assert.equal(ballastAt(0), BALLAST.h); assert.equal(ballastAt(BALLAST.top / 2), BALLAST.h); assert.equal(ballastAt(BALLAST.foot / 2), 0);
  assert.ok(ballastAt(2.5) > 0 && ballastAt(2.5) < BALLAST.h);
});

test('yard sidings ease out from the main line and stay parallel in the middle', () => {
  for (const sd of SIDINGS) {
    const L = offsetPath(path, sd.off, sd.s0, sd.s1), idx = lineIndex([path]);
    assert.ok(idx.near(L[0].x, L[0].z, 20).d < 0.3);
    const mid = L[Math.floor(L.length / 2)]; assert.ok(Math.abs(idx.near(mid.x, mid.z, 20).d - sd.off) < 0.2);
  }
});

test('road crossings are found, nearly square, and in order along the track', () => {
  const roads = [{ name: 'east-west', half: 4, pts: [{ x: -200, z: 125 }, { x: 300, z: 125 }] }, { name: 'loop', half: 4.4, pts: [{ x: 160, z: -126 }, { x: -100, z: -126 }] }];
  const c = crossings(path, roads);
  assert.equal(c.length, 2); assert.deepEqual(c.map(o => o.name), ['east-west', 'loop']);
  for (const o of c) assert.ok(o.angle > 70, String(o.angle));
});
