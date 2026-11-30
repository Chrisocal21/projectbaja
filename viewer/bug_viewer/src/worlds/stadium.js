// PG4 (PROPOSAL, Nov 30; Chris: "X Games rallycross plus circuit plus off road", the stadium short course in docs/WORLD_PLAN.md): a tight dirt
// course on a flat arena floor ringed by a concrete wall and grandstands, on the open flat south of the circuit. Four lanes joined by three
// banked hairpins (berms on the outside only) and a return lane up the west side: the start straight has the big gap jump, then a rhythm
// section and a tabletop, the big tabletop, a whoop section and a double. K-rails split the lanes; the wall has a gate on the west (toward the HQ)
// and on the east (toward the stomping grounds). Everything is laid out here; county.js paints it, County.jsx draws it. Names are proposals.
import { makePath, smooth } from './kit.js';
import { tableHeight } from './offroadFeatures.js';
import { gapJump } from './rallycross.js';
import { whoops } from './mx.js';

/** the arena floor: centre (x, z), half sizes inside the wall, the grandstand depth behind it, the gate half-width */
export const ARENA = { x: 2030, z: -1790, hx: 110, hz: 66, stand: 12, gate: 9 };
export const SC = { core: 6, shoulder: 5 };
const A = ARENA;
const W = (u, v) => [A.x + u, A.z + v];

/** the course's centre line, in arena coordinates: straights and arcs sampled every ~5 m */
function course() {
  const pts = [];
  const line = (u0, v0, u1, v1) => { const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 6)); for (let i = 0; i < n; i++) pts.push(W(u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n)); };
  const arc = (cu, cv, r, t0, t1) => { const n = Math.max(2, Math.round((Math.abs(t1 - t0) * r) / 5)); for (let i = 0; i < n; i++) { const t = t0 + ((t1 - t0) * i) / n; pts.push(W(cu + r * Math.cos(t), cv + r * Math.sin(t))); } };
  const D = Math.PI / 180;
  line(-77, 45, 78, 45);            // lane A: the start straight (heading +x)
  arc(78, 29, 16, 90 * D, -90 * D); // hairpin 1
  line(78, 13, -62, 13);            // lane B
  arc(-62, -3, 16, 90 * D, 270 * D); // hairpin 2
  line(-62, -19, 78, -19);          // lane C
  arc(78, -35, 16, 90 * D, -90 * D); // hairpin 3
  line(78, -51, -77, -51);          // lane D
  arc(-77, -31, 20, 270 * D, 180 * D); // the south-west corner
  line(-97, -31, -97, 25);          // the return lane up the west side
  arc(-77, 25, 20, 180 * D, 90 * D);   // the north-west corner onto the start straight
  return pts;
}
export const SC_CTRL = course();

const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };
const clampK = (v, a) => Math.max(-a, Math.min(a, v));

/** K-rail lines between the lanes, round the hairpin islands, and the wall round the floor (gates left open on the west and east) */
const DIVIDERS = [[[-90, 29], [78, 29]], [[-62, -3], [96, -3]], [[-90, -35], [78, -35]], [[-87.5, -31], [-87.5, 25]]];

