import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoadIndex, SHOULDER } from './farmRoads.js';
import { setLand, farmAt } from './farmLayout.js';
import { farmSurfaceKey, siteSurfaceKey } from './farmSurface.js';
import { testLand } from './landLayout.fixture.js';

const line = (list, half = 3) => ({ pts: list.map(([x, z]) => ({ x, z })), half, dirt: true });

test('road distance is measured from the road\'s edge', () => {
  const index = makeRoadIndex([line([[0, 0], [500, 0]], 4)]);
  assert.equal(index.edgeDistance(250, 10, 20), 6);
  assert.ok(index.edgeDistance(250, 1, 20) < 0);
  assert.equal(index.edgeDistance(250, 300, 20), 20);
});

test('farm ground drives like it looks: firm tracks, no silt or soft sand anywhere on farmland', () => {
  setLand(testLand());
  const seen = new Set();
  for (let day = 0; day < 365; day += 45) for (let x = -200; x < 3800; x += 37) for (let z = -200; z < 3000; z += 41) {
    const key = farmSurfaceKey(x, z, day), f = farmAt(x, z); seen.add(key);
    if (f?.part === 'track' || f?.part === 'canal') assert.equal(key, 'hardpack');
    if (f?.part === 'verge' && f.roadE < SHOULDER) assert.equal(key, 'dirt');
    if (!f) assert.equal(key, null);
  }
  assert.deepEqual([...seen].sort(), ['dirt', 'dryGrass', 'grass', 'hardpack', 'looseDirt', null]);
  const site = { x: 0, z: 0, w: 40, d: 30 };
  assert.equal(siteSurfaceKey(site, 0, 0), 'gravel'); assert.equal(siteSurfaceKey(site, 18, 0), 'dirt');
  assert.ok(SHOULDER >= 4);
  setLand(null);
});
