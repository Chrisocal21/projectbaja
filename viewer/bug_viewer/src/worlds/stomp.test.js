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

test('stomping grounds round the map: the same layout every load, every shape inside its own circle, clear of the others', async () => {
  const { MAP_STOMPS, MAP_AREAS, stompFeatures, areaMask, areaHeight } = await import('./stomp.js');
  assert.equal(MAP_AREAS.length, MAP_STOMPS.length);
  const all = [{ x: STOMP.x, z: STOMP.z, rx: STOMP.rx }, ...MAP_AREAS];
  for (const a of MAP_AREAS) {
    assert.deepEqual(stompFeatures(a), a.features, 'made from the seed');
    assert.equal(a.features.length, a.features.filter(f => f.kind === 'mound').length + 6, `${a.id}: every shape found a place`);
    for (const f of a.features) assert.ok(areaMask(a, f.x, f.z) > 0.95, `${a.id} ${f.kind} near the edge`);
    for (const f of a.features) for (const g of a.features) if (f !== g) assert.ok(Math.hypot(f.x - g.x, f.z - g.z) > 30, `${a.id}: ${f.kind} on top of ${g.kind}`);
    for (const b of all) if (b !== a) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.rx + b.rx + 500, `${a.id} and ${b.id || 'pg'} overlap`);
    assert.ok(Math.hypot(a.sign[0] - a.x, a.sign[1] - a.z) > a.rx, `${a.id}: the sign stands outside the area`);
    assert.equal(areaHeight(a, a.sign[0], a.sign[1]), 0);
  }
});
test('stomping grounds round the map: every one stays drivable (no step over 0.7 per metre); the classic map has none', async () => {
  const { MAP_AREAS, STOMP_AREAS, areaHeight } = await import('./stomp.js');
  for (const a of MAP_AREAS) {
    let worst = 0;
    for (let x = a.x - a.rx; x <= a.x + a.rx; x += 1) for (let z = a.z - a.rz; z <= a.z + a.rz; z += 1) {
      const h = areaHeight(a, x, z); worst = Math.max(worst, Math.abs(areaHeight(a, x + 1, z) - h), Math.abs(areaHeight(a, x, z + 1) - h));
    }
    assert.ok(worst < 0.7, `${a.id}: steepest ${worst.toFixed(2)}`);
  }
  assert.equal(STOMP_AREAS.length, 1, 'no location in node: the classic map, where only the Proving Grounds area exists');
  assert.equal(stompHeight(MAP_AREAS[0].x, MAP_AREAS[0].z), 0);
});
