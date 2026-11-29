import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoadIndex, crossings, sidePolygon, SHOULDER } from './farmRoads.js';
import { BLOCK, blockAt, farmAt, parcelRect, setPivotBlocker } from './farmLayout.js';
import { farmSurfaceKey, siteSurfaceKey } from './farmSurface.js';

const line = (list, half = 3) => ({ pts: list.map(([x, z]) => ({ x, z })), half, dirt: true });
const RECT = { x0: 0, z0: 0, x1: 100, z1: 60 };
const area = poly => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
const contains = (poly, x, z) => poly.reduce((hit, a, i) => { const b = poly[(i + poly.length - 1) % poly.length]; return (a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x ? !hit : hit; }, false);

test('road distance is measured from the road\'s edge', () => {
  const index = makeRoadIndex([line([[0, 0], [500, 0]], 4)]);
  assert.equal(index.edgeDistance(250, 10, 20), 6);
  assert.ok(index.edgeDistance(250, 1, 20) < 0);
  assert.equal(index.edgeDistance(250, 300, 20), 20);
});

test('a road across a field cuts it into two sides, whichever way it goes', () => {
  for (const pts of [[[-20, 30], [130, 30]], [[130, 30], [-20, 30]], [[40, -10], [60, 70]], [[-10, 5], [50, 40], [120, 50]], [[30, -5], [35, 30], [110, 40]]]) {
    const runs = crossings(RECT, line(pts).pts); assert.equal(runs.length, 1, JSON.stringify(pts));
    const side = sidePolygon(RECT, runs[0]), a = area(side);
    assert.ok(a > 100 && a < 6000 - 100, `${JSON.stringify(pts)} ${a}`);
    // two points either side of the middle of the road: exactly one is on the filled side
    const run = runs[0], m = Math.floor(run.length / 2), p = run[m], q = run[m - 1], len = Math.hypot(p.x - q.x, p.z - q.z) || 1, nx = -(p.z - q.z) / len, nz = (p.x - q.x) / len, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    assert.notEqual(contains(side, mx + nx * 2, mz + nz * 2), contains(side, mx - nx * 2, mz - nz * 2), JSON.stringify(pts));
  }
  assert.equal(crossings(RECT, line([[50, 30], [200, 30]]).pts).length, 0);   // a road that ends inside does not split it
  assert.equal(crossings(RECT, line([[-20, -20], [200, -20]]).pts).length, 0);
});

test('no round field where a road would cross it', () => {
  let spot = null; for (let bx = 0; !spot; bx++) for (let bz = 0; bz < 30 && !spot; bz++) if (blockAt(bx, bz).kind === 'pivot') spot = [bx, bz];
  const road = makeRoadIndex([line([[(spot[0] - 1) * BLOCK.w, (spot[1] + 0.5) * BLOCK.d], [(spot[0] + 2) * BLOCK.w, (spot[1] + 0.5) * BLOCK.d]])]);
  setPivotBlocker(c => road.edgeDistance(c.x, c.z, c.r + 12) < c.r + 10);
  assert.notEqual(blockAt(...spot).kind, 'pivot');
  setPivotBlocker(null);
  assert.equal(blockAt(...spot).kind, 'pivot');
});

test('farm ground drives like it looks: firm tracks, no silt or soft sand anywhere on farmland', () => {
  const seen = new Set();
  for (let day = 0; day < 365; day += 45) for (let x = -2000; x < 2000; x += 37) for (let z = -1500; z < 1500; z += 41) {
    const key = farmSurfaceKey(x, z, day); seen.add(key);
    if (farmAt(x, z).part === 'lane') assert.equal(key, 'hardpack');
  }
  assert.deepEqual([...seen].sort(), ['dirt', 'dryGrass', 'grass', 'hardpack', 'looseDirt']);
  const site = { x: 0, z: 0, w: 40, d: 30 };
  assert.equal(siteSurfaceKey(site, 0, 0), 'gravel'); assert.equal(siteSurfaceKey(site, 18, 0), 'dirt');
  assert.ok(SHOULDER >= 4);
  assert.ok(parcelRect(blockAt(0, 0).parcels[0]));
});
