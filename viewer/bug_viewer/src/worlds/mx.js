// PG2 (PROPOSAL, Nov 30; Chris: "trophy cross dirtbike ... like glen hellen but on crack"): the MX / trophy-cross compound cut into the hillside
// west of the Proving Grounds HQ. Sized for trucks and buggies as well as bikes: 10 m wide, vehicle-sized tables. The main loop starts on the
// flat at the hill's foot, climbs the face (two step-ups), turns along the top bench, comes back east through a whoop section and a tabletop,
// drops down the big downhill (rollers) into a mud pit and runs home along the flat (the big finish table). The mid line leaves the top turn and
// cuts across the middle of the slope (a step-down and a double) to rejoin at the top of the downhill. Layout and names are proposals.
import { makePath, smooth } from './kit.js';
import { tableHeight } from './offroadFeatures.js';

export const MX_CTRL = [
  [1505, -1640], [1505, -1700], [1505, -1730], [1505, -1760], [1500, -1795], [1475, -1815], [1440, -1825], [1400, -1830], [1360, -1833], [1320, -1838],
  [1280, -1845], [1246, -1857], [1219, -1879], [1203, -1908], [1201, -1942], [1220, -1967], [1251, -1991], [1287, -2008], [1324, -2013], [1361, -2002],
  [1398, -1984], [1430, -1979], [1465, -1981], [1500, -1975], [1535, -1955], [1548, -1920], [1550, -1887], [1550, -1853],
  [1550, -1820], [1541, -1782], [1552, -1744], [1550, -1705], [1558, -1668], [1557, -1642], [1543, -1623], [1520, -1620],
];
/** the mid line: off the top turn, across the middle of the slope, back onto the main line at the top of the downhill */
export const MX_MID_CTRL = [[1203, -1908], [1230, -1915], [1270, -1920], [1313, -1926], [1352, -1940], [1390, -1964], [1430, -1979]];
export const MX = { core: 5, shoulder: 7, maxGrade: 0.3 };
/** where the features start (world metres; each is taken at the nearest point of its line, so it must lie ON the line, within 3 m).
 *  midOut / midIn: where the mid line leaves and rejoins the main loop (the mid line's own first and last points) */
export const MX_SPOTS = {
  step1: [1452, -1823], step2: [1372, -1832], table1: [1355, -2004], roll: [1438, -1979], mud: [1512, -1970], whoop: [1549, -1914], finish: [1550, -1856],
  stepDown: [1268, -1920], dbl: [1340, -1934], midOut: [1203, -1908], midIn: [1430, -1979],
};
/** the spots on the mid line (the rest are on the main loop) */
export const MX_MID_SPOTS = ['stepDown', 'dbl', 'midOut', 'midIn'];

const clampK = (v, a) => Math.max(-a, Math.min(a, v));
const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };
/** whoops: `n` humps `lam` metres apart, `A` tall, easing in and out */
export const whoops = (u, n, lam, A) => (u <= 0 || u >= n * lam ? 0 : A * smooth(0, lam, u) * smooth(n * lam, (n - 1) * lam, u) * (0.5 - 0.5 * Math.cos((2 * Math.PI * u) / lam)));
/** the mud pit: a 0.45 m dip over 26 m */
export const mudDip = u => (u <= 0 || u >= 26 ? 0 : -0.45 * smooth(0, 6, u) * smooth(26, 20, u));

/**
 * The ground under a path, smoothed along it (±`win` m) and then limited to `maxGrade` both ways, so the track is cut and filled into the
 * slope instead of copying every lump. `pin` (point => { h, w } or null) holds ends to a height another path already has there.
 */
export function gradeProfile(path, ground, { maxGrade = MX.maxGrade, win = 14, pin = null } = {}) {
  const pts = path.pts, n = pts.length, ds = pts.length > 1 ? pts[1].s - pts[0].s : 0.5, k = Math.max(1, Math.round(win / ds));
  const g = pts.map(p => ground(p.x, p.z)), at = i => (path.closed ? g[(i + n) % n] : g[Math.max(0, Math.min(n - 1, i))]);
  let sum = 0; for (let i = -k; i <= k; i++) sum += at(i);
  const sm = new Float64Array(n);
  for (let i = 0; i < n; i++) { sm[i] = sum / (2 * k + 1); sum += at(i + k + 1) - at(i - k); }
  if (pin) for (let i = 0; i < n; i++) { const v = pin(pts[i]); if (v) sm[i] = sm[i] * (1 - v.w) + v.h * v.w; }
  const step = maxGrade * ds, laps = path.closed ? 2 : 1, fwd = new Float64Array(n), bwd = new Float64Array(n);
  let v = sm[0]; for (let j = 0; j < n * laps; j++) { const i = j % n; v = Math.min(v + step, Math.max(v - step, sm[i])); fwd[i] = v; }
  v = sm[n - 1]; for (let j = n * laps - 1; j >= 0; j--) { const i = j % n; v = Math.min(v + step, Math.max(v - step, sm[i])); bwd[i] = v; }
  return pts.map((_, i) => (fwd[i] + bwd[i]) / 2);
}

