import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutStadium, stadiumColliders, stadiumMask, stadiumSurface, ARENA, SC } from './stadium.js';
import { STOMP, stompMask } from './stomp.js';
import { RX_LINE_CTRL } from './rallycross.js';
import { MX_CTRL } from './mx.js';

const L = layoutStadium({ floor: 38.7 });
const pts = L.path.pts, u = p => p.x - ARENA.x, v = p => p.z - ARENA.z;

test('stadium: one closed lap of 800-1100 m, all of it on the floor inside the wall', () => {
  assert.ok(L.path.closed && L.path.total > 800 && L.path.total < 1100, `lap ${L.path.total}`);
  for (const p of pts) assert.ok(Math.abs(u(p)) <= ARENA.hx - SC.core - 3 && Math.abs(v(p)) <= ARENA.hz - SC.core - 3, `off the floor at ${p.x},${p.z}`);
});
test('stadium: the lanes never come closer than 18 m to another part of the lap (room for the K-rail between)', () => {
  for (let i = 0; i < pts.length; i += 3) for (let j = i + 1; j < pts.length; j += 3) {
    const ds = Math.abs(pts[i].s - pts[j].s); if (Math.min(ds, L.path.total - ds) < 60) continue;
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) >= 18, `lanes too close at s ${pts[i].s} / ${pts[j].s}`);
  }
});
test('stadium: the jumps and berms are drivable (no face steeper than 0.7, berms only on the outside)', () => {
  const h = pts.map(p => L.paintOpts.extra(p, 0));
  for (let i = 0; i < h.length; i++) assert.ok(Math.abs(h[(i + 1) % h.length] - h[i]) / 0.5 <= 0.7, `face too steep at s ${pts[i].s}`);
  assert.ok(Math.max(...h) >= 2 && Math.max(...h) <= 2.5, 'the big tabletop tops out near 2.2 m');
  const bend = pts.find(p => Math.abs(p.k) > 0.05);
  assert.ok(L.paintOpts.extra(bend, 6 * bend.out) > 1, 'the outside of a hairpin is banked');
  assert.equal(L.paintOpts.extra(bend, -6 * bend.out), bend.sf, 'the inside stays on the floor');
});
test('stadium: the K-rails stay off the track, the wall leaves both gates open', () => {
  for (const r of L.rails) for (const p of pts) assert.ok(Math.hypot(r.x - p.x, r.z - p.z) >= 9.4);
  assert.ok(L.rails.length > 100);
  for (const w of L.wall) assert.ok(!(Math.abs(w.x - ARENA.x) > ARENA.hx - 1 && Math.abs(w.z - ARENA.z) < ARENA.gate), 'a wall panel stands in a gate');
  for (const e of [-1, 1]) assert.ok(L.wall.every(w => Math.hypot(w.x - (ARENA.x + e * ARENA.hx), w.z - ARENA.z) > ARENA.gate - 0.5), 'gate is open');
});
test('stadium: grandstands and light towers stand outside the wall, inside the cleared area, and off each other', () => {
  for (const s of [...L.stands, ...L.lights]) {
    assert.ok(Math.abs(s.x - ARENA.x) > ARENA.hx + 1 || Math.abs(s.z - ARENA.z) > ARENA.hz + 1, 'inside the wall');
    assert.equal(stadiumMask(s.x, s.z), 1);
  }
  for (const [x, z] of stadiumColliders(L)) assert.equal(stadiumMask(x, z), 1, 'a collider outside the cleared area');
  for (const s of L.stands) for (const l of L.lights) { const dx = l.x - s.x, dz = l.z - s.z, along = dx * Math.cos(s.ry) - dz * Math.sin(s.ry), across = dx * Math.sin(s.ry) + dz * Math.cos(s.ry); assert.ok(Math.abs(along) > s.len / 2 + 1 || Math.abs(across) > ARENA.stand / 2 + 1, 'a light tower in a stand'); }
  assert.equal(stadiumSurface(ARENA.x, ARENA.z), 'hardpack'); assert.equal(stadiumSurface(ARENA.x, ARENA.z + ARENA.hz + 5), null);
});
test('stadium: clear of the stomping grounds, the rallycross and the MX compound', () => {
  const box = (x, z, m) => Math.abs(x - ARENA.x) < ARENA.hx + ARENA.stand + m && Math.abs(z - ARENA.z) < ARENA.hz + ARENA.stand + m;
  for (let x = ARENA.x - 140; x <= ARENA.x + 140; x += 4) for (let z = ARENA.z - 100; z <= ARENA.z + 100; z += 4) if (box(x, z, 4)) assert.equal(stompMask(x, z), 0, `stomping grounds reach the stadium at ${x},${z}`);
  for (const [x, z] of [...RX_LINE_CTRL, ...MX_CTRL]) assert.ok(!box(x, z, 20), `a course runs through the stadium at ${x},${z}`);
  assert.ok(STOMP.x - STOMP.rx > ARENA.x + ARENA.hx);
});
