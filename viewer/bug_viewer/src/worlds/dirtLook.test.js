import test from 'node:test';
import assert from 'node:assert/strict';
import { bareSoilKey, packed, fordWet } from './dirtLook.js';

test('dirt road soil: grass and crops give the bare dirt under them, water a sandy bed, soil kinds stay themselves', () => {
  assert.equal(bareSoilKey('grass'), 'dirt');
  assert.equal(bareSoilKey('meadow'), 'dirt');
  assert.equal(bareSoilKey('water'), 'sand');
  for (const k of ['sand', 'clay', 'redDirt', 'scrub', 'rock', 'silt']) assert.equal(bareSoilKey(k), k);
  assert.equal(bareSoilKey(undefined), 'dirt');
});

test('packed dirt keeps the soil hue: a red soil stays red, a pale one pale', () => {
  const [r, g, b] = packed([0.6, 0.35, 0.25]);
  assert.ok(r > g && g > b);
  assert.ok(packed([0.85, 0.8, 0.72])[0] > 0.8);
});

test('a ford wets the road for 40 m either side, fading out', () => {
  assert.equal(fordWet(0), 1);
  assert.ok(Math.abs(fordWet(10) - 0.75) < 1e-9);
  assert.equal(fordWet(40), 0);
  assert.equal(fordWet(90), 0);
});
