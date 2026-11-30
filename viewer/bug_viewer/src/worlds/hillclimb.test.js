import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutHillClimb, climbProfile, hillClimbColliders, hillClimbMask, hayBales, HC, HC_CTRL } from './hillclimb.js';
import { makePath } from './kit.js';
import { ARENA } from './stadium.js';
import { stompMask } from './stomp.js';
import { RX_LINE_CTRL } from './rallycross.js';
import { MX_CTRL } from './mx.js';

// a stand-in for the real escarpment: a gentle apron rising north, then a cliff band between z -1000 and -1090
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ground = (x, z) => 17 + 0.09 * Math.max(0, -800 - z) + 30 * ss(-1000, -1090, z) + 1.5 * Math.sin(x * 0.05);
const L = layoutHillClimb({ ground }), pts = L.path.pts;

test('hill climb: the profile only climbs, never steeper than 14% (7% in the hairpins)', () => {
  const H = pts.map(p => p.hc);
  for (let i = 1; i < H.length; i++) {
    const g = (H[i] - H[i - 1]) / 0.5;
    assert.ok(g >= -1e-9, `dips at s ${pts[i].s}`);
    assert.ok(g <= (Math.abs(pts[i].k) > 1 / 25 ? HC.hairpinGrade : HC.grade) + 1e-9, `too steep at s ${pts[i].s}`);
  }
  const flat = makePath([[0, 0], [200, 0]], false), fh = climbProfile(flat, () => 5);
  assert.ok(fh.every(h => Math.abs(h - 5) < 1e-9), 'on flat ground the road lies on the ground');
});
test('hill climb: start, hairpin 1, half way, hairpin 2, finish in that order; paved and gravel halves', () => {
  const f = L.features;
  assert.ok(f.start > 300 && f.start < f.hairpin1 && f.hairpin1 < f.mid && f.mid < f.hairpin2 && f.hairpin2 < f.finish && f.finish < L.path.total - 50);
  assert.ok(L.finish.y - L.start.y > 40, 'climbs more than 40 m from start to finish');
  assert.ok(pts.some(p => p.paved) && pts.find(p => p.paved).s >= f.start - 21 && !pts.find(p => p.s > f.mid + 1).paved);
  assert.equal(L.paintOpts.classify(1, { paved: true }), 'asphalt'); assert.equal(L.paintOpts.classify(1, { paved: false }), 'gravel');
});
test('hill climb: the legs never come within 19 m of another part of the road (room for both shoulders)', () => {
  for (let i = 0; i < pts.length; i += 4) for (let j = i + 4; j < pts.length; j += 4) {
    if (pts[j].s - pts[i].s < 70) continue;
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) >= 19, `too close at s ${pts[i].s} / ${pts[j].s}`);
  }
  assert.deepEqual(HC_CTRL[0], [852, -803], 'starts at county highway 0');
});
test('hill climb: guardrails and hay bales stay off the road; spectator spots sit back from it', () => {
  assert.ok(L.rails.length > 20, 'the drop-offs have guardrails');
  for (const r of L.rails) assert.ok(pts.every(p => Math.hypot(r.x - p.x, r.z - p.z) >= HC.core + 0.5), 'a guardrail on the road');
  for (const b of hayBales(L)) assert.ok(pts.every(p => Math.hypot(b.x - p.x, b.z - p.z) >= HC.core + 4), 'a hay bale on the road');
  for (const s of L.spots) assert.ok(pts.every(p => Math.hypot(s.x - p.x, s.z - p.z) >= 15), 'a spectator spot too close');
  const mask = hillClimbMask(L); for (const [x, z] of hillClimbColliders(L, ground)) assert.equal(mask(x, z), 1, 'a collider outside the cleared area');
});
test('hill climb: clear of the stadium, the stomping grounds, the rallycross and the MX compound', () => {
  for (const p of pts) {
    assert.ok(Math.abs(p.x - ARENA.x) > ARENA.hx + 40 || Math.abs(p.z - ARENA.z) > ARENA.hz + 40, 'runs into the stadium');
    assert.equal(stompMask(p.x, p.z), 0);
    for (const [x, z] of [...RX_LINE_CTRL, ...MX_CTRL]) assert.ok(Math.hypot(p.x - x, p.z - z) > 150, 'runs into another course');
  }
});
