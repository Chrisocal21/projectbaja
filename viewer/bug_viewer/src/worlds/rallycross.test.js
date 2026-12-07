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
test('the circuit is level where the rallycross crosses it, and keeps its banking away from the crossings', async () => {
  const { bankCircuit, CIRCUIT_CTRL, RX_LINE_CTRL } = await import('./rallycross.js'), { makePath } = await import('./kit.js');
  const circuit = makePath(CIRCUIT_CTRL, true), cross = bankCircuit(circuit), line = makePath(RX_LINE_CTRL, false);
  assert.ok(cross.length >= 2, `${cross.length} crossings`);
  for (const s of cross) for (const q of circuit.pts) if (Math.abs(q.s - s) < 15) assert.ok(Math.abs(q.bank) < 1e-12);
  assert.ok(circuit.pts.some(q => Math.abs(q.bank) >= 0.12 - 1e-9), 'still banked somewhere');
  for (const p of line.pts.filter(p => p.s > 40 && p.s < line.total - 40)) {
    const q = circuit.pts.reduce((b, q) => ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (b.x - p.x) ** 2 + (b.z - p.z) ** 2 ? q : b));
    if (Math.hypot(q.x - p.x, q.z - p.z) < 3) assert.ok(Math.abs(q.bank) < 0.02, `banked ${q.bank.toFixed(3)} where the dirt line is on the asphalt at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
  }
});
