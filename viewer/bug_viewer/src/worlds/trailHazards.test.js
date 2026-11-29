import test from 'node:test';
import assert from 'node:assert/strict';
import { findHazards, capability, verdict, wadeLimit, measureText } from './trailHazards.js';

const dims = (radius, extra = {}) => ({ mounts: [{ radius }, { radius }], ...extra });
const road = { name: 'test road', half: 3, pts: [{ x: 0, z: 0 }, { x: 600, z: 0 }] };
const flat = { depth: () => 0, surface: () => 'dirt', height: () => 0 };

test('a flat dry road has no hard sections', () => assert.deepEqual(findHazards([road], flat), []));

test('water, soft ground, a long climb and rock are found where they are, with both ways in', () => {
  const probe = {
    depth: x => (x > 100 && x < 124 ? 0.65 : 0),
    surface: x => (x > 200 && x < 260 ? 'silt' : x > 300 && x < 340 ? 'rock' : 'dirt'),
    height: x => (x > 420 ? Math.min(120, x - 420) * 0.35 : 0),
  };
  const found = findHazards([road], probe), by = Object.fromEntries(found.map(h => [h.kind, h]));
  assert.deepEqual(found.map(h => h.kind).sort(), ['rock', 'soft', 'steep', 'water']);
  assert.equal(by.water.value, 0.65); assert.ok(by.water.x > 100 && by.water.x < 124);
  assert.ok(by.steep.value > 0.3 && by.steep.value < 0.4);
  const [a, b] = by.water.ends; assert.ok(a.x < b.x && a.tx === 1 && b.tx === -1);   // each end looks into the section
  assert.equal(measureText(by.water), '65 cm deep');
});

test('a short sharp bump is a jump, not a steep climb; the same road twice reports once', () => {
  assert.deepEqual(findHazards([road], { ...flat, height: x => Math.max(0, 2 - Math.abs(x - 300) / 4) }), []);
  assert.equal(findHazards([road, { ...road, name: 'again' }], { ...flat, depth: x => (x > 100 && x < 130 ? 0.5 : 0) }).length, 1);
});

test('the call depends on the vehicle: TURN BACK only for water deeper than it can wade', () => {
  const small = capability(dims(0.346, { bellyHeight: 0.14 })), big = capability(dims(0.51, { bellyHeight: 0.36, offroad: true })), water = { kind: 'water', value: 0.65 };
  assert.ok(Math.abs(wadeLimit(dims(0.346)) - 0.566) < 1e-9);
  assert.equal(verdict(water, small), 'no'); assert.equal(verdict(water, big), 'care'); assert.equal(verdict({ kind: 'water', value: 0.3 }, big), 'send');
  assert.equal(verdict(water, capability(dims(0.43, { lift: 0.1 }))), 'care');   // bigger tires and a lift get through
  assert.equal(verdict({ kind: 'soft', value: 1 }, small), 'care'); assert.equal(verdict({ kind: 'soft', value: 1 }, big), 'send');
  assert.equal(verdict({ kind: 'rock', value: 1 }, small), 'care');
  assert.equal(verdict({ kind: 'steep', value: 0.33 }, small), 'care'); assert.equal(verdict({ kind: 'steep', value: 0.33 }, big), 'send');
  assert.equal(verdict({ kind: 'steep', value: 2 }, small), 'care');   // never "no" where the game does not really stop you
});
