// The painted-road dig (kit.js createRaster dig / otherNear, rampFromStops): county.js digs its dirt and gravel lanes with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRaster, makePath, rampFromStops, smooth } from './kit.js';

const flat = () => 0, DIG = 0.35, BANK = 2.4, RAMP = 7;
function world() {
  const R = createRaster(400, 2);
  const lane = makePath([[-150, 0], [0, 0], [150, 0]], false);
  R.paint(lane, { core: 3.6, shoulder: 10, classify: () => 6, tag: 1 });
  const pad = { x: 150, z: 0 }; R.paintDisc(pad.x, pad.z, 20, 8, 0, 'concrete');   // the lane runs into a yard at its east end
  const mine = new Set([1]), stop = lane.pts.map(p => R.otherNear(p.x, p.z, 3.6 + BANK + 1, mine));
  stop[0] = true;   // the west end is open
  R.dig(lane, 1, rampFromStops(lane.pts, stop).map(D => DIG * smooth(0, RAMP, D)), 3.6, BANK);
  return { R, h: R.heightAt(flat) };
}

test('a dug lane sits DIG below the ground across its width, with a bank out to DIG_BANK past its edge', () => {
  const { h } = world();
  assert.ok(Math.abs(h(0, 0) + DIG) < 0.02, `centre ${h(0, 0)}`);
  assert.ok(Math.abs(h(0, 2.5) + DIG) < 0.03, `inside the lane ${h(0, 2.5)}`);
  assert.ok(Math.abs(h(0, 3.6 + BANK + 2)) < 0.01, `past the bank ${h(0, 8)}`);
  let prev = -1; for (let z = 2; z <= 8; z += 0.5) { const v = h(0, z); assert.ok(v >= prev - 1e-6, `bank climbs out (${z}: ${v})`); prev = v; }
});

test('the bed ramps up to the ground at an open end and before a yard, and never digs the yard', () => {
  const { h } = world();
  assert.ok(Math.abs(h(-149.5, 0)) < 0.06, `open end ${h(-149.5, 0)}`);
  for (let x = 110; x <= 175; x += 1) assert.ok(h(x, 0) > -0.36, `no deeper than the bed (${x})`);
  for (let x = 130; x <= 170; x += 1) assert.ok(Math.abs(h(x, 0)) < 0.01, `the yard and its edge stay level (${x}: ${h(x, 0)})`);
  for (let x = -149; x < 140; x += 0.5) { const k = h(x - 1, 0) - 2 * h(x, 0) + h(x + 1, 0); assert.ok(Math.abs(k) < 0.06, `smooth along the lane (${x}: ${k})`); }
});

test('rampFromStops measures along the path, round a closed loop too', () => {
  const pts = Array.from({ length: 10 }, (_, i) => ({ x: i, z: 0 }));
  assert.deepEqual(rampFromStops(pts, pts.map((_, i) => i === 3)), [3, 2, 1, 0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(rampFromStops(pts, pts.map(() => false)), Array(10).fill(Infinity));
  const ring = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i * Math.PI / 4), z: Math.sin(i * Math.PI / 4) }));
  const D = rampFromStops(ring, ring.map((_, i) => i === 0), true), step = Math.hypot(1 - Math.SQRT1_2, Math.SQRT1_2);
  assert.ok(Math.abs(D[7] - step) < 1e-9 && Math.abs(D[4] - 4 * step) < 1e-9);
});
