import test from 'node:test';
import assert from 'node:assert/strict';
import { townPlan, townLots, townStreets, TOWN_BOX, WATER_TOWER, STREET_HALF, WALK, MAIN_Z, inTown, lotToWorld } from './elCentro.js';

const SPINE = -70.7;
const P = townPlan(SPINE);
/** the corners of a building in world metres */
const corners = l => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => lotToWorld(l, a * l.w / 2, b * l.d / 2));
/** distance from (x, z) to a street's centreline */
const toStreet = (s, x, z) => { const [[ax, az], [bx, bz]] = s.pts, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };

test('streets: Main St and the side streets, straight paved roads inside the town', () => {
  const S = townStreets();
  assert.equal(S.filter(s => s.name === 'Main St').length, 1);
  assert.ok(S.every(s => s.kind === 'secondary' && s.town && s.pts.length === 2));
  assert.ok(S.every(s => s.pts.every(([x, z]) => inTown(x, z))));
  const main = S.find(s => s.name === 'Main St');
  assert.ok(main.pts[0][0] < SPINE && main.pts[1][0] > SPINE, 'Main St crosses CA-86');
});

test('every building stands clear of the streets, their sidewalks, CA-86 and each other, inside the town', () => {
  const built = P.lots.filter(l => l.kind === 'store' || l.kind === 'house');
  assert.ok(P.lots.filter(l => l.kind === 'store').length >= 30 && P.lots.filter(l => l.kind === 'house').length >= 30);
  for (const l of built) {
    // sample the footprint's edges, not just its corners
    const cs = corners(l), pts = cs.flatMap((c, i) => { const d = cs[(i + 1) % 4]; return Array.from({ length: 9 }, (_, k) => [c[0] + (d[0] - c[0]) * k / 8, c[1] + (d[1] - c[1]) * k / 8]); });
    for (const [x, z] of pts) {
      assert.ok(inTown(x, z), `${l.kind} at ${l.x},${l.z} leaves the town`);
      for (const s of P.streets) assert.ok(toStreet(s, x, z) >= STREET_HALF + WALK - 0.01, `${l.kind} at ${l.x.toFixed(1)},${l.z.toFixed(1)} is on ${s.name} or its sidewalk`);
      assert.ok(Math.abs(x - SPINE) > STREET_HALF + WALK, `${l.kind} at ${l.x},${l.z} is on CA-86`);
    }
  }
  for (let i = 0; i < built.length; i++) for (let j = i + 1; j < built.length; j++) {
    const a = built[i], b = built[j], ra = corners(a), rb = corners(b);
    const box = r => ({ x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), z0: Math.min(...r.map(p => p[1])), z1: Math.max(...r.map(p => p[1])) });
    const A = box(ra), B = box(rb), overlap = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) > 0.05 && Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0) > 0.05;
    assert.ok(!overlap, `${a.kind} at ${a.x},${a.z} overlaps ${b.kind} at ${b.x},${b.z}`);
  }
});

test('storefronts face Main Street; homes face a side street', () => {
  for (const l of P.lots.filter(l => l.kind === 'store')) {
    const [fx, fz] = lotToWorld(l, 0, l.d / 2 + WALK + STREET_HALF);   // straight out of the shop front, across the sidewalk
    assert.ok(Math.abs(fz - MAIN_Z) < 0.01, `shop at ${l.x},${l.z} faces z ${fz}`);
    assert.ok(Number.isFinite(fx));
  }
  for (const l of P.lots.filter(l => l.kind === 'house')) {
    const [, fz] = lotToWorld(l, 0, l.d / 2 + l.set + WALK + STREET_HALF);
    assert.ok(P.streets.some(s => s.pts[0][1] === s.pts[1][1] && Math.abs(s.pts[0][1] - fz) < 0.01), `house at ${l.x},${l.z} faces nothing`);
  }
});

test('the ground: sidewalks are concrete, front yards lawn, nothing outside the town', () => {
  const G = P.ground;
  assert.equal(G(SPINE + 40, MAIN_Z + STREET_HALF + 1.5), 'concrete');
  const h = P.lots.find(l => l.kind === 'house'), t = h.lot, lawnX = t.x - h.drive * (t.w / 2 - 1);
  assert.ok(['grass', 'dryGrass'].includes(G(lawnX, t.front + t.side * 2)), 'front yard');
  assert.equal(G(t.x + h.drive * (t.w / 2 - 2.2), t.front + t.side * 2), 'concrete', 'driveway');
  assert.equal(G(0, 0), null); assert.equal(G(TOWN_BOX.x1 + 5, MAIN_Z), null);
});

test('sidewalks run beside the streets and never across a roadway', () => {
  for (const w of P.walks) {
    const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
    assert.ok(P.streets.some(s => toStreet(s, cx, cz) < STREET_HALF + WALK + 0.01), 'beside a street');
    for (const s of P.streets) {
      const [[ax, az], [bx, bz]] = s.pts, alongX = az === bz;
      if (alongX ? (w.x1 - w.x0 < w.z1 - w.z0) : (w.z1 - w.z0 < w.x1 - w.x0)) {   // a walk running across this street: it must stop short of the roadway
        const inside = alongX ? (w.z0 < az + STREET_HALF && w.z1 > az - STREET_HALF && w.x1 > Math.min(ax, bx) && w.x0 < Math.max(ax, bx)) : (w.x0 < ax + STREET_HALF && w.x1 > ax - STREET_HALF && w.z1 > Math.min(az, bz) && w.z0 < Math.max(az, bz));
        assert.ok(!inside, `walk ${JSON.stringify(w)} crosses ${s.name}`);
      }
    }
    assert.ok(!(w.x0 < SPINE + STREET_HALF && w.x1 > SPINE - STREET_HALF), 'walk across CA-86');
  }
});

test('the water tower stands on the farmland south-east of town, off the streets and short of I-8', () => {
  assert.ok(!inTown(WATER_TOWER.x, WATER_TOWER.z, 5));
  assert.ok(WATER_TOWER.x > SPINE && WATER_TOWER.z > MAIN_Z, 'south-east');
  assert.ok(781 - 10.8 - WATER_TOWER.z > 20, 'clear of I-8');
  assert.ok(P.colliders.some(([x, z]) => Math.hypot(x - WATER_TOWER.x, z - WATER_TOWER.z) < WATER_TOWER.r), 'its legs are solid');
});

test('the plan is the same every time (no randomness)', () => {
  const a = JSON.stringify(townLots(SPINE)), b = JSON.stringify(townLots(SPINE));
  assert.equal(a, b);
});
