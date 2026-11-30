import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutPaddock, paddockColliders, paddockMask, paddockSurface, PADS, CAMP, PD } from './paddock.js';
import { ARENA, layoutStadium, stadiumColliders } from './stadium.js';
import { stompMask } from './stomp.js';
import { MX_CTRL, MX_MID_CTRL, MX } from './mx.js';
import { makePath } from './kit.js';

// a stand-in for the real ground: the Proving Grounds flat at 38.7 m, and the hillside under the MX rising west of x 1500
const ground = (x, z) => 38.7 + Math.max(0, (1500 - x) * 0.09) + 0.4 * Math.sin(z * 0.03);
const L = layoutPaddock({ ground });
const mx = [makePath(MX_CTRL, true), makePath(MX_MID_CTRL, false)];
const dirtX = z => 1590 + 12 * Math.sin(z * 0.012) + 6 * Math.sin(z * 0.031 + 1);   // the dirt strip's line (county.js)
const box = (o, w, d) => { const ax = Math.sin(o.ry), az = Math.cos(o.ry); return { o, ax, az, w, d }; };
const inBox = (b, x, z, m = 0) => { const dx = x - b.o.x, dz = z - b.o.z, along = dx * b.ax + dz * b.az, across = dx * b.az - dz * b.ax; return Math.abs(along) <= b.d / 2 + m && Math.abs(across) <= b.w / 2 + m; };
const props = () => [
  ...L.garages.map(g => box({ ...g, ry: Math.PI / 2 }, 12, g.len)), ...L.haulers.map(h => box(h, 2.6, 21)), ...L.stands.map(s => box({ ...s, ry: s.ry + Math.PI / 2 }, 12, s.len)),
  box(L.tower, 7, 7), ...L.cars.map(c => box(c, 2, c.pickup ? 5.4 : 4.6)), ...L.rvs.map(v => box(v, 2.6, v.kind === 'van' ? 6 : 9)),
  ...L.tents.map(t => box(t, t.w, t.d)), ...L.buildings.map(b => box({ ...b, ry: b.ry + Math.PI / 2 }, b.dep, b.len)),
];

