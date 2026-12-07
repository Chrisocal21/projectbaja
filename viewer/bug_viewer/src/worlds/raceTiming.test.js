import test from 'node:test';
import assert from 'node:assert/strict';
import { createTiming, pgCourses, paceNotes, cornerGrade, gateAt, fmtTime, fmtGap } from './raceTiming.js';
import { makePath } from './kit.js';
import { layoutStadium } from './stadium.js';
import { layoutMX } from './mx.js';
import { layoutHillClimb } from './hillclimb.js';

const memStore = () => { const m = {}; return { load: id => m[id] || null, save: (id, r) => { m[id] = JSON.parse(JSON.stringify(r)); }, m }; };
const flat = () => 38.7;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SCC = layoutStadium({ floor: 38.7 }), MXC = layoutMX({ ground: (x, z) => 38.7 + Math.max(0, (1500 - x) * 0.09) });
const HCC = layoutHillClimb({ ground: (x, z) => 17 + 0.09 * Math.max(0, -800 - z) + 30 * ss(-1000, -1090, z) });
const C = pgCourses({ SCC, MXC, HCC });
const course = id => C.find(c => c.id === id);
/** drive a list of points at `v` m/s, one physics step per point */
const drive = (T, pts, v = 20) => { for (let i = 1; i < pts.length; i++) T.step(pts[i].x, pts[i].z, Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z) / v); };
/** the points of a path from s a to s b (wrapping on a closed path), every 1 m */
const along = (path, a, b) => { const out = []; for (let s = a; s <= b; s += 1) { const p = gateAt(path, s, 0); out.push({ x: p.x, z: p.z }); } return out; };

test('race timing: a stadium lap counts on the second crossing of the line; the time, the lap number, position and best are kept', () => {
  const st = memStore(), T = createTiming(C, { store: st }), c = course('stadium'), P = SCC.path, s0 = c.start.s;
  drive(T, along(P, s0 - 30, s0 + 2));
  let v = T.view(); assert.deepEqual(v.names, ['STADIUM']); assert.equal(v.lap, 1); assert.ok(v.t < 0.2);
  drive(T, along(P, s0 + 2, s0 + P.total + 2));
  v = T.view(); assert.equal(v.lap, 2, 'lap 2 under way');
  assert.ok(Math.abs(v.lastLap - P.total / 20) < 0.3, `lap ${v.lastLap} for ${P.total} m at 20 m/s`);
  assert.match(v.flash.text, /^LAP .* NEW BEST · P1$/);
  drive(T, along(P, s0 + 2, s0 + P.total + 2), 25);
  v = T.view(); assert.equal(v.lap, 3); assert.match(v.flash.text, /NEW BEST · P1/);
  assert.equal(st.m.stadium.top.length, 2); assert.ok(st.m.stadium.best < P.total / 20 - 1);
  const mid = c.gates[Math.floor(c.gates.length / 2)].s + 10;   // just past a checkpoint: the gap shows for 4 s after one
  drive(T, along(P, s0 + 2, mid), 15);
  assert.ok(T.view().delta > 0, 'slower than the best at the checkpoint: a plus gap');
  drive(T, along(P, mid, s0 + P.total + 2), 15);
  assert.match(T.view().flash.text, /^LAP .* · \+\d+\.\d\d · P3$/);
});

test('race timing: a lap that misses a checkpoint is not counted; jumping (a teleport) or wandering off stops the clock', () => {
  const T = createTiming(C, { store: memStore() }), c = course('stadium'), P = SCC.path, s0 = c.start.s;
  drive(T, along(P, s0 - 30, s0 + 2));
  const a = gateAt(P, s0 + 100, 0), b = gateAt(P, s0 + P.total - 20, 0), cut = [];
  for (let k = 0; k <= 200; k++) cut.push({ x: a.x + ((b.x - a.x) * k) / 200, z: a.z + ((b.z - a.z) * k) / 200 });
  drive(T, along(P, s0 + 2, s0 + 100)); drive(T, cut); drive(T, along(P, s0 + P.total - 20, s0 + P.total + 2));
  assert.match(T.view().flash.text, /LAP NOT COUNTED/);
  T.step(0, 0, 1 / 120); assert.equal(T.state.run, null, 'a jump ends the run'); assert.match(T.view().flash.text, /TIMING STOPPED/);
  const T2 = createTiming(C, { store: memStore() });
  drive(T2, along(P, s0 - 30, s0 + 30));
  const p = gateAt(P, s0 + 30, 0), away = []; for (let k = 1; k < 400; k++) away.push({ x: p.x + k * 0.5, z: p.z - k * 1.2 });
  let why = null; for (let i = 1; i < away.length && !why; i++) { T2.step(away[i].x, away[i].z, 1.3 / 15); if (!T2.state.run) why = T2.view().flash.text; }
  assert.match(why, /OFF COURSE/);
  const T3 = createTiming(C, { store: memStore() });
  drive(T3, along(P, s0 - 30, s0 + 30)); T3.step(gateAt(P, s0 + 31, 0).x, gateAt(P, s0 + 31, 0).z, 0.01, true);
  assert.equal(T3.state.run, null, 'getting out stops the clock');
});

