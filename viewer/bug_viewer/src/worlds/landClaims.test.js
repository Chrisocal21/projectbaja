import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SIZES, SAVED_CLAIMS, placeClaims, claimAt, stake, unstake, claimText, cleanClaims } from './landClaims.js';

test('places in use and roadside shops come claimed; your yard is yours', () => {
  const list = placeClaims({ property: { x: 0, z: 0, w: 60, d: 50 }, sites: { gas: { id: 'gas', x: 100, z: 50, r: 21 }, garage: { id: 'garage', x: 0, z: 0, r: 22 } }, roadside: [{ type: 'junk', x: 900, z: -40 }, { type: 'gas', x: 5, z: 5 }] });
  assert.deepEqual(list.map(c => c.group), ['mine', 'built', 'art']);
  assert.equal(claimAt(list, 110, 60).name, "Dusty's Fuel");
  assert.equal(claimAt(list, 500, 500), null);
  assert.ok(claimAt(list, 100 + 21 + 5, 50, 6));
});

test('staking numbers each claim, keeps its size and kind, and removing takes only that one', () => {
  const a = stake([], KINDS[0].id, 0, 10.4, -3.6), b = stake([a], 'idea', SIZES.length - 1, 200, 200);
  assert.deepEqual([a.n, b.n, a.x, a.z, a.w, a.d], [1, 2, 10, -4, ...SIZES[0]]);
  assert.equal(stake(unstake([a, b], a.id), 'home', 1, 0, 0).n, 3);
  assert.deepEqual(unstake([a, b], a.id), [b]);
  assert.match(claimText([a]), /Claim 1: Building \| 20 x 16 m \| x 10, z -4/);
  assert.equal(claimText([]), 'No land claims yet.');
});

test('a damaged claim store is dropped without breaking anything; repo claims are well formed', () => {
  assert.deepEqual(cleanClaims('nope'), []);
  assert.equal(cleanClaims([null, { id: 'x', x: 1, z: 2, w: 0, d: 3 }, { id: 'ok', x: 1, z: 2, w: 5, d: 3 }]).length, 1);
  assert.equal(cleanClaims(SAVED_CLAIMS).length, SAVED_CLAIMS.length);
});