export function layoutMX({ ground }) {
  const main = makePath(MX_CTRL, true), mid = makePath(MX_MID_CTRL, false);
  const mainH = gradeProfile(main, ground);
  const hMainAt = (x, z) => { let b = Infinity, h = 0; for (const p of main.pts) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; h = mainH[p.i ?? main.pts.indexOf(p)]; } } return h; };
  main.pts.forEach((p, i) => { p.i = i; });
  const L = mid.total;
  // both ends lie on the main line: there the mid line takes the main line's own surface, point by point
  const midH = gradeProfile(mid, ground, { pin: p => (p.s < 40 ? { h: hMainAt(p.x, p.z), w: 1 - smooth(12, 40, p.s) } : p.s > L - 40 ? { h: hMainAt(p.x, p.z), w: smooth(L - 40, L - 12, p.s) } : null) });
  const S = (path, k) => nearestS(path, ...MX_SPOTS[k]);
  // the features, at points along the lines (start of each feature): two step-ups on the climb, the big tabletop on the top bench, rollers
  // down the big downhill and the mud pit at its foot, the whoop section and the finish table on the flat home straight; on the mid line a
  // step-down and a double
  const f = {
    step1: S(main, 'step1'), step2: S(main, 'step2'), table1: S(main, 'table1'), roll: S(main, 'roll'), mud: S(main, 'mud'),
    whoop: S(main, 'whoop'), finish: S(main, 'finish'), stepDown: S(mid, 'stepDown'), dbl: S(mid, 'dbl'),
  };
  const feat = (path, s) => path === main
    ? tableHeight(1.8, s - f.step1) + tableHeight(1.8, s - f.step2) + tableHeight(2.0, s - f.table1) + whoops(s - f.roll, 4, 14, 0.9)
      + mudDip(s - f.mud) + whoops(s - f.whoop, 8, 7, 0.8) + tableHeight(2.2, s - f.finish)
    : tableHeight(1.7, s - f.stepDown) + whoops(s - f.dbl, 2, 16, 1.3);
  for (const [path, H] of [[main, mainH], [mid, midH]]) path.pts.forEach((p, i) => { p.mh = H[i]; p.mf = feat(path, p.s); p.mud = path === main && p.s > f.mud && p.s < f.mud + 26; });
  const paintOpts = {
    core: MX.core, shoulder: MX.shoulder,
    centerH: p => p.mh,
    tilt: p => clampK(-p.k * 22, 0.32),   // berms: every bend is banked, the tight ones hardest
    extra: p => p.mf,
    classify: (ad, p) => (p.mud ? 'mud' : ad <= 3.5 ? 'dirt' : 'looseDirt'),
  };
  // course stakes along both edges of the bends (thin: you knock them flat, not solid) and the start line across the start straight
  const stakes = [];
  for (const path of [main, mid]) for (let i = 0; i < path.pts.length; i += 12) {
    const p = path.pts[i]; if (Math.abs(p.k) < 1 / 70) continue;
    for (const d of [-(MX.core + 1.6), MX.core + 1.6]) stakes.push({ x: p.x + p.tz * d, z: p.z - p.tx * d, orange: (i / 12) % 2 === 0 });
  }
  const clearOfTrack = t => ![...main.pts, ...mid.pts].some(q => Math.abs(q.x - t.x) < MX.core + 1 && Math.abs(q.z - t.z) < MX.core + 1 && Math.hypot(q.x - t.x, q.z - t.z) < MX.core + 1);
  const start = main.pts[Math.round(12 / 0.5)];
  return { main, mid, paintOpts, stakes: stakes.filter(clearOfTrack), features: f, start: { x: start.x, z: start.z, h: start.h } };
}
