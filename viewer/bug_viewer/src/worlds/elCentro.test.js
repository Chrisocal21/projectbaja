import test from 'node:test';
import assert from 'node:assert/strict';
import { townPlan, townLots, townStreets, TOWN_BOX, WATER_TOWER, STREET_HALF, MAIN_HALF, WALK, MAIN_Z, inTown, lotToWorld, CAR_MODELS, carportAt, SCHOOL, schoolPlan, schoolGround, schoolLines, nearRail } from './elCentro.js';

const SPINE = -70.7;
const P = townPlan(SPINE);
/** the corners of a building in world metres */
const corners = l => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => lotToWorld(l, a * l.w / 2, b * l.d / 2));
/** distance from (x, z) to a street's centreline */
const toStreet = (s, x, z) => { const [[ax, az], [bx, bz]] = s.pts, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };

test('streets: Main St and the side streets, straight paved roads inside the town', () => {
  const S = townStreets();
  assert.equal(S.filter(s => s.name === 'Main St').length, 1);
  assert.ok(S.every(s => s.kind === (s.name === 'Main St' ? 'major' : 'secondary') && s.town && s.pts.length === 2));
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
      for (const s of P.streets) assert.ok(toStreet(s, x, z) >= (s.name === 'Main St' ? MAIN_HALF : STREET_HALF) + WALK - 0.01, `${l.kind} at ${l.x.toFixed(1)},${l.z.toFixed(1)} is on ${s.name} or its sidewalk`);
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
    const [fx, fz] = lotToWorld(l, 0, l.d / 2 + WALK + MAIN_HALF);   // straight out of the shop front, across the sidewalk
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
  assert.equal(G(SPINE + 40, MAIN_Z + MAIN_HALF + 1.5), 'concrete');
  const h = P.lots.find(l => l.kind === 'house'), t = h.lot, lawnX = t.x - h.drive * (t.w / 2 - 1);
  assert.ok(['grass', 'dryGrass'].includes(G(lawnX, t.front + t.side * 2)), 'front yard');
  assert.equal(G(t.x + h.drive * (t.w / 2 - 2.2), t.front + t.side * 2), 'concrete', 'driveway');
  assert.equal(G(0, 0), null); assert.equal(G(TOWN_BOX.x1 + 5, MAIN_Z), null);
});

test('sidewalks run beside the streets and never across a roadway', () => {
  for (const w of P.walks) {
    const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
    assert.ok(P.streets.some(s => toStreet(s, cx, cz) < (s.name === 'Main St' ? MAIN_HALF : STREET_HALF) + WALK + 0.01), 'beside a street');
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

/** a parked car's footprint corners */
const carBox = c => { const M = CAR_MODELS[c.model], fx = Math.sin(c.ry), fz = Math.cos(c.ry); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + fz * a * M.w / 2 + fx * b * M.len / 2, c.z - fx * a * M.w / 2 + fz * b * M.len / 2]); };
const aabb = r => ({ x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), z0: Math.min(...r.map(p => p[1])), z1: Math.max(...r.map(p => p[1])) });
const hit = (A, B, m = 0.05) => Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) > m && Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0) > m;