test('race timing: two courses on one start line run together until the car leaves one of them', () => {
  const A = makePath([[0, 0], [50, 0], [100, 0], [150, 0], [200, 60], [200, 200], [0, 200]], true), B = makePath([[0, 0], [50, 0], [100, 0], [150, 0], [200, -60], [200, -200], [0, -200]], true);
  const mk = (id, P) => ({ id, name: id.toUpperCase(), kind: 'lap', start: gateAt(A, 75, 12), gates: [110, 300, 500, 700].map(s => gateAt(P, s, 12)), route: P.pts });
  const T = createTiming([mk('a', A), mk('b', B)], { store: memStore() });
  drive(T, along(A, 50, 100));
  assert.deepEqual(T.view().names, ['A', 'B']);
  drive(T, along(A, 100, 130));
  assert.deepEqual(T.view().names, ['A', 'B'], 'both took their first checkpoint on the shared straight');
  drive(T, along(A, 130, 300));
  assert.deepEqual(T.view().names, ['A'], 'B dropped out once the car was 25 m off it');
  drive(T, along(A, 300, A.total + 76)); drive(T, along(B, 76, 320));
  const v = T.view(); assert.deepEqual(v.names, ['B']); assert.equal(v.lap, 1, 'a new course starts at lap 1');
});

test('race timing: the hill climb is a stage with a finish line and pace notes (hairpins left and right, grades 1-6)', () => {
  const c = course('hillclimb'), P = HCC.path, f = HCC.features;
  assert.equal(c.kind, 'stage'); assert.ok(Math.abs(c.gates.at(-1).s - f.finish) < 1);
  const hp = s => c.notes.find(n => n.s - 10 <= s && s <= n.s1 + 10);
  assert.equal(hp(f.hairpin1)?.grade, 'H'); assert.equal(hp(f.hairpin2)?.grade, 'H');
  assert.notEqual(hp(f.hairpin1).dir, hp(f.hairpin2).dir, 'the switchback turns one way then the other');
  for (const n of c.notes) assert.ok(n.grade === 'H' || (n.grade >= 1 && n.grade <= 6));
  const T = createTiming(C, { store: memStore() });
  drive(T, along(P, f.start - 20, f.start + 40));
  const v = T.view(); assert.equal(v.kind, 'stage'); assert.ok(v.notes.length === 2 && v.notes[0].dist >= 0);
  drive(T, along(P, f.start + 40, f.finish + 5), 15);
  assert.equal(T.state.run, null); assert.match(T.view().flash.text, /^STAGE .*NEW BEST · P1$/);
});

test('race timing: the MX checkpoints leave the mid line free; gates sit on the track; grades and formats', () => {
  const c = course('mx'), M = MXC.main, a = [1212, -1905], b = [1430, -1985];
  const sa = M.pts.reduce((q, p) => (Math.hypot(p.x - a[0], p.z - a[1]) < Math.hypot(q.x - a[0], q.z - a[1]) ? p : q)).s;
  const sb = M.pts.reduce((q, p) => (Math.hypot(p.x - b[0], p.z - b[1]) < Math.hypot(q.x - b[0], q.z - b[1]) ? p : q)).s;
  assert.ok(c.gates.every(g => g.s % M.total < sa - 5 || g.s % M.total > sb + 5), 'no checkpoint on the part the mid line skips');
  assert.ok(c.gates.length >= 10);
  for (const k of C) assert.ok(k.gates.length >= 5 && k.route.length > 20, k.id);
  assert.equal(cornerGrade(12, 170), 'H'); assert.equal(cornerGrade(30, 60), 2); assert.equal(cornerGrade(150, 30), 6);
  assert.equal(paceNotes(makePath([[0, 0], [500, 0]], false), 0, 499).length, 0, 'a straight has no notes');
  const left = paceNotes(makePath([[0, 0], [0, 100], [-60, 160], [-160, 160]], false), 0, 300);
  assert.equal(left.length, 1); assert.equal(left[0].dir, 'R', 'heading +z then turning to -x is a right turn (yaw 0 looks toward +z; +x is on the left)');
  assert.equal(fmtTime(83.456), '1:23.46'); assert.equal(fmtTime(9.5), '9.50'); assert.equal(fmtTime(0), '--'); assert.equal(fmtGap(-0.4), '-0.40');
});
