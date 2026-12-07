// PG7 (PROPOSAL, Nov 30; docs/WORLD_PLAN.md "Race timing"): lap and stage timing on the Proving Grounds courses. Every course is a start line
// and a row of invisible checkpoint lines across the track, taken in order. Crossing a start line starts the clock; a lap counts only when
// every checkpoint was crossed. The circuit and the rallycross share their start line: the clock runs for both until the first checkpoint
// shows which one you are on. There are no other racers yet, so "position" is where a time lands among your own ten best on that course,
// and the gaps are to your best (at each checkpoint, then at the line). The hill climb is a stage: it gets pace notes (a corner's direction
// and its grade, 1 slowest to 6 fastest, or a hairpin) read off the road's curvature. Pure: DriveWorld.jsx steps it, game/raceHud.js shows it.
import { RX, RX_SPOTS } from './rallycross.js';
import { MX, MX_SPOTS } from './mx.js';
import { SC } from './stadium.js';
import { HC } from './hillclimb.js';

const DS = 0.5;
const ptAt = (path, s) => {
  const n = path.pts.length;
  if (path.closed) { const T = n * DS; return path.pts[Math.round((((s % T) + T) % T) / DS) % n]; }
  return path.pts[Math.max(0, Math.min(n - 1, Math.round(s / DS)))];
};
const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; s = p.s; } } return s; };
/** a line across the track at a path point: crossed going the path's way within `half` of its centre */
export const gateAt = (path, s, half) => { const p = ptAt(path, s); return { x: p.x, z: p.z, tx: p.tx, tz: p.tz, half, s }; };
const inside = (s, [a, b]) => s >= a && s <= b;
/** checkpoints every `every` metres along a path from s `a` to `b`, left out where another line may be taken instead (`skip`) */
function gatesAlong(path, a, b, every, half, skip = []) {
  const out = [], n = Math.max(1, Math.round((b - a) / every));
  for (let i = 1; i < n; i++) { const s = a + ((b - a) * i) / n, w = path.closed ? ((s % (path.pts.length * DS)) + path.pts.length * DS) % (path.pts.length * DS) : s; if (!skip.some(r => inside(w, r))) out.push(gateAt(path, s, half)); }
  return out;
}
const routeOf = (...paths) => paths.flatMap(p => p.pts.filter((_, i) => i % 8 === 0).map(q => ({ x: q.x, z: q.z })));

/**
 * The Proving Grounds courses (names are proposals): { id, name, kind 'lap' | 'stage', start, gates, route, path?, notes? }.
 * For a lap the start line is also the finish; for a stage the last gate is the finish line.
 */
