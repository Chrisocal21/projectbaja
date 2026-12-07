// Course flow (Dec 6; Chris: "not smooth and flowy how a course should be ... the courses need to be a lot bigger in order to cut down on
// speed in transitions, turns need adjustment"). One yardstick for every course line, so a layout change has numbers to hit:
//   minR   the tightest turn (metres of radius)
//   kinks  places where a turn tightens or opens too suddenly (the curvature changes faster than KINK per metre): you feel these as a
//          jerk in the wheel. A line that goes straight into a tight arc, or a control point out of line with its neighbours, makes one.
//   drop   the biggest speed you must scrub in one braking zone (km/h), from a rough speed profile: DRIVE.aLat sideways grip, DRIVE.accel
//          and DRIVE.brake along the line, DRIVE.vmax top speed. A yardstick, not a lap time: it ignores jumps, surface and the car.
// The targets are PROPOSALS (Chris has not seen numbers). Pure: node can run it (courseFlowReport.mjs prints every course).
import { makePath } from './kit.js';
import { RX_LINE_CTRL, RX_JOKER_CTRL, RX_SPOTS, CIRCUIT_CTRL } from './rallycross.js';
import { MX_CTRL, MX_MID_CTRL, MX_SPOTS, MX_MID_SPOTS } from './mx.js';
import { SC_CTRL, SC_SPOTS, ARENA } from './stadium.js';

export const DRIVE = { aLat: 7, accel: 3.5, brake: 6, vmax: 38 };
export const KINK = 0.005;

/**
 * Measures a path. `ctrl` (the control points it was made from) is optional: with it, each problem names the control point nearest to it.
 * Returns { len, minR, minAt, kinks: [{ x, z, s, rate, ctrl }], brakes: [{ x, z, from, to, drop, R, ctrl }], drop, lapS }.
 */
export function flowReport(path, ctrl = null, drive = DRIVE) {
  const ds0 = path.pts.length > 1 ? path.pts[1].s - path.pts[0].s : 1, step = Math.max(1, Math.round(1 / ds0));
  const pts = path.pts.filter((_, i) => i % step === 0), n = pts.length, ds = ds0 * step;
  const near = (x, z) => { if (!ctrl) return null; let b = 0, bd = Infinity; ctrl.forEach(([cx, cz], i) => { const d = Math.hypot(cx - x, cz - z); if (d < bd) { bd = d; b = i; } }); return b; };
  const R = pts.map(p => (Math.abs(p.k) > 1e-6 ? 1 / Math.abs(p.k) : 1e6));
  let mi = 0; for (let i = 1; i < n; i++) if (R[i] < R[mi]) mi = i;
  // kinks, merged: one per 12 m stretch, the worst rate kept
  const kinks = [];
  for (let i = 1; i < n; i++) {
    const rate = Math.abs(pts[i].k - pts[i - 1].k) / ds; if (rate <= KINK) continue;
    const last = kinks[kinks.length - 1], p = pts[i];
    if (last && p.s - last.end < 12) { last.end = p.s; if (rate > last.rate) Object.assign(last, { x: p.x, z: p.z, s: p.s, rate }); }
    else kinks.push({ x: p.x, z: p.z, s: p.s, end: p.s, rate });
  }
  for (const k of kinks) { k.ctrl = near(k.x, k.z); k.rate = +k.rate.toFixed(4); k.x = Math.round(k.x); k.z = Math.round(k.z); delete k.end; }
  // the speed profile: corner limits, then accelerate forward and brake backward (twice round a loop so the seam settles)
  const v = R.map(r => Math.min(drive.vmax, Math.sqrt(drive.aLat * r)));
  for (let lap = 0; lap < (path.closed ? 2 : 1); lap++) for (let j = 1; j <= (path.closed ? n : n - 1); j++) { const i = j % n; v[i] = Math.min(v[i], Math.sqrt(v[j - 1] ** 2 + 2 * drive.accel * ds)); }
  for (let lap = 0; lap < (path.closed ? 2 : 1); lap++) for (let j = n - 2; j >= (path.closed ? -1 : 0); j--) { const i = (j + n) % n, k = (j + 1 + n) % n; v[i] = Math.min(v[i], Math.sqrt(v[k] ** 2 + 2 * drive.brake * ds)); }
  let lapS = 0; for (const x of v) lapS += ds / Math.max(1, x);
  const brakes = [];
  for (let i = 1; i < n; i++) {
    if (!(v[i] < v[i - 1] - 1e-6) || (i > 1 && v[i - 1] < v[i - 2] - 1e-6)) continue;
    let j = i; while (j < n - 1 && v[j + 1] < v[j] - 1e-6) j++;
    const from = v[i - 1] * 3.6, to = v[j] * 3.6;
    if (from - to > 15) brakes.push({ x: Math.round(pts[j].x), z: Math.round(pts[j].z), from: Math.round(from), to: Math.round(to), drop: Math.round(from - to), R: Math.round(R[j]), ctrl: near(pts[j].x, pts[j].z) });
  }
  return { len: Math.round(path.total), minR: Math.round(R[mi] * 10) / 10, minAt: [Math.round(pts[mi].x), Math.round(pts[mi].z)], minCtrl: near(pts[mi].x, pts[mi].z), kinks, brakes, drop: Math.max(0, ...brakes.map(b => b.drop)), lapS: +lapS.toFixed(1) };
}