export function layoutStadium({ floor }) {
  const path = makePath(SC_CTRL, true);
  const S = (u, v) => { const [x, z] = W(u, v); return nearestS(path, x, z); };
  const f = {
    start: S(-62, 45), lip: S(-2, 45),            // lane A: the start line, the gap jump
    rhythm: S(55, 13), table1: S(8, 13),          // lane B: three rollers, a tabletop
    table2: S(-40, -19),                          // lane C: the big tabletop
    whoop: S(50, -51), dbl: S(-20, -51),          // lane D: the whoops, a double
  };
  const feat = s => gapJump(s - f.lip) + whoops(s - f.rhythm, 3, 14, 1.0) + tableHeight(1.6, s - f.table1) + tableHeight(2.2, s - f.table2)
    + whoops(s - f.whoop, 8, 7, 0.7) + whoops(s - f.dbl, 2, 16, 1.2);
  for (const p of path.pts) { p.sf = feat(p.s); p.berm = clampK(Math.abs(p.k) * 20, 0.28); p.out = -Math.sign(p.k); }
  const paintOpts = {
    core: SC.core, shoulder: SC.shoulder,
    centerH: () => floor,
    extra: (p, d) => p.sf + p.berm * Math.max(0, d * p.out),   // berms rise on the outside of the bends only; the inside stays on the floor
    classify: ad => (ad <= 4 ? 'dirt' : 'looseDirt'),
  };
  const clear = (x, z, gap) => !path.pts.some(q => Math.abs(q.x - x) < gap && Math.abs(q.z - z) < gap && Math.hypot(q.x - x, q.z - z) < gap);
  // K-rails: 3 m blocks along the divider lines, kept 9.5 m off the centre line (core + 3.5)
  const rails = [];
  for (const [[u0, v0], [u1, v1]] of DIVIDERS) {
    const L = Math.hypot(u1 - u0, v1 - v0), ry = Math.atan2(u1 - u0, v1 - v0);
    for (let t = 1.5; t < L; t += 3) { const [x, z] = W(u0 + ((u1 - u0) * t) / L, v0 + ((v1 - v0) * t) / L); if (clear(x, z, 9.5)) rails.push({ x, z, ry }); }
  }
  // the wall: 4 m panels round the floor, open at the two gates
  const wall = [];
  const side = (u0, v0, u1, v1) => { const L = Math.hypot(u1 - u0, v1 - v0), ry = Math.atan2(u1 - u0, v1 - v0); for (let t = 2; t < L; t += 4) { const u = u0 + ((u1 - u0) * t) / L, v = v0 + ((v1 - v0) * t) / L; if (Math.abs(u) > A.hx - 1 && Math.abs(v) < A.gate) continue; const [x, z] = W(u, v); wall.push({ x, z, ry }); } };
  side(-A.hx, A.hz, A.hx, A.hz); side(A.hx, A.hz, A.hx, -A.hz); side(A.hx, -A.hz, -A.hx, -A.hz); side(-A.hx, -A.hz, -A.hx, A.hz);
  // grandstands behind the wall: two long ones on the north and south sides, and two on each end either side of the gate. Each faces the floor.
  const sh = A.stand / 2 + 1.5, stands = [
    { u: 0, v: A.hz + sh, len: 200, ry: Math.PI, main: true }, { u: 0, v: -A.hz - sh, len: 200, ry: 0 },
    ...[-1, 1].flatMap(e => [-1, 1].map(n => ({ u: e * (A.hx + sh), v: n * (A.gate + 4 + 23), len: 46, ry: -e * Math.PI / 2 }))),
  ].map(st => { const [x, z] = W(st.u, st.v); return { ...st, x, z }; });
  // light towers at the four corners
  const lights = [-1, 1].flatMap(e => [-1, 1].map(n => { const [x, z] = W(e * (A.hx + 8), n * (A.hz + 8)); return { x, z, ry: Math.atan2(-e, -n) }; }));
  const st = path.pts[Math.round(f.start / 0.5)];
  return { path, paintOpts, features: f, rails, wall, stands, lights, start: { x: st.x, z: st.z, h: st.h }, floor };
}

/** solid circles [x, z, r, top] (ground-relative tops are added by the caller): K-rails, the wall, the grandstands and light towers */
export function stadiumColliders(L) {
  const out = [];
  for (const r of L.rails) { const fx = Math.sin(r.ry), fz = Math.cos(r.ry); for (const t of [-1, 1]) out.push([r.x + fx * t, r.z + fz * t, 0.45, 0.85]); }
  for (const w of L.wall) { const fx = Math.sin(w.ry), fz = Math.cos(w.ry); for (const t of [-1, 1]) out.push([w.x + fx * t, w.z + fz * t, 0.4, 1.2]); }
  for (const s of L.stands) {   // the stand's front edge and back edge as chains of circles
    const fx = Math.sin(s.ry), fz = Math.cos(s.ry), ax = fz, az = -fx;
    for (let t = -s.len / 2 + 2; t <= s.len / 2 - 2; t += 4) for (const d of [-ARENA.stand / 2 + 2, 0, ARENA.stand / 2 - 2]) out.push([s.x + ax * t - fx * d, s.z + az * t - fz * d, 2.6, 6]);
  }
  for (const l of L.lights) out.push([l.x, l.z, 0.6, 30]);
  return out;
}
/** 0 outside the arena and its stands, 1 inside: scenery (rocks, cacti, trees) is cleared off it */
export const stadiumMask = (x, z) => (Math.abs(x - ARENA.x) < ARENA.hx + ARENA.stand + 8 && Math.abs(z - ARENA.z) < ARENA.hz + ARENA.stand + 8 ? 1 : 0);
/** the floor between the lanes is hard-packed dirt */
export const stadiumSurface = (x, z) => (Math.abs(x - ARENA.x) <= ARENA.hx && Math.abs(z - ARENA.z) <= ARENA.hz ? 'hardpack' : null);