export function pgCourses({ circuit, startLine, RXC, MXC, SCC, HCC, climbs = [] }) {
  const out = [];
  if (circuit && startLine) {
    const s0 = nearestS(circuit, startLine.x, startLine.z), T = circuit.total, half = 10 + 7 + 2;
    out.push({ id: 'circuit', name: 'PG CIRCUIT', kind: 'lap', start: gateAt(circuit, s0, half), gates: gatesAlong(circuit, s0, s0 + T, 130, half), route: routeOf(circuit) });
    if (RXC) {
      const L = RXC.line, jk = [nearestS(L, ...RX_SPOTS.jokerOut) - 6, nearestS(L, ...RX_SPOTS.jokerIn) + 6], h = RX.core + RX.shoulder + 3;
      out.push({ id: 'rallycross', name: 'RALLYCROSS', kind: 'lap', start: gateAt(circuit, s0, half), gates: gatesAlong(L, 0, L.total, 95, h, [jk, [0, 25], [L.total - 25, L.total]]), route: [...routeOf(L, RXC.joker), ...routeOf({ pts: circuit.pts.filter(p => { const u = (((p.s - s0) % T) + T) % T; return u < 130 || u > T - 40; }) })], joker: gateAt(RXC.joker, RXC.joker.total / 2, h) });
    }
  }
  if (MXC) {
    const M = MXC.main, s0 = nearestS(M, MXC.start.x, MXC.start.z), h = MX.core + MX.shoulder + 2;
    const mid = [nearestS(M, ...MX_SPOTS.midOut) - 6, nearestS(M, ...MX_SPOTS.midIn) + 6];
    out.push({ id: 'mx', name: 'MX', kind: 'lap', start: gateAt(M, s0, h), gates: gatesAlong(M, s0, s0 + M.total, 90, h, [mid]), route: routeOf(M, MXC.mid) });
  }
  if (SCC) {
    const P = SCC.path, s0 = nearestS(P, SCC.start.x, SCC.start.z), h = SC.core + SC.shoulder + 2;
    out.push({ id: 'stadium', name: 'STADIUM', kind: 'lap', start: gateAt(P, s0, h), gates: gatesAlong(P, s0, s0 + P.total, 80, h), route: routeOf(P) });
  }
  if (HCC) {
    const P = HCC.path, a = HCC.start.s, b = HCC.finish.s, h = HC.core + HC.shoulder + 3;
    out.push({ id: 'hillclimb', name: 'HILL CLIMB', kind: 'stage', start: gateAt(P, a, h), gates: [...gatesAlong(P, a, b, 90, h), gateAt(P, b, h)], route: routeOf(P), path: P, notes: paceNotes(P, a, b) });
  }
  for (const L of climbs) {   // M2 and M3: the hill climbs and rally stages round the map, timed the same way
    const P = L.path, a = L.start.s, b = L.finish.s, h = HC.core + HC.shoulder + 3;
    out.push({ id: L.id, name: L.name, kind: 'stage', start: gateAt(P, a, h), gates: [...gatesAlong(P, a, b, 90, h), gateAt(P, b, h)], route: routeOf(P), path: P, notes: paceNotes(P, a, b) });
  }
  return out;
}

/** a corner's grade from its tightest radius: 'H' hairpin, then 1 (slowest) to 6 (fastest), the usual rally scale */
export function cornerGrade(r, ang) {
  if (r < 18 || (r < 30 && ang > 140)) return 'H';
  return r < 25 ? 1 : r < 40 ? 2 : r < 60 ? 3 : r < 90 ? 4 : r < 130 ? 5 : 6;
}
/**
 * Pace notes for a path from s `a` to `b`: [{ s, s1, dir 'L' | 'R', grade, r, ang }]. A corner is a run of the same turn tighter than a
 * 280 m radius; runs of the same way less than 25 m apart join; bends of under 15 degrees are left out. Heading grows turning left.
 */
export function paceNotes(path, a, b) {
  const pts = path.pts.filter(p => p.s >= a && p.s <= b), runs = [];
  let cur = null;
  for (const p of pts) {
    const on = Math.abs(p.k) > 1 / 280, dir = p.k > 0 ? 'L' : 'R';
    if (on && cur && cur.dir === dir && p.s - cur.s1 < 25) { cur.s1 = p.s; cur.kmax = Math.max(cur.kmax, Math.abs(p.k)); cur.turn += p.k * DS; continue; }
    if (on) { cur = { s: p.s, s1: p.s, dir, kmax: Math.abs(p.k), turn: p.k * DS }; runs.push(cur); }
  }
  return runs.map(c => ({ s: c.s, s1: c.s1, dir: c.dir, r: 1 / c.kmax, ang: Math.abs(c.turn) * 180 / Math.PI }))
    .filter(c => c.ang >= 15).map(c => ({ ...c, grade: cornerGrade(c.r, c.ang) }));
}

/** m:ss.cc (or ss.cc under a minute) */
export const fmtTime = t => { if (!(t > 0)) return '--'; const m = Math.floor(t / 60), s = t - m * 60; return m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : s.toFixed(2); };
/** +1.23 / -0.40 */
export const fmtGap = d => (d >= 0 ? '+' : '-') + Math.abs(d).toFixed(2);