/** a course's report against its targets: { ok, fails: [text] } */
export function checkFlow(rep, target) {
  const fails = [];
  if (target.minR != null && rep.minR < target.minR) fails.push(`tightest turn R ${rep.minR} m at ${rep.minAt} (control point ${rep.minCtrl}): needs ${target.minR} m or more`);
  if (target.kinks != null && rep.kinks.length > target.kinks) fails.push(`${rep.kinks.length} kinks (needs ${target.kinks}): ` + rep.kinks.slice(0, 6).map(k => `${k.x},${k.z} (cp ${k.ctrl})`).join('; '));
  if (target.drop != null && rep.drop > target.drop) fails.push(`a ${rep.drop} km/h braking drop (needs ${target.drop} or less): ` + rep.brakes.filter(b => b.drop > target.drop).map(b => `${b.from}->${b.to} into R${b.R} at ${b.x},${b.z} (cp ${b.ctrl})`).join('; '));
  if (target.minLen != null && rep.len < target.minLen) fails.push(`${rep.len} m long: needs ${target.minLen} m or more`);
  return { ok: !fails.length, fails };
}

/**
 * The Proving Grounds courses and their flow targets (PROPOSALS). `step` is the ChatGPT step that reworks the course (docs/CHATGPT_HANDOFF.md);
 * a course with a step is a "todo" in courseFlow.test.js until that step makes it pass. `spots`: the feature spots that must stay on its line.
 * The joker's minR is lower than the rest on purpose: its hairpin is meant to cost time (Chris, Dec 6).
 */
export const PG_FLOW = [
  { id: 'circuit', name: 'PG circuit (asphalt)', ctrl: CIRCUIT_CTRL, closed: true, target: { minR: 28, kinks: 0 }, step: null },
  { id: 'stadium', name: 'Stadium short course', ctrl: SC_CTRL, closed: true, target: { minR: 18, kinks: 0, minLen: 920 }, step: null,
    spots: Object.values(SC_SPOTS).map(([u, v]) => [ARENA.x + u, ARENA.z + v]) },
  { id: 'mx', name: 'MX main loop', ctrl: MX_CTRL, closed: true, target: { minR: 20, kinks: 0, drop: 60 }, step: null,
    spots: Object.entries(MX_SPOTS).filter(([k]) => !MX_MID_SPOTS.includes(k) || k === 'midOut' || k === 'midIn').map(([, p]) => p) },
  { id: 'mx-mid', name: 'MX mid line', ctrl: MX_MID_CTRL, closed: false, target: { minR: 25, kinks: 0 }, step: null,
    spots: MX_MID_SPOTS.map(k => MX_SPOTS[k]) },
  { id: 'rx', name: 'Rallycross dirt line', ctrl: RX_LINE_CTRL, closed: false, target: { minR: 30, kinks: 0, drop: 55, minLen: 1500 }, step: null,
    spots: [RX_SPOTS.lip, RX_SPOTS.rollers, RX_SPOTS.table, RX_SPOTS.jokerOut, RX_SPOTS.jokerIn] },
  { id: 'rx-joker', name: 'Rallycross joker', ctrl: RX_JOKER_CTRL, closed: false, target: { minR: 15, kinks: 0 }, step: null,
    spots: [RX_SPOTS.jokerOut, RX_SPOTS.jokerIn] },
];

/**
 * Where each course may go (world metres, from the Dec 6 map; PROPOSAL). A course's centre line stays inside its box, so its edges stay off
 * the roads, pads and other courses round it. The stadium is the arena itself: its west wall stays at x 1920 (the paddock's stadium lane
 * ends at the west gate) and its centre at z -1790; it may grow east to the stomping grounds and north and south to the off-road loop and
 * the rallycross.
 */
export const PLOTS = {
  stadium: { west: 1920, z: -1790, maxEast: 2164, maxHz: 78 },   // east: the stomping grounds' edge reaches the stands' corner past 2164
  mx: { x0: 1185, x1: 1565, z0: -2035, z1: -1605 },   // inside the MX perimeter road (west, north), the washboard strip (east), the PG road (south)
  rx: { x0: 1650, x1: 2185, z0: -1680, z1: -1280 },   // south of the stadium, east of the HQ; it must also stay 15 m off the stomping grounds
};

/** how far a point is from a path's line (metres) */
export const offLine = (path, [x, z]) => { let b = Infinity; for (const p of path.pts) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };

/** where `path` crosses `other` (both made with makePath): [{ x, z, s, angle (degrees, 90 = square across) }] */
export function crossings(path, other) {
  const out = [], P = path.pts, Q = other.pts;
  for (let i = 0; i < P.length - 1; i += 2) {
    const a = P[i], b = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < Q.length; j += 2) {
      const c = Q[j], d = Q[(j + 2) % Q.length];
      if (Math.abs(c.x - a.x) > 4 || Math.abs(c.z - a.z) > 4) continue;
      const r = [b.x - a.x, b.z - a.z], q = [d.x - c.x, d.z - c.z], den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-9) continue;
      const t = ((c.x - a.x) * q[1] - (c.z - a.z) * q[0]) / den, u = ((c.x - a.x) * r[1] - (c.z - a.z) * r[0]) / den;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      const ang = Math.acos(Math.min(1, Math.abs(a.tx * c.tx + a.tz * c.tz))) * 180 / Math.PI;
      if (!out.length || a.s - out[out.length - 1].s > 10) out.push({ x: Math.round(a.x), z: Math.round(a.z), s: Math.round(a.s), angle: Math.round(ang) });
    }
  }
  return out;
}

export { makePath };
