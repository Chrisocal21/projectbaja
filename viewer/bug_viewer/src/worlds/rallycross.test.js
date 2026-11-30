import test from 'node:test';
import assert from 'node:assert/strict';
import { gapJump, gapLane, rollers, RX_LINE_CTRL, RX_JOKER_CTRL } from './rallycross.js';

test('rallycross gap jump: starts and ends at ground level, faces stay drivable (under 0.7 grade)', () => {
  assert.equal(gapJump(-12.01), 0); assert.equal(gapJump(29.01), 0);
  let worst = 0; for (let u = -13; u < 30; u += 0.1) worst = Math.max(worst, Math.abs(gapJump(u + 0.1) - gapJump(u)) / 0.1);
  assert.ok(worst < 0.7, `steepest face ${worst.toFixed(2)}`);
  assert.equal(gapJump(6), 0, 'there is a real gap between kicker and landing');
});
test('rallycross gap jump: the right edge is a flat chicken line', () => {
  assert.equal(gapLane(0), 1); assert.equal(gapLane(5), 0);
});
test('rallycross rollers stay gentle', () => {
  for (let u = 0; u < 30; u += 0.5) assert.ok(rollers(u) <= 0.5 && rollers(u) >= 0);
});
test('the joker leaves and rejoins the main line', () => {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1;
  assert.ok(RX_LINE_CTRL.some(p => near(p, RX_JOKER_CTRL.at(-1))));
  assert.ok(RX_LINE_CTRL.some(p => Math.hypot(p[0] - RX_JOKER_CTRL[0][0], p[1] - RX_JOKER_CTRL[0][1]) < 10));
});