const KEY = 'baja-pg-times-v1';
/** saved times: { [course id]: { best, splits, top: [{ t, car, at }] } } in localStorage (left out where there is none, e.g. the tests) */
/** your saved best on a course in seconds (0 for none) */
export const savedBest = id => localStore().load(id)?.best || 0;
export function localStore() {
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  return { load: id => all()[id] || null, save: (id, rec) => { try { const a = all(); a[id] = rec; localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* no storage */ } } };
}

const SPLIT_DIST = 25, OFF_DIST = 45, OFF_TIME = 5, MAX_RUN = 1200, JUMP = 25;

/**
 * The timing: step(x, z, dt, idle) once per physics step with the car's position (idle: on foot or flying, which stops the clock), then
 * view() for the HUD. `car()` names the vehicle for the saved times.
 */
export function createTiming(courses, { store = localStore(), car = () => '' } = {}) {
  const S = { run: null, flash: null, clock: 0, px: null, pz: null, recs: {}, chk: 0, near: null };
  const rec = id => (S.recs[id] ||= { best: 0, splits: [], top: [], ...(store.load(id) || {}) });
  const cross = (g, x0, z0, x1, z1) => {
    const a0 = (x0 - g.x) * g.tx + (z0 - g.z) * g.tz, a1 = (x1 - g.x) * g.tx + (z1 - g.z) * g.tz;
    if (!(a0 < 0 && a1 >= 0)) return -1;
    const f = a0 / (a0 - a1), cx = x0 + (x1 - x0) * f, cz = z0 + (z1 - z0) * f;
    return Math.abs((cx - g.x) * g.tz - (cz - g.z) * g.tx) <= g.half ? f : -1;
  };
  const flash = (text, tone = '', extra = {}) => { S.flash = { text, tone, until: S.clock + 6, ...extra }; };
  const stop = why => { if (S.run && why) flash(why, 'bad'); S.run = null; };
  /** a finished lap or stage: saved among the ten best; returns { pos, best (the one before), isBest } */
  function record(c, t, splits) {
    const r = rec(c.id), before = r.best, entry = { t, car: car(), at: Date.now() };
    r.top = [...r.top, entry].sort((p, q) => p.t - q.t).slice(0, 10);
    const pos = r.top.indexOf(entry) + 1, isBest = !before || t < before;
    if (isBest) { r.best = t; r.splits = splits.slice(); }
    store.save(c.id, { best: r.best, splits: r.splits, top: r.top });
    return { pos, before, isBest };
  }
  function finish(r, t) {
    const c = r.course, res = record(c, t, r.splits);
    const gap = res.before ? ` · ${fmtGap(t - res.before)}` : '';
    flash(`${c.kind === 'stage' ? 'STAGE' : 'LAP'} ${fmtTime(t)}${res.isBest ? ' · NEW BEST' : gap}${res.pos ? ` · P${res.pos}` : ''}`, res.isBest ? 'good' : '', { pos: res.pos });
    r.lastLap = t;
  }
  /** one course still in the running: its own checkpoint count and split times */
  const cand = c => ({ c, next: 0, splits: [] });
  const routeDist = (c, x, z) => { let d = Infinity; for (const q of c.route) { const e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
  /** down to one course: it becomes the run's course (a different course from the last lap starts again at lap 1) */
  function settle(r) {
    if (r.cands.length !== 1 || r.course) return;
    const k = r.cands[0]; r.course = k.c; r.next = k.next; r.splits = k.splits;
    if (r.prev && r.prev !== k.c) { r.lap = 1; r.lastLap = 0; }
  }
  function step(x, z, dt, idle = false) {
    S.clock += dt;
    if (S.flash && S.clock > S.flash.until) S.flash = null;
    const x0 = S.px, z0 = S.pz; S.px = idle ? null : x; S.pz = idle ? null : z;
    if (idle) { stop(S.run ? 'TIMING STOPPED' : ''); return; }
    if (x0 == null) return;
    if (Math.hypot(x - x0, z - z0) > JUMP) { stop('TIMING STOPPED'); return; }
    const r = S.run;
    if (r) r.t += dt;
    const hits = courses.map(c => [c, cross(c.start, x0, z0, x, z)]).filter(h => h[1] >= 0);
    if (hits.length) {
      const over = (1 - hits[0][1]) * dt, same = r && r.course && r.course.kind === 'lap' && hits.some(h => h[0] === r.course);
      if (same) { if (r.next >= r.course.gates.length) finish(r, r.t - over); else flash(`LAP NOT COUNTED · missed checkpoint ${r.next + 1}`, 'bad'); }
      S.run = { cands: hits.map(h => cand(h[0])), course: null, prev: same ? r.course : null, t: over, next: 0, splits: [], lap: same ? r.lap + 1 : 1, lastLap: same ? r.lastLap : 0, off: 0, delta: null, joker: false };
      settle(S.run);
      return;
    }
    if (!r) return;
    for (const k of r.cands) {
      const g = k.c.gates[k.next], f = g ? cross(g, x0, z0, x, z) : -1;
      if (f < 0) continue;
      const t = r.t - (1 - f) * dt;
      k.splits.push(t); k.next++;
      if (r.course === k.c) {
        r.next = k.next; const best = rec(k.c.id).splits[k.next - 1];
        if (best) r.delta = { v: t - best, at: S.clock };
        if (k.c.kind === 'stage' && k.next >= k.c.gates.length) { finish(r, t); S.run = null; return; }
      }
    }
    if (r.course?.joker && !r.joker && cross(r.course.joker, x0, z0, x, z) >= 0) r.joker = true;
    if ((S.chk += dt) >= 0.25) {
      S.chk = 0;
      const ds = r.cands.map(k => routeDist(k.c, x, z));
      if (r.cands.length > 1) {
        const keep = r.cands.filter((_, i) => ds[i] <= SPLIT_DIST);
        r.cands = keep.length ? keep : [r.cands[ds.indexOf(Math.min(...ds))]];
        settle(r);
      }
      r.off = Math.min(...ds) > OFF_DIST ? r.off + 0.25 : 0;
      if (r.off >= OFF_TIME) stop('OFF COURSE · timing stopped');
      else if (r.t > MAX_RUN) stop('TIMING STOPPED');
    }
  }
  /** what the HUD shows: null when there is nothing to show */
  function view() {
    const r = S.run, x = S.px, z = S.pz;
    if (!r) {
      if (x != null && (S.near === null || S.clock - S.near.at > 0.5)) {
        const near = courses.filter(c => Math.hypot(c.start.x - x, c.start.z - z) < 45);
        S.near = { at: S.clock, names: [...new Set(near.map(c => c.name))] };
      }
      const names = x != null && S.near ? S.near.names : [];
      if (!names.length && !S.flash) return null;
      return { idle: true, names, flash: S.flash };
    }
    const c = r.course, list = r.cands.map(k => k.c), out = {
      names: list.map(q => q.name), kind: (c || list[0]).kind, t: r.t, lap: r.lap, lastLap: r.lastLap,
      cp: c ? `${Math.min(r.next, c.gates.length)}/${c.gates.length}` : '', best: c ? rec(c.id).best : 0,
      delta: r.delta && S.clock - r.delta.at < 4 ? r.delta.v : null, flash: S.flash, joker: c?.joker ? r.joker : null, notes: null,
    };
    if (c?.notes && x != null) {
      const P = c.path.pts, i0 = r.ni ?? Math.round(c.start.s / DS);
      let b = Infinity, bi = i0;
      for (let i = Math.max(0, i0 - 60); i < Math.min(P.length, i0 + 240); i++) { const e = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (e < b) { b = e; bi = i; } }
      r.ni = bi; const s = P[bi].s;
      out.notes = c.notes.filter(n => n.s1 > s).slice(0, 2).map((n, i, a) => ({ ...n, dist: Math.max(0, n.s - s), into: i > 0 && n.s - a[i - 1].s1 < 25 }));
    }
    return out;
  }
  return { step, view, state: S };
}
