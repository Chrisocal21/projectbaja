// PG5 (PROPOSAL, Nov 30; the hill climb in docs/WORLD_PLAN.md): a switchback road up the nearest real slope, the rocky escarpment
// south of the Proving Grounds. A gravel access road leaves county highway 0 and runs east across the apron to the start line; the paved
// lower half sweeps up the apron to the first hairpin at the foot of a gully, then climbs west across the cliff band; the gravel upper
// half takes the second hairpin and climbs east onto the ridge top, crosses the finish line, and runs on to a turnaround pad under the
// rock knob. The road is graded into the real ground (cut on the uphill side, built up on the downhill side); guardrails stand where the
// ground drops away; spectator spots sit on the rocks above the hairpins and on the knob. Names and positions are proposals.
import { makePath } from './kit.js';

export const HC = { core: 3.8, shoulder: 6, grade: 0.14, hairpinGrade: 0.07 };
/** the line: access road from the highway (x 852), the start on the apron, hairpin 1 (the gully), hairpin 2 (west), the ridge top */
export const HC_CTRL = [
  [852, -803], [950, -803], [1050, -800], [1150, -797], [1200, -797],
  [1230, -800], [1300, -848], [1370, -895], [1430, -945], [1475, -982], [1496, -992], [1504, -1004], [1497, -1016], [1480, -1022],
  [1420, -1036], [1360, -1050], [1318, -1058], [1302, -1064], [1300, -1074], [1312, -1080], [1340, -1074], [1380, -1070], [1420, -1072],
  [1460, -1078], [1510, -1083], [1560, -1083], [1590, -1078],
];
/** spectator spots on the rocks (PROPOSAL): above hairpin 1 on the gully's east side, west of hairpin 2, the crest above the top leg, the knob */
export const HC_SPOTS = [[1535, -1012], [1272, -1064], [1420, -1094], [1652, -1048]];

const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };

/**
 * The road's height along the line: the ground smoothed over ±10 m, then made to climb only (never dip) and no steeper than HC.grade
 * (HC.hairpinGrade in the hairpins). A forward pass and a backward pass are averaged so cuts and fills balance.
 */
export function climbProfile(path, ground) {
  const pts = path.pts, n = pts.length, ds = n > 1 ? pts[1].s - pts[0].s : 0.5, k = Math.round(10 / ds);
  const g = pts.map(p => ground(p.x, p.z));
  const sm = g.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { s += g[j]; c++; } return s / c; });
  const a = pts.map(p => (Math.abs(p.k) > 1 / 25 ? HC.hairpinGrade : HC.grade) * ds);
  const f = new Float64Array(n), b = new Float64Array(n);
  f[0] = sm[0]; for (let i = 1; i < n; i++) f[i] = Math.min(f[i - 1] + a[i], Math.max(f[i - 1], sm[i]));
  b[n - 1] = sm[n - 1]; for (let i = n - 2; i >= 0; i--) b[i] = Math.max(b[i + 1] - a[i + 1], Math.min(b[i + 1], sm[i]));
  return pts.map((_, i) => (f[i] + b[i]) / 2);
}

export function layoutHillClimb({ ground }) {
  const path = makePath(HC_CTRL, false), pts = path.pts;
  const H = climbProfile(path, ground);
  const start = nearestS(path, 1232, -801), hairpin1 = nearestS(path, 1504, -1004), hairpin2 = nearestS(path, 1300, -1074), finish = nearestS(path, 1490, -1081);
  const mid = (start + finish) / 2;   // paved from the start to half way, gravel from there to the finish and beyond
  pts.forEach((p, i) => { p.hc = H[i]; p.paved = p.s >= start - 20 && p.s < mid; });
  const paintOpts = {
    core: HC.core, shoulder: HC.shoulder,
    centerH: p => p.hc,
    classify: (ad, p) => (p.paved ? (ad <= 3.3 ? 'asphalt' : 'gravel') : ad <= 3.2 ? 'gravel' : 'looseDirt'),
  };
  // guardrails: where the ground 4 m past the edge is 1.8 m or more below the road, on that side, from the start line up
  const side = (p, d) => p.hc - ground(p.x + p.tz * d, p.z - p.tx * d);
  const rails = [];
  for (const sgn of [-1, 1]) {
    const on = []; for (let i = 0; i < pts.length; i += 4) on.push(pts[i].s > start && side(pts[i], sgn * (HC.core + 4)) >= 1.8);
    for (let j = 0; j < on.length; j++) if (!on[j]) { let a = j - 1, b = j + 1; while (b < on.length && !on[b]) b++; if (a >= 0 && on[a] && b < on.length && b - a <= 4) for (let t = a + 1; t < b; t++) on[t] = 'gap'; }
    let run = [];
    const flush = () => { if (run.length >= 5) for (const i of run) { const p = pts[i], d = sgn * (HC.core + 0.9); rails.push({ x: p.x + p.tz * d, z: p.z - p.tx * d, y: p.hc, ry: p.h, side: sgn }); } run = []; };
    on.forEach((v, j) => { if (v) run.push(j * 4); else flush(); }); flush();
  }
  const at = s => pts[Math.min(pts.length - 1, Math.round(s / 0.5))];
  const pose = s => { const p = at(s); return { x: p.x, z: p.z, y: p.hc, h: p.h, s }; };
  const end = pts[pts.length - 1];
  const spots = HC_SPOTS.map(([x, z]) => { const s = nearestS(path, x, z), p = at(s); return { x, z, ry: Math.atan2(p.x - x, p.z - z), s }; });
  return {
    path, paintOpts, rails, spots, features: { start, hairpin1, hairpin2, mid, finish },
    start: pose(start), finish: pose(finish), pad: { x: end.x + end.tx * 10, z: end.z + end.tz * 10, r: 14, y: end.hc },
  };
}

/** solid circles [x, z, r, top] with absolute tops: guardrail posts every 2 m, the hay bales at the spectator spots */
export function hillClimbColliders(L, height) {
  const out = L.rails.map(r => [r.x, r.z, 0.25, r.y + 0.8]);
  for (const b of hayBales(L)) out.push([b.x, b.z, 0.7, height(b.x, b.z) + 0.9]);
  return out;
}
/** a row of five hay bales across the road-facing edge of each spectator spot */
export function hayBales(L) {
  const out = [];
  for (const s of L.spots) { const fx = Math.sin(s.ry), fz = Math.cos(s.ry); for (let t = -2; t <= 2; t++) out.push({ x: s.x + fx * 4 + fz * t * 1.5, z: s.z + fz * 4 - fx * t * 1.5, ry: s.ry }); }
  return out;
}
/** 1 within 16 m of the line or a spectator spot (rocks, cacti and trees are cleared off it), else 0 */
export function hillClimbMask(L) {
  const cell = 8, keys = new Set(), key = (x, z) => Math.floor(x / cell) * 100003 + Math.floor(z / cell);
  const mark = (x, z, r) => { for (let dx = -r; dx <= r; dx += cell / 2) for (let dz = -r; dz <= r; dz += cell / 2) if (dx * dx + dz * dz <= r * r) keys.add(key(x + dx, z + dz)); };
  for (let i = 0; i < L.path.pts.length; i += 8) mark(L.path.pts[i].x, L.path.pts[i].z, 16);
  for (const s of L.spots) mark(s.x, s.z, 12);
  mark(L.pad.x, L.pad.z, L.pad.r + 8);
  return (x, z) => (keys.has(key(x, z)) ? 1 : 0);
}