test('paddock: every road, lane and prop stays off the MX, the stadium, the stomping grounds and the dirt strip', () => {
  for (const rd of L.roads) for (const p of rd.path.pts) {
    for (const path of mx) for (let i = 0; i < path.pts.length; i += 4) assert.ok(Math.hypot(path.pts[i].x - p.x, path.pts[i].z - p.z) > MX.core + MX.shoulder + PD.lane, `${rd.name} runs into the MX at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    assert.ok(Math.abs(p.x - ARENA.x) > ARENA.hx + ARENA.stand || Math.abs(p.z - ARENA.z) < ARENA.gate - PD.lane, `${rd.name} runs into the stadium`);
    assert.equal(stompMask(p.x, p.z), 0);
  }
  for (const b of props()) {
    for (const path of mx) for (let i = 0; i < path.pts.length; i += 4) assert.ok(!inBox(b, path.pts[i].x, path.pts[i].z, MX.core + 2), 'a prop on the MX');
    assert.ok(!inBox(b, dirtX(b.o.z), b.o.z, 6), `a prop on the dirt strip at ${b.o.x},${b.o.z}`);
    assert.ok(Math.abs(b.o.x - ARENA.x) > ARENA.hx + ARENA.stand + 4 || Math.abs(b.o.z - ARENA.z) > ARENA.hz + ARENA.stand + 4, 'a prop in the stadium');
  }
  const st = layoutStadium({ floor: 38.7 }), lane = L.roads.find(r => r.name === 'PG stadium lane');
  for (const [x, z, r] of stadiumColliders(st)) for (const p of lane.path.pts) assert.ok(Math.hypot(x - p.x, z - p.z) > r + PD.lane, 'the stadium lane hits a stand or the wall');
});

test('paddock: the props do not overlap each other or sit on a lane', () => {
  const list = props(), corners = b => [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]].map(([u, v]) => [b.o.x + b.ax * v * b.d / 2 + b.az * u * b.w / 2, b.o.z + b.az * v * b.d / 2 - b.ax * u * b.w / 2]);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (Math.hypot(list[i].o.x - list[j].o.x, list[i].o.z - list[j].o.z) > 60) continue;
    assert.ok(!corners(list[j]).some(([x, z]) => inBox(list[i], x, z, -0.05)) && !corners(list[i]).some(([x, z]) => inBox(list[j], x, z, -0.05)), `props overlap at ${list[i].o.x},${list[i].o.z} / ${list[j].o.x},${list[j].o.z}`);
  }
  for (const b of list) for (const rd of L.roads) for (const p of rd.path.pts) assert.ok(!inBox(b, p.x, p.z, PD.lane - 0.5), `a prop on ${rd.name} at ${b.o.x},${b.o.z}`);
});

test('paddock: pads are flat and keep their surface; the camping field and lanes hold the RVs and tents', () => {
  assert.equal(paddockSurface(1700, -1880), 'hardpack'); assert.equal(paddockSurface(1850, -1750), 'hardpack'); assert.equal(paddockSurface(1470, -1700), 'hardpack');
  assert.equal(paddockSurface(1700, -2020), null);
  for (const k of ['paddock', 'parking']) assert.ok(Math.abs(L.pads[k].y - 38.7) < 0.5, 'laid at the flat');
  for (const g of [...L.garages, ...L.haulers, ...L.tents.filter(t => t.x > 1600), ...L.stands]) assert.ok(PADS.paddock.x0 <= g.x && g.x <= PADS.paddock.x1 && PADS.paddock.z0 <= g.z && g.z <= PADS.paddock.z1, 'paddock prop off its pad');
  for (const v of [...L.rvs, ...L.campTents, ...L.fires]) assert.ok(v.x > CAMP.x0 && v.x < CAMP.x1 && v.z > CAMP.z0 - 4 && v.z < CAMP.z1, 'camping prop off the field');
  assert.ok(L.rvs.length >= 20 && L.cars.length >= 80 && L.haulers.length === 24 && L.tents.length >= 30);
});

test('paddock: the MX perimeter road is graded (12% at most) and every lane joins up', () => {
  const per = L.roads.find(r => r.name === 'MX perimeter road').path.pts;
  for (let i = 1; i < per.length; i++) assert.ok(Math.abs(per[i].ph - per[i - 1].ph) / 0.5 <= PD.perimGrade + 1e-9, `too steep at s ${per[i].s}`);
  assert.ok(per[0].z > -1590 && Math.abs(per[0].x - 1150) < 5, 'starts on the PG access road');
  const loop = L.roads.find(r => r.name === 'PG camping loop').path.pts, near = (p, pts) => pts.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 4);
  assert.ok(near(per[per.length - 1], loop), 'the perimeter road ends on the camping loop');
  const spur = L.roads.find(r => r.name === 'PG camping spur').path.pts;
  assert.ok(near(spur[spur.length - 1], loop) && paddockSurface(spur[0].x, spur[0].z) === 'hardpack', 'the spur joins the paddock to the loop');
  for (const name of ['PG paddock gate', 'PG stadium lane']) { const p = L.roads.find(r => r.name === name).path.pts; assert.ok(Math.abs(p[0].x - 1800) < 20, `${name} leaves the HQ road`); }
});

test('paddock: colliders sit in the cleared area; the HQ yard stays clear', () => {
  const mask = paddockMask(L);
  for (const [x, z] of paddockColliders(L)) assert.equal(mask(x, z), 1, `a collider outside the cleared area at ${x},${z}`);
  assert.ok(paddockColliders(L).length < 800, 'keep the obstacle list lean');
  for (const b of props()) assert.ok(!(Math.abs(b.o.x - 1625) < 40 && Math.abs(b.o.z + 1580) < 40), 'a prop in the HQ yard');
});
