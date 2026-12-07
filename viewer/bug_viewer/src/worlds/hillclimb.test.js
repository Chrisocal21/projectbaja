import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutHillClimb, climbProfile, hillClimbColliders, hillClimbMask, hayBales, HC, HC_CTRL } from './hillclimb.js';
import { makePath } from './kit.js';
import { ARENA } from './stadium.js';
import { stompMask } from './stomp.js';
import { RX_LINE_CTRL } from './rallycross.js';
import { MX_CTRL } from './mx.js';
import { pgCourses } from './raceTiming.js';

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

// ---------------- M2: the planner and the hill climbs round the map ----------------
import { planClimb, layoutMapClimb, MAP_CLIMBS, bendSpots } from './hillclimb.js';
import { MAP_STOMPS } from './stomp.js';

test('hill climb planner: a road up a 30% slope switches back (ok() fences it 420 m either side), never climbs over 14% once graded, and its legs keep 19 m apart', () => {
  const slope = (x, z) => 0.3 * Math.max(0, Math.min(330, -z)) + 0.6 * Math.sin(x * 0.07);
  const line = planClimb({ ground: slope, from: [0, 40], to: [0, -360], ok: (x, z) => Math.abs(x) < 420 });
  assert.ok(line && line.length > 30, 'found a road');
  for (let i = 1; i < line.length; i++) assert.ok(Math.abs(Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) - 12) < 1e-6, '12 m steps');
  assert.deepEqual(line[0], [0, 40]); assert.ok(Math.hypot(line.at(-1)[0], line.at(-1)[1] + 360) < 25, 'ends at the top');
  assert.ok(line.every(([x]) => Math.abs(x) < 420), 'stays where ok() allows');
  const path = makePath(line, false), P = path.pts, H = climbProfile(path, slope);
  let worst = 0; P.forEach((p, i) => { worst = Math.max(worst, Math.abs(H[i] - slope(p.x, p.z))); });
  assert.ok(worst < 9, `cut or fill ${worst.toFixed(1)} m`);
  assert.ok(H.at(-1) - H[0] > 85, 'climbs the slope');
  let turns = 0; for (let i = 140; i < P.length; i += 10) { let d = Math.abs(P[i].h - P[i - 140].h); if (d > Math.PI) d = 2 * Math.PI - d; if (d > 2.6) { turns++; i += 140; } }
  assert.ok(turns >= 1, `switches back (${turns} hairpins)`);
  for (let i = 0; i < P.length; i += 4) for (let j = i + 4; j < P.length; j += 4) if (P[j].s - P[i].s >= 70) assert.ok(Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) >= 19, 'legs too close');
  assert.equal(planClimb({ ground: slope, from: [0, 40], to: [0, -360], ok: (x, z) => z > -100 }), null, 'no road when the top is fenced off');
});
test('hill climbs round the map: four of them, 0.9-1.3 km, legs 19 m apart, apart from each other, the PG climb and the stomping grounds; timed as stages', () => {
  assert.equal(MAP_CLIMBS.length, 4);
  const all = MAP_CLIMBS.map(d => layoutMapClimb(d, { ground: (x, z) => 10 - 0.1 * z }));
  for (const L of all) {
    const pts = L.path.pts;
    assert.ok(L.path.total > 900 && L.path.total < 1300, `${L.id} is ${L.path.total} m`);
    assert.ok(L.features.start > 20 && L.features.start < 80 && L.features.finish === L.path.total - 40);
    for (let i = 0; i < pts.length; i += 4) for (let j = i + 4; j < pts.length; j += 4) if (pts[j].s - pts[i].s >= 70) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) >= 19, `${L.id} legs too close`);
    for (const M of [L.path, makePath(HC_CTRL, false)]) if (M !== L.path) for (const p of pts) assert.ok(M.pts.every(q => Math.hypot(p.x - q.x, p.z - q.z) > 500), `${L.id} near the PG climb`);
    for (const p of pts) for (const a of MAP_STOMPS) assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 260, `${L.id} runs into stomping ground ${a.id}`);
    for (const o of all) if (o !== L) for (let i = 0; i < pts.length; i += 10) assert.ok(o.path.pts.every(q => Math.hypot(pts[i].x - q.x, pts[i].z - q.z) > 300), `${L.id} near ${o.id}`);
    for (const s of L.spots) assert.ok(pts.every(p => Math.hypot(s.x - p.x, s.z - p.z) >= 16));
    assert.ok(pts.every(p => Math.abs(p.x) < 5900 && Math.abs(p.z) < 5900), 'inside the painted ground (12 km square)');
  }
  assert.ok(bendSpots(makePath([[0, 0], [500, 0]], false), 0, 500).length === 0, 'a straight has no bends to watch from');
  const C2 = pgCourses({ climbs: all }), ids = C2.map(c => c.id);
  assert.deepEqual(ids, ['hc2', 'hc3', 'hc4', 'hc5']);
  for (const c of C2) assert.ok(c.kind === 'stage' && c.notes.length >= 5 && c.gates.length >= 8, c.id);
});
test('the end-mirrored mean keeps a line\'s ends on its ground, a straight slope straight, and does not lift an end on a rise', async () => {
  const { endMean } = await import('./hillclimb.js');
  const slope = Array.from({ length: 200 }, (_, i) => 5 + i * 0.06), m = endMean(slope, 20);
  for (let i = 0; i < 200; i++) assert.ok(Math.abs(m[i] - slope[i]) < 1e-9);
  const valley = Array.from({ length: 200 }, (_, i) => Math.max(0, (i - 20) * 0.1)), v = endMean(valley, 20);   // a flat road, then the climb leaves it
  assert.ok(Math.abs(v[0]) < 0.05, `the end sits ${v[0].toFixed(2)} m off its ground`);
});
test('a climb with a turnaround pad levels out into it (no crest past the finish)', () => {
  const H = pts.map(p => p.hc), n = H.length;
  assert.ok(Math.abs(H[n - 1] - H[n - 2]) / 0.5 < 0.01, 'level at the pad');
  assert.ok(Math.abs(L.pad.y - H[n - 1]) < 1e-9);
});
