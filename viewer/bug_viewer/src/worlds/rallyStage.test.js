import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, layoutStage, stageProfile, RS } from './rallyStage.js';
import { MAP_CLIMBS, HC_CTRL } from './hillclimb.js';
import { MAP_STOMPS } from './stomp.js';
import { makePath } from './kit.js';
import { pgCourses, paceNotes } from './raceTiming.js';

const hills = (x, z) => 40 + 25 * Math.sin(x * 0.004) * Math.cos(z * 0.005) + 3 * Math.sin(x * 0.05);
const all = STAGES.map(d => layoutStage(d, { ground: hills }));

test('rally stage profile: up and down, never steeper than 12% (8% in the tightest turns), crests and dips rounded (the grade turns at most 13% in 20 m); on flat ground it lies on the ground', () => {
  for (const L of all) {
    const P = L.path.pts;
    for (let i = 1; i < P.length; i++) assert.ok(Math.abs(P[i].hc - P[i - 1].hc) / 0.5 <= (Math.abs(P[i].k) > 1 / 25 ? RS.hairpinGrade : RS.grade) + 1e-9, `${L.id} too steep at s ${P[i].s}`);
    assert.ok(P.some((p, i) => i > 0 && p.hc < P[i - 1].hc - 1e-6) && P.some((p, i) => i > 0 && p.hc > P[i - 1].hc + 1e-6), 'climbs and falls');
    const g = i => (P[i + 4].hc - P[i].hc) / 2;
    for (let i = 40; i < P.length - 50; i += 2) assert.ok(Math.abs(g(i + 20) - g(i - 20)) <= 0.13, `${L.id}: a sharp crest or dip at s ${P[i].s}`);
  }
  assert.ok(stageProfile(makePath([[0, 0], [300, 0]], false), () => 7).every(h => Math.abs(h - 7) < 1e-9));
});
test('rally stages: two, 2-4.5 km, twisty (hairpins and tight corners), legs 19 m apart, clear of the hill climbs and stomping grounds; timed with pace notes', () => {
  assert.equal(STAGES.length, 2);
  const climbs = [HC_CTRL, ...MAP_CLIMBS.map(c => c.ctrl)].map(c => makePath(c, false));
  for (const L of all) {
    const P = L.path.pts, f = L.features;
    assert.ok(L.path.total > 2000 && L.path.total < 4500, `${L.id} is ${L.path.total} m`);
    assert.ok(Math.abs(f.start - 40) < 2 && Math.abs(L.path.total - 60 - f.finish) < 2 && L.pad === null, 'starts 40 m in, finishes 60 m from the end, no turnaround pad');
    const banks = L.path.pts.map(p => p.bank); assert.ok(banks.every(w => w >= 6 && w <= 20) && banks.some(w => w > 10), 'banks 6-20 m wide, wider where the road cuts deep or sits high');
    const notes = paceNotes(L.path, f.start, f.finish);
    assert.ok(notes.length >= 15 && notes.filter(n => n.grade === 'H').length >= 2 && notes.filter(n => n.grade !== 'H' && n.grade <= 3).length >= 6, `${L.id}: ${notes.length} corners`);
    for (let i = 0; i < P.length; i += 4) for (let j = i + 4; j < P.length; j += 4) if (P[j].s - P[i].s >= 70) assert.ok(Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) >= 19, `${L.id} legs too close`);
    for (let i = 0; i < P.length; i += 10) {
      const p = P[i];
      assert.ok(Math.abs(p.x) < 5900 && Math.abs(p.z) < 5900, 'inside the painted 12 km square');
      for (const C of climbs) assert.ok(C.pts.every((q, k) => k % 10 || Math.hypot(p.x - q.x, p.z - q.z) > 300), `${L.id} near a hill climb`);
      for (const a of MAP_STOMPS) assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > 260, `${L.id} runs into stomping ground ${a.id}`);
    }
    for (const s of L.spots) assert.ok(P.every(p => Math.hypot(s.x - p.x, s.z - p.z) >= 16));
  }
  const C = pgCourses({ climbs: all });
  assert.deepEqual(C.map(c => c.id), ['rs1', 'rs2']);
  for (const c of C) assert.ok(c.kind === 'stage' && c.gates.length >= 20 && c.notes.length >= 15, c.id);
});
