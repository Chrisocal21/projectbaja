import test from 'node:test';
import assert from 'node:assert/strict';
import { stompHeight, stompMask, stompSurface, STOMP, STOMP_FEATURES } from './stomp.js';

test('stomping grounds: nothing outside the oval, every shape well inside it', () => {
  assert.equal(stompHeight(STOMP.x + STOMP.rx + 1, STOMP.z), 0);
  assert.equal(stompHeight(0, 0), 0);
  for (const f of STOMP_FEATURES) assert.ok(stompMask(f.x, f.z) > 0.95, `${f.kind} at ${f.x},${f.z}`);
});
test('stomping grounds: the added shapes stay drivable (no step over 0.7 per metre)', () => {
  let worst = 0;
  for (let x = STOMP.x - STOMP.rx; x <= STOMP.x + STOMP.rx; x += 1) for (let z = STOMP.z - STOMP.rz; z <= STOMP.z + STOMP.rz; z += 1) {
    const h = stompHeight(x, z); worst = Math.max(worst, Math.abs(stompHeight(x + 1, z) - h), Math.abs(stompHeight(x, z + 1) - h));
  }
  assert.ok(worst < 0.7, `steepest ${worst.toFixed(2)}`);
});
test('stomping grounds: loose sand inside, rock only on steep real ground, nothing outside', () => {
  assert.equal(stompSurface(STOMP.x, STOMP.z, 0.1), 'sand');
  assert.equal(stompSurface(STOMP.x, STOMP.z, 0.8), 'rock');
  assert.equal(stompSurface(0, 0, 0.1), null);
});
