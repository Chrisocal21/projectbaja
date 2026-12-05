import test from 'node:test';
import assert from 'node:assert/strict';
import { soundSpots, SOUND_KINDS } from './soundSpots.js';

test('every spot has a known kind, a reach and a time of day', () => {
  const spots = soundSpots({
    sites: { garage: { x: 0, z: 0 }, proving: { x: 600, z: -700 }, shack2: { x: -1815, z: 372 } }, town: { x: -49, z: 699 },
    farmsteads: [{ x: 300, z: 400 }], gates: [{ kind: 'turnout', x: 10, z: 10 }, { kind: 'check', x: 20, z: 10 }],
    highways: [{ kind: 'major', pts: [[0, 0], [0, 450], [300, 450]] }, { kind: 'dirt', pts: [[0, 0], [900, 0]] }],
  });
  for (const s of spots) { assert.ok(SOUND_KINDS[s.kind], s.kind); assert.ok(s.r > 0); assert.ok(['always', 'day', 'night'].includes(s.when)); }
  const kinds = spots.map(s => s.kind);
  for (const k of ['workshop', 'raceTrack', 'shack', 'town', 'farmyard', 'water', 'highway']) assert.ok(kinds.includes(k), k);
  assert.equal(spots.find(s => s.kind === 'water' && s.x === 20).r, 35);   // a check gate carries further than a turnout
});

test('a highway gets a spot every 200 m along its whole length, round corners; dirt roads get none', () => {
  const hw = soundSpots({ highways: [{ kind: 'major', pts: [[0, 0], [0, 450], [300, 450]] }, { kind: 'dirt', pts: [[0, 0], [900, 0]] }] });
  assert.equal(hw.length, 4);   // 750 m: at 0, 200, 400 and 600 m
  assert.deepEqual([hw[3].x, hw[3].z], [150, 450]);
});
