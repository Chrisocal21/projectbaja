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
export const ARENA = { x: 2042, z: -1790, hx: 122, hz: 76, stand: 12, gate: 9 };
export const SC = { core: 6, shoulder: 5 };
const A = ARENA;
const W = (u, v) => [A.x + u, A.z + v];

/**
 * The course's centre line: control points in arena coordinates (u east, v south). Dec 6 (Chris: "turns need adjustment", "a lot bigger"):
 * the floor grew from 220 x 132 m to 244 x 152 m, the lanes are 44 m apart (were 32) and the hairpins sparse points the curve eases itself
 * into (R 19, were R 16 arcs a straight ran straight into); the lap is 931 m (was 860). worlds/courseFlow.js measures it.
 */
function course() {
  return [[-72,66], [-36,66], [0,66], [36,66], [72,66], [86,57], [90,44], [86,31], [72,22], [36,22], [0,22], [-36,22], [-72,22], [-86,13], [-90,0], [-86,-13], [-72,-22], [-36,-22], [0,-22], [36,-22], [72,-22], [86,-31], [90,-44], [86,-57], [72,-66], [36,-66], [0,-66], [-36,-66], [-72,-66], [-94,-53], [-110,-30], [-110,0], [-110,30], [-94,53]].map(([u, v]) => W(u, v));
}
export const SC_CTRL = course();
/** where the features start, in arena coordinates (u east, v south of ARENA's centre; each is taken at the nearest point of the line, so
 *  it must lie ON the line, within 3 m): lane A the start line and the gap jump's lip, lane B three rollers and a tabletop, lane C the big
 *  tabletop, lane D the whoops and a double */
export const SC_SPOTS = { start: [-62, 66], lip: [-2, 66], rhythm: [50, 22], table1: [0, 22], table2: [-40, -22], whoop: [55, -66], dbl: [-20, -66] };

const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };
const clampK = (v, a) => Math.max(-a, Math.min(a, v));

/** K-rail lines between the lanes, round the hairpin islands, and the wall round the floor (gates left open on the west and east) */
const DIVIDERS = [[[-90, 44], [76, 44]], [[-76, 0], [104, 0]], [[-90, -44], [76, -44]], [[-103, -30], [-103, 30]]];

export function layoutStadium({ floor }) {
  const path = makePath(SC_CTRL, true);
  const S = (u, v) => { const [x, z] = W(u, v); return nearestS(path, x, z); };
  const f = Object.fromEntries(Object.entries(SC_SPOTS).map(([k, [u, v]]) => [k, S(u, v)]));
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