test('parked cars: along the Main St curbs, in driveways and carports and in the lots; never on a building, a sidewalk, a travel lane or each other', () => {
  const C = P.cars, by = w => C.filter(c => c.where === w);
  assert.ok(by('curb').length >= 8 && by('drive').length >= 8 && C.length <= 45, `curb ${by('curb').length}, drive ${by('drive').length}`);
  assert.ok(C.every(c => c.model in CAR_MODELS && /^#[0-9a-f]{6}$/.test(c.paint) && inTown(c.x, c.z)));
  const built = P.lots.filter(l => l.kind === 'store' || l.kind === 'house').map(l => aabb(corners(l)));
  const boxes = C.map(c => aabb(carBox(c)));
  boxes.forEach((B, i) => {
    const c = C[i];
    assert.ok(!built.some(A => hit(A, B)), `${c.where} car at ${c.x.toFixed(1)},${c.z.toFixed(1)} is in a building`);
    for (let j = i + 1; j < boxes.length; j++) assert.ok(!hit(B, boxes[j], 0.2), `cars at ${c.x.toFixed(1)},${c.z.toFixed(1)} and ${C[j].x.toFixed(1)},${C[j].z.toFixed(1)} overlap`);
    for (const w of P.walks) assert.ok(!hit(B, w, 0.1), `${c.where} car at ${c.x.toFixed(1)},${c.z.toFixed(1)} is on a sidewalk`);
    assert.ok(Math.abs(c.x - SPINE) > 8, 'off CA-86');
    if (c.where === 'curb') {
      assert.ok(Math.min(Math.abs(B.z0 - MAIN_Z), Math.abs(B.z1 - MAIN_Z)) >= 4.0, 'leaves a full travel lane each way (room for a car beside the parked ones, not just down the middle)');
      assert.ok(Math.max(Math.abs(B.z0 - MAIN_Z), Math.abs(B.z1 - MAIN_Z)) <= MAIN_HALF - 0.45, 'stays off the curb');
      assert.equal(Math.sign(Math.sin(c.ry)), Math.sign(c.z - MAIN_Z), 'with the traffic: south side east, north side west');
    }
  });
});

test('a carport car stands under its carport', () => {
  const withPort = P.lots.filter(l => l.kind === 'house' && l.carport), cars = P.cars.filter(c => c.where === 'drive');
  const under = withPort.filter(l => { const [x, z] = carportAt(l); return cars.some(c => Math.hypot(c.x - x, c.z - z) < 0.01); });
  assert.ok(under.length >= 2);
  for (const l of withPort) { const [x, z] = carportAt(l), t = l.lot; assert.ok(Math.abs(x - t.x) < t.w / 2, 'the carport is on its own lot'); assert.ok(Math.sign(x - l.x) === l.drive, 'on the driveway side'); void z; }
});

test('parked cars are solid', () => {
  for (const c of P.cars) assert.ok(P.colliders.some(([x, z, r]) => Math.hypot(x - c.x, z - c.z) < r));
});

test('the school and its fields: east of the last side street, short of CA-111 and the water tower, inside the town', () => {
  const S = schoolPlan(), F = S.field, H = S.home;
  const CA111_WEST_EDGE = 175 - 4.4;   // CA-111's line runs x 175-187 past the town (probed Nov 29), half-width 4.4
  assert.ok(SCHOOL.x1 < CA111_WEST_EDGE - 2 && SCHOOL.x0 > 98 + STREET_HALF + WALK, 'between the side street sidewalk and CA-111');
  assert.ok(Math.hypot(WATER_TOWER.x - WATER_TOWER.x, SCHOOL.z1 - WATER_TOWER.z) > 14, 'short of the water tower');
  for (const [x, z] of [[SCHOOL.x0, SCHOOL.z0], [SCHOOL.x1, SCHOOL.z1]]) assert.ok(inTown(x, z));
  // the diamond's fence and the football field fit the grounds; the building stands between them
  assert.ok(H.x + S.fence <= SCHOOL.x1 + 0.01 && H.z + S.fence < S.lot.z0 && H.x - 5 >= SCHOOL.x0 - 0.01 && H.z - 5 >= SCHOOL.z0 - 0.01);
  assert.ok(F.x0 > SCHOOL.x0 && F.x1 < SCHOOL.x1 && F.z0 > S.building.z + S.building.w / 2 && F.z1 < SCHOOL.z1);
  // ground: dirt on the skin and mound, grass in the field, concrete in the lot; nothing outside
  assert.equal(schoolGround(H.x + S.base * 0.48, H.z + S.base * 0.48), 'dirt');
  assert.equal(schoolGround(H.x + S.base / 2, H.z + 4), 'grass');
  assert.equal(schoolGround(H.x + S.base * 1.2, H.z + S.base * 0.3), 'dirt', 'between first and second, on the skin');
  assert.equal(schoolGround(H.x + 35, H.z + 30), 'grass', 'the outfield');
  assert.equal(schoolGround((F.x0 + F.x1) / 2, (F.z0 + F.z1) / 2), 'grass');
  assert.equal(schoolGround(S.lot.x0 + 2, (S.lot.z0 + S.lot.z1) / 2), 'concrete');
  assert.equal(schoolGround(0, 0), null); assert.equal(P.ground(F.x0 + 4, F.z0 + 10), 'grass');
  assert.ok(schoolLines().length >= 15);
  // solid: the building's walls, the fences, goal posts, light poles; the school lot's cars stay off the building and the flagpole
  assert.ok(P.colliders.some(([x, z]) => Math.abs(x - (S.building.x - S.building.d / 2 + 0.3)) < 0.5 && Math.abs(z - S.building.z) < 2));
  for (const [x, z] of S.lights) assert.ok(P.colliders.some(c => Math.hypot(c[0] - x, c[1] - z) < 0.01));
  const B = S.building, bx0 = B.x - B.d / 2, bx1 = B.x + B.d / 2, bz0 = B.z - B.w / 2, bz1 = B.z + B.w / 2;
  for (const c of P.cars.filter(c => c.x > SCHOOL.x0 - 1)) { const A = aabb(carBox(c)); assert.ok(!(A.x1 > bx0 && A.x0 < bx1 && A.z1 > bz0 && A.z0 < bz1), 'car in the school'); assert.ok(Math.hypot(c.x - S.flag.x, c.z - S.flag.z) > 2.5, 'car on the flagpole'); }
});

test('the rail line through town: no building, tree or parked car on its right of way, and the sidewalks stop short of the bed', () => {
  const P = townPlan(-72);
  for (const l of P.lots) if (l.kind !== 'lot') for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const [x, z] = lotToWorld(l, u * l.w / 2, v * l.d / 2); assert.ok(!nearRail(x, z, 8.9), `${l.kind} ${l.x.toFixed(0)},${l.z.toFixed(0)}`); }
  for (const t of P.trees) assert.ok(!nearRail(t.x, t.z, 8.9));
  for (const c of P.cars) assert.ok(!nearRail(c.x, c.z, 11.9));
  for (const w of P.walks) for (const [x, z] of [[w.x0, w.z0], [w.x1, w.z1], [(w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2]]) assert.ok(!nearRail(x, z, 4), `walk ${x.toFixed(0)},${z.toFixed(0)}`);
  assert.ok(P.lots.length > 70, String(P.lots.length));   // only the few in its way are gone
  assert.ok(nearRail(-21, MAIN_Z, 1));                     // it does cross Main Street
});
