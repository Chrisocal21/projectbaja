import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSpots, spotLookup, SPOT_KINDS } from './playSpots.js';
import { makePath } from './kit.js';
import { MAP_STOMPS, STOMP } from './stomp.js';

const line = (pts, id, name) => { const P = makePath(pts, false); return { id, name, start: { x: P.pts[20].x, z: P.pts[20].z, tx: P.pts[20].tx, tz: P.pts[20].tz }, route: P.pts.filter((_, i) => i % 8 === 0).map(q => ({ x: q.x, z: q.z })) }; };
const courses = [line([[0, 0], [300, 0]], 'mx', 'MX'), line([[0, 500], [0, 900]], 'hc4', 'NORTHWEST HILL CLIMB'), line([[1000, 0], [1400, 300]], 'rs1', 'SOUTHWEST STAGE'), line([[2000, 0], [2000, 400]], 'hillclimb', 'HILL CLIMB'), line([[3000, 0], [3200, 0]], 'circuit', 'PG CIRCUIT')];
const stomps = [{ id: 'pg', name: 'PG stomping grounds', ...STOMP }, ...MAP_STOMPS.map(a => ({ id: a.id, x: a.x, z: a.z, rx: 200, rz: 200 }))];
const S = buildSpots({ courses, stomps });

test('play spots: courses, hill climbs, stages and stomping grounds in one list, with readable names, kinds, start poses and reaches', () => {
  assert.deepEqual(S.map(s => s.kind), ['course', 'climb', 'stage', 'climb', 'course', 'stomp', ...MAP_STOMPS.map(() => 'stomp')]);
  assert.deepEqual(S.slice(0, 5).map(s => s.name), ['MX', 'Northwest Hill Climb', 'Southwest Stage', 'Hill Climb', 'PG Circuit']);
  assert.ok(Math.abs(S[0].h - Math.PI / 2) < 1e-6, 'a course heading +x faces +x (h = atan2(tx, tz))');
  assert.equal(S[5].name, 'PG stomping grounds'); assert.equal(S[6].name, 'Stomping grounds'); assert.equal(S[6].reach, 230);
  for (const k of Object.keys(SPOT_KINDS)) assert.ok(S.some(s => s.kind === k));
  assert.equal(new Set(S.map(s => s.id)).size, S.length, 'ids are unique');
});
test('play spots: the lookup finds the course you are on (within 18 m of its line) and the stomping ground you are in, else nothing', () => {
  const at = spotLookup(S);
  assert.equal(at(150, 10)?.id, 'mx'); assert.equal(at(150, 25), null);
  assert.equal(at(5, 700)?.id, 'hc4'); assert.equal(at(1200, 150)?.id, 'rs1');
  const a = MAP_STOMPS[0]; assert.equal(at(a.x + 150, a.z - 100)?.id, a.id); assert.equal(at(a.x + 190, a.z + 190), null);
  assert.equal(at(-5000, -5000), null);
});
