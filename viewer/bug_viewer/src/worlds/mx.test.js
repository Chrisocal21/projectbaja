import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeProfile, whoops, mudDip, MX_CTRL, MX_MID_CTRL } from './mx.js';
import { makePath } from './kit.js';

test('MX grading: a cliff in the ground becomes a ramp no steeper than the limit', () => {
  const path = makePath([[0, 0], [100, 0], [200, 0]], false), ground = x => (x < 100 ? 0 : 30);
  const h = gradeProfile(path, ground, { maxGrade: 0.3 });
  for (let i = 1; i < h.length; i++) assert.ok(Math.abs(h[i] - h[i - 1]) / 0.5 <= 0.3 + 1e-9);
  assert.ok(Math.abs(h[0]) < 1 && Math.abs(h.at(-1) - 30) < 1, 'the ends keep their ground');
});
test('MX grading on a closed loop is grade-limited across the seam too', () => {
  const path = makePath([[0, 0], [100, 0], [100, 100], [0, 100]], true), h = gradeProfile(path, (x, z) => (x > 50 ? 12 : 0), { maxGrade: 0.25 });
  for (let i = 0; i < h.length; i++) assert.ok(Math.abs(h[(i + 1) % h.length] - h[i]) / 0.5 <= 0.25 + 1e-9);
});
test('whoops and the mud pit stay inside their sizes and start and end flat', () => {
  for (let u = -5; u < 70; u += 0.25) { const w = whoops(u, 8, 7, 0.8); assert.ok(w >= 0 && w <= 0.8); }
  assert.equal(whoops(0, 8, 7, 0.8), 0); assert.equal(whoops(56, 8, 7, 0.8), 0);
  for (let u = -1; u < 30; u += 0.5) assert.ok(mudDip(u) <= 0 && mudDip(u) >= -0.45);
});
test('the mid line starts and ends on the main loop', () => {
  const main = makePath(MX_CTRL, true), d = ([x, z]) => Math.min(...main.pts.map(p => Math.hypot(p.x - x, p.z - z)));
  assert.ok(d(MX_MID_CTRL[0]) < 6 && d(MX_MID_CTRL.at(-1)) < 6);
});
