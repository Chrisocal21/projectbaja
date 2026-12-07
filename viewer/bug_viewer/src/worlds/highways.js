// Real highways on the big map (docs/WORLD_MAP.md step 5, PROPOSAL). Pure JS, no three.js: testable in node.
// The lines come from public/terrain/highways.json (assets/pipeline/west_roads.py, Natural Earth roads). Here each line is
// smoothed, pushed round the hand-built places, sampled every few metres and graded (a long moving average of the ground,
// never under water), then put in a grid so "which highway is under (x, z)" is a quick lookup.
import { makePath, smooth } from './kit.js';
import { levelPavedNetwork, junctionMouths, mouthCover } from './roadNetwork.js';

/** half = paved half-width, lanes = asphalt half-width (gravel outside it), shoulder = how far the ground eases back, grade = smoothing length (m) */
export const HW_STYLE = {
  freeway:   { half: 10.8, lanes: 10.1, shoulder: 21, grade: 370, freeway: true },
  major:     { half: 6.0, lanes: 5.2, shoulder: 16, grade: 320 },
  secondary: { half: 4.4, lanes: 3.6, shoulder: 12, grade: 220 },
  ramp:      { half: 3.6, lanes: 2.9, shoulder: 9, grade: 120 },   // one-lane freeway ramps (worlds/junctions.js)
  dirt:      { half: 3.6, lanes: 2.8, shoulder: 10, grade: 90 },
};
const STEP = 4, CELL = 100, CUT = 7, REACH = 130, DEEP = 30, MAXG = 0.10;
/** a dirt road's bed is dug into the ground (Chris, Dec 6: "a dirt road dug out a little so it feels like your lower than when your on the
 *  asphalt road"; PROPOSAL): DIG m deep across the lanes, its bank rising to the ground DIG_BANK m past the road's edge; it reaches full depth
 *  DIG_IN m off a paved road's edge and fades out over DIG_END m at an open end; never in mapped water or on a feature (whoops, jumps) */
export const DIG = 0.35, DIG_BANK = 2.4, DIG_IN = 7, DIG_END = 12, DIRT_HANDOVER = 3;
const PAVE_END = 24, END_TAPER = 25;   // where a paved road just ends (worlds/roadNetwork.js openEnds): dirt for the last 24 m (under the fading ribbon, County.jsx FADE); the ground leaves its grade over 25 m past the tip
/** how far past an open end of road r the point at raw parameter t on segment i lies (0: not past one) */
const pastEnd = (r, i, t, len) => (r.openEnds ? (i === 0 && t < 0 && r.openEnds[0] ? -t * len : i === r.pts.length - 2 && t > 1 && r.openEnds[1] ? (t - 1) * len : 0) : 0);
/** how far along road r from its nearest open end the point at parameter t of segment i is (Infinity: no open end) */
const fromOpenEnd = (r, i, t) => { if (!r.openEnds) return Infinity; const a = r.pts[i], b = r.pts[i + 1], s = a.s + (b.s - a.s) * Math.max(0, Math.min(1, t)); return Math.min(r.openEnds[0] ? s : Infinity, r.openEnds[1] ? r.total - s : Infinity); };
const MAX_EARTHWORK = { major: 12, secondary: 12, ramp: 18, dirt: 5 };
function terrainGrade(profile, ground, floor, points, minBudget, maxBudget, maxSlope) {
  const n = profile.length, low = new Float64Array(n), high = new Float64Array(n);
  const ranges = budget => {
    low[0] = Math.max(floor[0], ground[0] - budget); high[0] = Math.max(floor[0], ground[0] + budget);
    for (let i = 1; i < n; i++) {
      const d = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z), rise = maxSlope * d;
      low[i] = Math.max(floor[i], ground[i] - budget, low[i - 1] - rise);
      high[i] = Math.min(Math.max(floor[i], ground[i] + budget), high[i - 1] + rise);
      if (low[i] > high[i] + 1e-6) return false;
    }
    return true;
  };
  if (!ranges(maxBudget)) return null;
  let lo = minBudget, hi = maxBudget;
  for (let pass = 0; pass < 12; pass++) { const mid = (lo + hi) / 2; if (ranges(mid)) hi = mid; else lo = mid; }
  ranges(hi + 0.001);
  const out = new Array(n); out[n - 1] = Math.max(low[n - 1], Math.min(high[n - 1], profile[n - 1]));
  for (let i = n - 2; i >= 0; i--) {
    const rise = maxSlope * Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    out[i] = Math.max(low[i], out[i + 1] - rise, Math.min(high[i], out[i + 1] + rise, profile[i]));
  }
  return out;
}

/** straight-line densify (<= max m apart), then a few [1 2 1] passes so corners become bends */
function soften(pts, max = 40, passes = 4) {
  let out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / max));
    for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  for (let p = 0; p < passes; p++) out = out.map((q, i) => (i === 0 || i === out.length - 1 ? q : [(out[i - 1][0] + 2 * q[0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * q[1] + out[i + 1][1]) / 4]));
  return out;
}
/** move the line out of the keep-clear discs [{x, z, r}] (a bypass round a built place). Each stretch that dips into a disc
 *  becomes one arc round it, the short way, from where the line goes in to where it comes out; a line that ends inside stops at
 *  the edge. Then the corners where it turns onto and off the arc are eased (smoothed, and pushed back out if that cut in). */
function pushOut(pts, avoid) {
  let out = pts;
  for (const a of avoid) {
    const R = a.r * 1.01, r2 = a.r * a.r, inside = p => (p[0] - a.x) ** 2 + (p[1] - a.z) ** 2 < r2;
    const ang = p => Math.atan2(p[1] - a.z, p[0] - a.x), on = t => [a.x + Math.cos(t) * R, a.z + Math.sin(t) * R];
    /** where segment pq crosses the circle: parameters in [0, 1], sorted */
    const hits = (p, q) => {
      const dx = q[0] - p[0], dz = q[1] - p[1], fx = p[0] - a.x, fz = p[1] - a.z, A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - r2;
      const D = B * B - 4 * A * C; if (A < 1e-9 || D <= 0) return [];
      const sq = Math.sqrt(D); return [(-B - sq) / (2 * A), (-B + sq) / (2 * A)].filter(t => t >= 0 && t <= 1);
    };
    const touches = out.some(inside) || out.some((p, i) => i && hits(out[i - 1], p).length);
    if (!touches) continue;
    const res = [], at = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    let i = 0, entry = inside(out[0]) ? on(ang(out[0])) : null;   // starting inside: from the edge
    res.push(entry || out[0]);
    for (i = 1; i < out.length; i++) {
      const p = out[i - 1], q = out[i], h = hits(p, q);
      if (!entry) {
        if (!h.length && !inside(q)) { res.push(q); continue; }
        if (!h.length) continue;   // numerically inside without a crossing: skip
        entry = at(p, q, h[0]); res.push(entry);
        if (h.length === 2) { arc(entry, at(p, q, h[1])); entry = null; res.push(q); }   // in and out in one stretch
        else if (!inside(q)) { entry = null; res.push(q); }
        continue;
      }
      if (h.length) { const exit = at(p, q, h[h.length - 1]); arc(entry, exit); entry = null; res.push(q); }
    }
    if (entry && res[res.length - 1] !== entry) res.push(entry);   // ends inside: stop at the edge
    function arc(p0, p1) {
      const t0 = ang(p0); let dt = ang(p1) - t0; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
      const k = Math.ceil(Math.abs(dt) * R / 15);
      for (let s = 1; s < k; s++) res.push(on(t0 + dt * s / k));
      res.push(p1);
    }
    // ease the turns onto and off the arc: a few rounds of smoothing, pulling anything that slid inside back to the edge
    let line = res;
    for (let round = 0; round < 6; round++) {
      line = line.map((q, j) => (j === 0 || j === line.length - 1 || (q[0] - a.x) ** 2 + (q[1] - a.z) ** 2 > (R + 160) ** 2 ? q : [(line[j - 1][0] + 2 * q[0] + line[j + 1][0]) / 4, (line[j - 1][1] + 2 * q[1] + line[j + 1][1]) / 4]));   // only near the disc
      line = line.map(q => (inside(q) ? on(ang(q)) : q));
    }
    out = line;
  }
  return out;
}

/** the original bypass, kept for the dirt roads and trails (their race lines and creek crossings were laid out on it): each point
 *  inside a keep-clear disc goes straight out to its edge, and where the line still cuts across, it follows the edge round */
function pushOutPoints(pts, avoid) {
  let out = pts;
  for (const a of avoid) {
    const R = a.r * 1.01, ang = p => Math.atan2(p[1] - a.z, p[0] - a.x), on = t => [a.x + Math.cos(t) * R, a.z + Math.sin(t) * R];
    const inside = (x, z) => (x - a.x) ** 2 + (z - a.z) ** 2 < a.r * a.r;
    if (!out.some(p => inside(p[0], p[1])) && !out.some((p, i) => i && inside((p[0] + out[i - 1][0]) / 2, (p[1] + out[i - 1][1]) / 2))) continue;
    // every point inside goes straight out to the edge; where the line then still cuts across the place, it follows the edge round instead
    const pushed = out.map(p => (inside(p[0], p[1]) ? on(Math.hypot(p[0] - a.x, p[1] - a.z) < 1e-6 ? Math.PI / 2 : ang(p)) : p));
    const res = [pushed[0]];
    for (let i = 1; i < pushed.length; i++) {
      const A = res[res.length - 1], B = pushed[i];
      if (Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) < 0.01) continue;
      if (inside((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) {
        const t0 = ang(A); let dt = ang(B) - t0; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
        if (Math.abs(Math.abs(dt) - Math.PI) < 1e-3) dt = Math.PI;   // straight through the middle: either way round will do
        const k = Math.ceil(Math.abs(dt) * R / 15);
        for (let s = 1; s < k; s++) res.push(on(t0 + dt * s / k));
      }
      res.push(B);
    }
    out = res;
  }
  return out;
}

/**
 * roads: [{ name, kind, pts: [[x, z], ...] }]; ground(x, z): the land without highways; water(x, z): water surface or null.
 * avoid: keep-clear discs; level: false skips the junction levelling (tests compare with it). Returns { roads, network, near, blend, surfaceKey, isNear, ... }.
 */
export function makeHighways(roads, ground, { avoid = [], water = () => null, level = true } = {}) {
  const list = [], kept = new Set(), built = new Map();   // kept: ids of ramps that survived grading
  const order = roads.map((r, i) => [r, i]).sort((a, b) => (a[0].kind === b[0].kind ? 0 : a[0].kind === 'major' ? -1 : 1));
  for (const [r] of order) {
    const base = r.kind !== 'ramp' && /^I-\d+$/.test(r.name) ? HW_STYLE.freeway : HW_STYLE[r.kind] || HW_STYLE.secondary;
    const st = r.width ? { ...base, ...r.width } : base;   // a road may set its own width (El Centro's Main St: parking lanes)
    let ctrl = r.pts;
    // (a town street skips this: it stays dead straight on its grid, not bent round obstacles)
    for (let pass = 0; pass < 2 && !r.town; pass++) ctrl = r.kind === 'ramp' ? soften(ctrl, 12, 1) : (r.kind === 'dirt' ? pushOutPoints : pushOut)(soften(ctrl, 40, (pass ? 2 : 4) + (r.kind === 'dirt' && !r.course ? 2 : 0)), avoid);   // paved: one smooth arc per bypass
    if (ctrl.length < 2) continue;
    const path = makePath(ctrl, false, STEP), p = path.pts;
    if (r.town) { const e = ctrl[ctrl.length - 1], last = p[p.length - 1], gap = Math.hypot(e[0] - last.x, e[1] - last.z); if (gap > 0.05) { p.push({ ...last, x: e[0], z: e[1], s: last.s + gap }); path.total += gap; } }   // the sampling stops short of the far end: a town street reaches its corner
    const n = p.length; if (n < 3) continue;
    if (r.kind === 'ramp') {   // the smoothed highways drift from the raw lines: pull each end onto the road it joins, easing the shift out over 60 m
      for (const [end, dir] of [[0, 1], [n - 1, -1]]) {
        const e = p[end]; let bd = 30, bx = 0, bz = 0;
        for (const o of list) if (o.kind !== 'ramp') for (let i = 0; i < o.pts.length - 1; i++) {
          const a = o.pts[i], b = o.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((e.x - a.x) * dx + (e.z - a.z) * dz) / l2)), qx = a.x + dx * t, qz = a.z + dz * t, d = Math.hypot(qx - e.x, qz - e.z);
          if (d < bd) { bd = d; bx = qx - e.x; bz = qz - e.z; }
        }
        if (bd < 30) for (let i = 0, s = 0; i < n && s < 60; i++, s += STEP) { const w = 1 - smooth(0, 60, s); p[end + dir * i].x += bx * w; p[end + dir * i].z += bz * w; }
      }
    }
    // Sample the full paved deck, not just its centre. A narrow creek can pass
    // under one wheel track while missing the centre sample entirely.
    const floor = p.map(q => {
      if (r.kind === 'dirt') {
        const level = water(q.x, q.z);
        return level == null ? -Infinity : level - 0.22;
      }
      const nx = q.tz, nz = -q.tx;
      const levels = [0, -st.half, st.half].map(d => water(q.x + nx * d, q.z + nz * d)).filter(v => v != null);
      return levels.length ? Math.max(...levels) + 1.2 : -Infinity;
    });
    if (r.kind !== 'dirt') {
      // A water surface may appear for only one sample. Carry its clearance
      // backward and forward at the road's grade limit so the deck approaches
      // the crossing as a ramp instead of rising in one 4 m step.
      for (let i = 1; i < n; i++) floor[i] = Math.max(floor[i], floor[i - 1] - 0.09 * Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
      for (let i = n - 2; i >= 0; i--) floor[i] = Math.max(floor[i], floor[i + 1] - 0.09 * Math.hypot(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z));
    }
    const g0 = p.map((q, i) => Math.max(ground(q.x, q.z), floor[i]));
    const box = (h, k) => { const cs = new Float64Array(n + 1); for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + h[i]; return h.map((_, i) => { const a = Math.max(0, i - k), b = Math.min(n - 1, i + k); return (cs[b + 1] - cs[a]) / (b - a + 1); }); };
    const k = Math.max(1, Math.round(st.grade / STEP / 2));
    let h = box(box(g0, k), k);
    h = h.map((v, i) => Math.min(g0[i] + DEEP, Math.max(g0[i] - DEEP, v)));   // over a ridge rather than a canyon-deep cut
    h = box(box(h, k >> 2 || 1), k >> 2 || 1);
    // no climb steeper than MAXG: ramp up/down from the lowest points (a few passes, smoothing in between so the grade changes gently)
    const lim = MAXG * STEP;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < n; i++) h[i] = Math.max(h[i - 1] - lim, Math.min(h[i - 1] + lim, h[i]));
      for (let i = n - 2; i >= 0; i--) h[i] = Math.max(h[i + 1] - lim, Math.min(h[i + 1] + lim, h[i]));
    }
    h = h.map((v, i) => Math.max(v, floor[i]));
    // tie each end into a highway graded before it (junctions meet at one height)
    const target0 = (e, reach = 30) => { let target = null, bd = reach; for (const o of list) for (let i = 0; i < o.pts.length; i += 2) { const q = o.pts[i], d = Math.abs(q.x - e.x) + Math.abs(q.z - e.z); if (d < bd) { bd = d; target = q.hs; } } return target; };
    if (r.kind === 'ramp') {   // a ramp is short: it just runs from one road's height to the other's (it can never follow the ground)
      const t0 = target0(p[0], 14), t1 = target0(p[n - 1], 14);   // ends must really sit on the road (14 m), not just near it
      if (t0 != null && t1 != null) { if (1.5 * Math.abs(t1 - t0) > 0.09 * path.total) continue;   // smoothstep is 1.5x steeper in the middle: cap the STEEPEST part at 9%
         for (let i = 0; i < n; i++) h[i] = t0 + (t1 - t0) * smooth(0, 1, i / (n - 1)); }   // too steep to be a ramp here: leave it out
      else continue;   // does not join two roads (one was dropped or bent away)
    }
    if (r.kind !== 'ramp' && !r.pavedEnds && !r.joins && !r.town) {   // the source lines sometimes stop just short of an existing road (a town grid's corners already meet)
      for (const [end, dir] of [[0, 1], [n - 1, -1]]) {
        let nearest = null, best = 65;
        const tip = p[end], inner = p[end + dir], ox = tip.x - inner.x, oz = tip.z - inner.z, olen = Math.hypot(ox, oz) || 1;
        for (const other of list) for (let i = 0; i < other.pts.length; i += 2) {
          const q = other.pts[i], d = Math.hypot(q.x - p[end].x, q.z - p[end].z);
          const ahead = ((q.x - tip.x) * ox + (q.z - tip.z) * oz) / (d * olen || 1);
          if (d < best && (d < 12 || ahead > 0.35)) { best = d; nearest = q; }
        }
        if (!nearest || best < 0.5) continue;
        const dx = nearest.x - p[end].x, dz = nearest.z - p[end].z;
        for (let i = 0; i < n && i * STEP < 65; i++) {
          const q = p[end + dir * i], w = 1 - smooth(0, 65, i * STEP);
          q.x += dx * w; q.z += dz * w;
        }
      }
      for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 2)], b = p[Math.min(n - 1, i + 2)], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1; p[i].tx = dx / len; p[i].tz = dz / len; }
    }
    for (const [end, dir] of [[0, 1], [n - 1, -1]]) {
      if (r.pavedEnds || r.joins) continue;
      const e = p[end], target = target0(e);
      if (target == null) continue;
      const off = target - h[end], len = Math.min(path.total * 0.45, Math.max(160, Math.abs(off) / 0.07));   // a big height gap gets a long, gentle ramp
      for (let i = 0, s = 0; i < n && s < len; i++, s += STEP) h[end + dir * i] += off * (1 - smooth(0, len, s));
    }
    // Coarse mapped lines sometimes miss the real pass by a ridge. A long grade
    // may otherwise produce an 80 m artificial wall beside the road. Keep the
    // road close to the actual ground and spread the remaining cut/fill broadly.
    const earthwork = MAX_EARTHWORK[r.kind] ?? 12;
    const maxSlope = r.kind === 'dirt' ? 0.18 : 0.09;
    h = terrainGrade(h, g0, floor, p, earthwork, r.kind === 'dirt' ? 12 : 35, maxSlope)
      || terrainGrade(h, g0, floor, p, earthwork, 10000, maxSlope);
    // A dirt road stays within 1.5 m of the ground, but never climbs steeper than 35%: where the ground pitches harder (a race loop
    // crossing a ridge the coarse route missed: 37 m down in 24 m), the profile is eased from both directions and averaged, so the
    // road cuts down into the crest and fills the foot evenly (at most 24 m either way). Ground no steeper than that is untouched.
    // (Chris, Nov 29: every course and trail must be drivable.)
    let dirtH = null;
    if (r.kind === 'dirt') {
      const near = p.map((q, i) => Math.max(floor[i], g0[i] + Math.max(-1.5, Math.min(1.5, h[i] - g0[i]))));
      const run = i => Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z) || STEP, G = 0.35;
      const fwd = near.slice(), bwd = near.slice();
      for (let i = 1; i < n; i++) fwd[i] = Math.max(fwd[i - 1] - G * run(i), Math.min(fwd[i - 1] + G * run(i), fwd[i]));
      for (let i = n - 2; i >= 0; i--) fwd[i] = Math.max(fwd[i + 1] - G * run(i + 1), Math.min(fwd[i + 1] + G * run(i + 1), fwd[i]));
      for (let i = n - 2; i >= 0; i--) bwd[i] = Math.max(bwd[i + 1] - G * run(i + 1), Math.min(bwd[i + 1] + G * run(i + 1), bwd[i]));
      for (let i = 1; i < n; i++) bwd[i] = Math.max(bwd[i - 1] - G * run(i), Math.min(bwd[i - 1] + G * run(i), bwd[i]));
      dirtH = near.map((v, i) => Math.max(floor[i], g0[i] - 24, Math.min(g0[i] + 24, (fwd[i] + bwd[i]) / 2)));
    }
    p.forEach((q, i) => {
      // Keep the trail close to the local hillside even when a long grade spans a valley.
      q.hs = dirtH ? dirtH[i] : h[i];
      if (r.kind !== 'dirt' && floor[i] > -Infinity) q.floor = floor[i];   // the levelling below keeps bridges over water
    });
    list.push({ name: r.name, kind: r.kind, course: r.course, ...(r.town ? { town: true } : {}), style: st, fadeEnd: r.pavedEnds?.length === 1, pts: p, total: path.total, index: list.length });
    built.set(r, list.at(-1));
    if (r.id != null) kept.add(r.id);
  }

  // Mapped lines are separate features. Their ends can miss a crossing, and
  // construction order must not decide whether the last few metres exist.
  // Join an approaching paved end to the nearest point ON a through segment.
  for (const road of list) {
    if (road.kind === 'dirt' || road.kind === 'ramp' || road.town) continue;   // a town grid's corners already meet
    for (const [end, dir] of [[0, 1], [road.pts.length - 1, -1]]) {
      const tip = road.pts[end], inner = road.pts[end + dir];
      const ox = tip.x - inner.x, oz = tip.z - inner.z, olen = Math.hypot(ox, oz) || 1;
      // The source map is deliberately sparse: some secondary road tips stop
      // a few hundred metres before the through road. Pull the last graded
      // stretch onto that road, rather than leaving a visible paved dead end.
      let best = null, distance = 300;
      for (const other of list) {
        if (other === road || other.kind === 'dirt' || other.kind === 'ramp') continue;
        for (let i = 0; i < other.pts.length - 1; i++) {
          const a = other.pts[i], b = other.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((tip.x - a.x) * dx + (tip.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
          const x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(x - tip.x, z - tip.z);
          const ahead = ((x - tip.x) * ox + (z - tip.z) * oz) / (d * olen || 1);
          if (d < distance && (d < 10 || ahead > 0.65)) { distance = d; best = { x, z, h: a.hs + (b.hs - a.hs) * t }; }
        }
      }
      if (!best || distance < 0.5) continue;
      const dx = best.x - tip.x, dz = best.z - tip.z, dh = best.h - tip.hs;
      const taper = Math.max(90, distance * 2.5, Math.abs(dh) / 0.08);
      for (let i = 0; i < road.pts.length && i * STEP < taper; i++) {
        const p = road.pts[end + dir * i], w = 1 - smooth(0, taper, i * STEP);
        p.x += dx * w; p.z += dz * w; p.hs += dh * w;
      }
    }
    for (let i = 0; i < road.pts.length; i++) {
      const p = road.pts[i], a = road.pts[Math.max(0, i - 2)], b = road.pts[Math.min(road.pts.length - 1, i + 2)];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      p.tx = dx / len; p.tz = dz / len;
    }
  }

  // Access branches were seeded from the source lines. The paved lines can
  // move during smoothing and junction repair, so attach their near end to
  // the final paved surface before the spatial index and road mesh are built.
  for (const road of list) {
    if (road.kind !== 'dirt' || road.name !== 'Dirt road') continue;
    const ends = [[0, 1], [road.pts.length - 1, -1]];
    let best = null;
    for (const [end, dir] of ends) {
      const tip = road.pts[end];
      for (const paved of list) {
        if (paved.kind === 'dirt' || paved.kind === 'ramp') continue;
        for (let i = 0; i < paved.pts.length - 1; i++) {
          const a = paved.pts[i], b = paved.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((tip.x - a.x) * dx + (tip.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
          const x = a.x + dx * t, z = a.z + dz * t, distance = Math.hypot(x - tip.x, z - tip.z);
          if (distance < 200 && (!best || distance < best.distance)) best = { end, dir, x, z, h: a.hs + (b.hs - a.hs) * t, distance };
        }
      }
    }
    if (!best) continue;
    const tip = road.pts[best.end], dx = best.x - tip.x, dz = best.z - tip.z, dh = best.h - tip.hs;
    const taper = Math.min(road.total * 0.48, Math.max(100, best.distance * 2.5, Math.abs(dh) * 18));
    for (let i = 0; i < road.pts.length && i * STEP < taper; i++) {
      const p = road.pts[best.end + best.dir * i], w = 1 - smooth(0, taper, i * STEP);
      p.x += dx * w; p.z += dz * w; p.hs += dh * w;
    }
    // A second nearby road makes a useful loop. Keep distant ends as trail
    // destinations instead of dragging them across open desert.
    const farEnd = best.end === 0 ? road.pts.length - 1 : 0;
    const farDir = farEnd === 0 ? 1 : -1;
    const farTip = road.pts[farEnd];
    let exit = null;
    for (const other of list) {
      if (other === road || other.kind === 'ramp') continue;
      for (let i = 0; i < other.pts.length - 1; i++) {
        const a = other.pts[i], b = other.pts[i + 1], vx = b.x - a.x, vz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((farTip.x - a.x) * vx + (farTip.z - a.z) * vz) / (vx * vx + vz * vz || 1)));
        const x = a.x + vx * t, z = a.z + vz * t, d = Math.hypot(x - farTip.x, z - farTip.z);
        const limit = other.kind === 'dirt' ? 35 : 110;
        const score = d + (other.kind === 'dirt' ? 110 : 0);
        if (d < limit && (!exit || score < exit.score)) exit = { x, z, h: a.hs + (b.hs - a.hs) * t, d, score };
      }
    }
    // An end can already align horizontally yet still miss the paved grade.
    if (exit) {
      const dx = exit.x - farTip.x, dz = exit.z - farTip.z, dh = exit.h - farTip.hs;
      const reach = Math.max(90, exit.d * 2.5, Math.abs(dh) / 0.07);
      for (let i = 0; i < road.pts.length && i * STEP < reach; i++) {
        const p = road.pts[farEnd + farDir * i], w = 1 - smooth(0, reach, i * STEP);
        p.x += dx * w; p.z += dz * w; p.hs += dh * w;
      }
    }
  }

  // Attach authored turnouts to their actual parent after all paved junction
  // repairs. Join the shelf branches after their wash routes have been attached.
  for (const [source, road] of built) {
    const parent = built.get(source.joins || roads[source.parentRoad]);
    if (!parent || (!source.pavedEnds && !source.joins)) continue;
    for (const end of source.pavedEnds || [0, 1]) {
      const pts = road.pts, tip = pts[end ? pts.length - 1 : 0];
      const anchor = source.pts[end ? source.pts.length - 1 : 0];
      let nearest = Infinity, x, z, h;
      for (let j = 1; j < parent.pts.length; j++) {
        const a = parent.pts[j - 1], b = parent.pts[j], dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((anchor[0] - a.x) * dx + (anchor[1] - a.z) * dz) / (dx * dx + dz * dz || 1)));
        const px = a.x + dx * t, pz = a.z + dz * t, d = (anchor[0] - px) ** 2 + (anchor[1] - pz) ** 2;
        if (d < nearest) { nearest = d; x = px; z = pz; h = a.hs + (b.hs - a.hs) * t; }
      }
      const dx = x - tip.x, dz = z - tip.z, dh = h - tip.hs;
      const reach = Math.min(road.total * 0.48, Math.max(70, Math.hypot(dx, dz) * 3, Math.abs(dh) * 15));
      for (let j = 0; j < pts.length && j * STEP < reach; j++) {
        const q = pts[end ? pts.length - 1 - j : j], w = 1 - smooth(0, reach, j * STEP);
        q.x += dx * w; q.z += dz * w; q.hs += dh * w;
      }
    }
    let length = 0;
    road.pts.forEach((q, i, pts) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      length += Math.hypot(q.x - a.x, q.z - a.z);
      q.s = length; q.tx = dx / len; q.tz = dz / len;
    });
    road.total = length;
  }

  // Graded one by one, two paved roads could cross metres apart in height and the ground between them became a staircase.
  // Now that every line is where it will be drawn, level each meeting to one height (worlds/roadNetwork.js).
  const levelStart = typeof performance !== 'undefined' ? performance.now() : 0;
  const network = level ? levelPavedNetwork(list) : null;
  if (network) network.ms = typeof performance !== 'undefined' ? performance.now() - levelStart : 0;
  // the paved corners where a side road meets the road it stops at (worlds/roadNetwork.js junctionMouths): drawn by County.jsx,
  // and paved for the tires and the ground paint too
  const mouths = network ? junctionMouths(network) : [], mouthCells = new Map(), MC = 64;
  for (const m of mouths) for (let cx = Math.floor((m.x - m.r) / MC); cx <= Math.floor((m.x + m.r) / MC); cx++) for (let cz = Math.floor((m.z - m.r) / MC); cz <= Math.floor((m.z + m.r) / MC); cz++) {
    const k = cx * 65536 + cz; let l = mouthCells.get(k); if (!l) mouthCells.set(k, l = []); l.push(m);
  }
  /** 0..1: how much a junction mouth paves (x, z) */
  const mouthAt = (x, z) => { const l = mouthCells.get(Math.floor(x / MC) * 65536 + Math.floor(z / MC)); let c = 0; if (l) for (const m of l) { c = Math.max(c, mouthCover(m, x, z)); if (c >= 1) break; } return c; };

  // Protect sharp turns and mapped water, with 20 m transitions along the final
  // road geometry. Comparing before/after tangents catches symmetric bends too.
  for (const road of list) if (road.kind === 'dirt') {
    const pts = road.pts, distance = pts.map((q, i) => {
      const a = pts[Math.max(0, i - 5)], b = pts[Math.min(pts.length - 1, i + 5)];
      const turn = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz));
      const wet = [0, -road.style.half, road.style.half].some(d => water(q.x + q.tz * d, q.z - q.tx * d) != null);
      const grade = Math.abs(b.hs - a.hs) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
      return turn > 0.12 || wet ? 0 : 20 * (1 - smooth(0.04, 0.08, grade));
    });
    const dry = pts.map(q => ([0, -road.style.half, road.style.half].some(d => water(q.x + q.tz * d, q.z - q.tx * d) != null) ? 0 : 20));   // the dug bed only stops for water
    for (const D of [distance, dry]) {
      for (let i = 1; i < pts.length; i++) D[i] = Math.min(D[i], D[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      for (let i = pts.length - 2; i >= 0; i--) D[i] = Math.min(D[i], D[i + 1] + Math.hypot(pts[i].x - pts[i + 1].x, pts[i].z - pts[i + 1].z));
    }
    pts.forEach((q, i) => { q.cutWeight = smooth(0, 20, distance[i]); q.dryWeight = smooth(0, 20, dry[i]); });
  }

  // grid of segments (CSR): every segment is listed in each cell its reach touches
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of list) for (const q of r.pts) { x0 = Math.min(x0, q.x); z0 = Math.min(z0, q.z); x1 = Math.max(x1, q.x); z1 = Math.max(z1, q.z); }
  x0 -= REACH + CELL; z0 -= REACH + CELL;
  const NX = Math.max(1, Math.ceil((x1 - x0 + REACH + CELL) / CELL)), NZ = Math.max(1, Math.ceil((z1 - z0 + REACH + CELL) / CELL));
  const segR = [], segI = [];
  list.forEach((r, ri) => { for (let i = 0; i < r.pts.length - 1; i++) { segR.push(ri); segI.push(i); } });
  const cellsOf = (s, f) => {
    const a = list[segR[s]].pts[segI[s]], b = list[segR[s]].pts[segI[s] + 1], R = REACH;
    const c0 = Math.floor((Math.min(a.x, b.x) - R - x0) / CELL), c1 = Math.floor((Math.max(a.x, b.x) + R - x0) / CELL);
    const r0 = Math.floor((Math.min(a.z, b.z) - R - z0) / CELL), r1 = Math.floor((Math.max(a.z, b.z) + R - z0) / CELL);
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) f(rr * NX + cc);
  };
  const start = new Int32Array(NX * NZ + 1);
  for (let s = 0; s < segR.length; s++) cellsOf(s, c => start[c + 1]++);
  for (let c = 0; c < NX * NZ; c++) start[c + 1] += start[c];
  const fill = start.slice(0, NX * NZ), items = new Int32Array(start[NX * NZ]);
  for (let s = 0; s < segR.length; s++) cellsOf(s, c => (items[fill[c]++] = s));
  // each segment's start and direction in flat arrays, so the lookups below read numbers, not road objects; a squared-distance
  // test throws out segments clearly out of reach before the exact distance is worked out (same results, much less work)
  const SAX = new Float64Array(segR.length), SAZ = new Float64Array(segR.length), SDX = new Float64Array(segR.length), SDZ = new Float64Array(segR.length), SL2 = new Float64Array(segR.length);
  for (let s = 0; s < segR.length; s++) { const a = list[segR[s]].pts[segI[s]], b = list[segR[s]].pts[segI[s] + 1]; SAX[s] = a.x; SAZ[s] = a.z; SDX[s] = b.x - a.x; SDZ[s] = b.z - a.z; SL2[s] = SDX[s] * SDX[s] + SDZ[s] * SDZ[s] || 1; }
  const REACH2 = REACH * REACH * (1 + 1e-9);
  // near() and nearAll() walk blocks of up to 8 consecutive segments of one road (about 32 m) with a box round each, so a block that is
  // out of reach, or can be no nearer than what that road already has, is passed over in one test (streaming S2b, Dec 5). Blocks and
  // the segments in them are visited in the same order as the segments were, so every answer is the same.
  const BLK = 8, blkS = [], blkE = [];
  for (let s = 0; s < segR.length; s++) { const b = blkS.length - 1; if (b < 0 || segR[s] !== segR[blkS[b]] || s - blkS[b] >= BLK) { blkS.push(s); blkE.push(s + 1); } else blkE[b] = s + 1; }
  const NB = blkS.length, BX0 = new Float64Array(NB), BX1 = new Float64Array(NB), BZ0 = new Float64Array(NB), BZ1 = new Float64Array(NB), BR = new Int32Array(NB);
  for (let b = 0; b < NB; b++) {
    let a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    for (let s = blkS[b]; s < blkE[b]; s++) { const ex = SAX[s] + SDX[s], ez = SAZ[s] + SDZ[s]; a0 = Math.min(a0, SAX[s], ex); a1 = Math.max(a1, SAX[s], ex); c0 = Math.min(c0, SAZ[s], ez); c1 = Math.max(c1, SAZ[s], ez); }
    BX0[b] = a0; BX1[b] = a1; BZ0[b] = c0; BZ1[b] = c1; BR[b] = segR[blkS[b]];
  }
  const bCells = (b, f) => {
    const c0 = Math.floor((BX0[b] - REACH - x0) / CELL), c1 = Math.floor((BX1[b] + REACH - x0) / CELL), r0 = Math.floor((BZ0[b] - REACH - z0) / CELL), r1 = Math.floor((BZ1[b] + REACH - z0) / CELL);
    for (let rr = Math.max(0, r0); rr <= Math.min(NZ - 1, r1); rr++) for (let cc = Math.max(0, c0); cc <= Math.min(NX - 1, c1); cc++) f(rr * NX + cc);
  };
  const bStart = new Int32Array(NX * NZ + 1);
  for (let b = 0; b < NB; b++) bCells(b, c => bStart[c + 1]++);
  for (let c = 0; c < NX * NZ; c++) bStart[c + 1] += bStart[c];
  const bFill = bStart.slice(0, NX * NZ), bItems = new Int32Array(bStart[NX * NZ]);
  for (let b = 0; b < NB; b++) bCells(b, c => (bItems[bFill[c]++] = b));
  /** squared distance from (x, z) to block b's box, shaved a hair so rounding can never pass over a segment that counts */
  const boxD2 = (b, x, z) => { const dx = x < BX0[b] ? BX0[b] - x : x > BX1[b] ? x - BX1[b] : 0, dz = z < BZ0[b] ? BZ0[b] - z : z > BZ1[b] ? z - BZ1[b] : 0; return (dx * dx + dz * dz) * (1 - 1e-9) - 1e-9; };
  // a second, fine grid of the paved segments only, for the lookups that reach no further than a road's edge plus a little (paved?,
  // in the lanes?, a higher road here?): the grid above lists every 4 m segment within 130 m of a 100 m cell, which in town is
  // thousands to walk for an answer 10 m away (streaming S2, Dec 5). Same answers: every segment within S_REACH of a point is in its cell.
  const S_CELL = 25, S_REACH = 30, SNX = Math.ceil((x1 - x0 + S_REACH + S_CELL) / S_CELL), SNZ = Math.ceil((z1 - z0 + S_REACH + S_CELL) / S_CELL);
  const sStart = new Int32Array(SNX * SNZ + 1);
  const sCellsOf = (s, f) => {
    if (list[segR[s]].kind === 'dirt') return;
    const a = list[segR[s]].pts[segI[s]], b = list[segR[s]].pts[segI[s] + 1];
    const c0 = Math.floor((Math.min(a.x, b.x) - S_REACH - x0) / S_CELL), c1 = Math.floor((Math.max(a.x, b.x) + S_REACH - x0) / S_CELL);
    const r0 = Math.floor((Math.min(a.z, b.z) - S_REACH - z0) / S_CELL), r1 = Math.floor((Math.max(a.z, b.z) + S_REACH - z0) / S_CELL);
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) f(rr * SNX + cc);
  };
  for (let s = 0; s < segR.length; s++) sCellsOf(s, c => sStart[c + 1]++);
  for (let c = 0; c < SNX * SNZ; c++) sStart[c + 1] += sStart[c];
  const sFill = sStart.slice(0, SNX * SNZ), sItems = new Int32Array(sStart[SNX * SNZ]);
  for (let s = 0; s < segR.length; s++) sCellsOf(s, c => (sItems[sFill[c]++] = s));
  const PAVED_HALF = Math.max(0, ...list.filter(r => r.kind !== 'dirt').map(r => r.style.half));
  /** the segments to look at for a paved-road question that reaches `reach` m from (x, z): [start, end, items], or null off the grid */
  const span = [0, 0, null];
  function segsFor(x, z, reach) {
    if (reach <= S_REACH) {
      const c = Math.floor((x - x0) / S_CELL), rr = Math.floor((z - z0) / S_CELL);
      if (c < 0 || rr < 0 || c >= SNX || rr >= SNZ) return null;
      span[0] = sStart[rr * SNX + c]; span[1] = sStart[rr * SNX + c + 1]; span[2] = sItems; return span;
    }
    const c = Math.floor((x - x0) / CELL), rr = Math.floor((z - z0) / CELL);
    if (c < 0 || rr < 0 || c >= NX || rr >= NZ) return null;
    span[0] = start[rr * NX + c]; span[1] = start[rr * NX + c + 1]; span[2] = items; return span;
  }

  // Survey intersecting centre lines once, using the same segment index as terrain.
  const junctions = [];
  for (const road of list) {
    if (road.kind !== 'dirt') continue;
    let last = new Map();
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i], dx = b.x - a.x, dz = b.z - a.z;
      const cell = Math.floor((a.z - z0) / CELL) * NX + Math.floor((a.x - x0) / CELL);
      for (let k = start[cell]; k < start[cell + 1]; k++) {
        const id = items[k], other = list[segR[id]];
        if (other === road || (other.kind === 'dirt' && other.index >= road.index)) continue;
        const j = segI[id], c = other.pts[j], d = other.pts[j + 1];
        const vx = d.x - c.x, vz = d.z - c.z, det = dx * vz - dz * vx;
        if (Math.abs(det) < 0.00001) continue;
        const ex = c.x - a.x, ez = c.z - a.z;
        const t = (ex * vz - ez * vx) / det, u = (ex * dz - ez * dx) / det;
        if (Math.min(t, u) < -0.0001 || Math.max(t, u) > 1.0001) continue;
        const s = a.s + t * (b.s - a.s);
        if (s - (last.get(other) ?? -Infinity) < 12) continue;
        last.set(other, s);
        const h = c.hs + u * (d.hs - c.hs), offset = h - (a.hs + t * (b.hs - a.hs));
        const reach = Math.max(55, Math.abs(offset) * 18);
        for (const dir of [-1, 1]) {
          for (let n = dir < 0 ? i - 1 : i; n >= 0 && n < road.pts.length; n += dir) {
            const q = road.pts[n], distance = Math.abs(q.s - s);
            if (distance >= reach) break;
            q.hs += offset * (1 - smooth(0, reach, distance));
          }
        }
        (road.junctionDistances ??= []).push(s);
        const along = c.s + u * (d.s - c.s);
        (other.junctionDistances ??= []).push(along);
        junctions.push({ road, s, other, along });
      }
    }
  }

  const hit = { d: 0, h: 0, road: null, i: 0, t: 0 };
  /** the closest highway centre line within REACH m of (x, z): { d (m from the centre line), h (graded height there), road }, or null. The object is reused. */
  function near(x, z) {
    const c = Math.floor((x - x0) / CELL), rr = Math.floor((z - z0) / CELL);
    if (c < 0 || rr < 0 || c >= NX || rr >= NZ) return null;
    let best = Infinity, best2 = REACH2;
    for (let kb = bStart[rr * NX + c], eb = bStart[rr * NX + c + 1]; kb < eb; kb++) {
      const blk = bItems[kb]; if (boxD2(blk, x, z) > best2) continue;
      for (let s = blkS[blk], se = blkE[blk]; s < se; s++) {
        const ax = SAX[s], az = SAZ[s], dx = SDX[s], dz = SDZ[s], l2 = SL2[s];
        const raw = ((x - ax) * dx + (z - az) * dz) / l2, t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
        const ex = ax + dx * t - x, ez = az + dz * t - z; if (ex * ex + ez * ez > best2) continue;
        const d = Math.hypot(ex, ez);
        if (d < best && d <= REACH) { const r = list[segR[s]], i = segI[s], a = r.pts[i], b = r.pts[i + 1]; best = d; best2 = Math.min(REACH2, d * d * (1 + 1e-9)); hit.d = d; hit.h = a.hs + (b.hs - a.hs) * t; hit.road = r; hit.i = i; hit.t = t; hit.past = pastEnd(r, i, raw, Math.sqrt(l2)); }
      }
    }
    return best < Infinity ? hit : null;
  }
  /** Paved roads own crossings: dirt grading, texture, and map strokes stop at their edge. */
  function pavedSurfaceAt(x, z, pad = 0) {
    const g = segsFor(x, z, PAVED_HALF + pad); if (!g) return null;
    let edge = null;
    for (let k = g[0], e = g[1], its = g[2]; k < e; k++) {
      const r = list[segR[its[k]]]; if (r.kind === 'dirt') continue;
      const i = segI[its[k]], a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const raw = ((x - a.x) * dx + (z - a.z) * dz) / l2, t = Math.max(0, Math.min(1, raw));
      if (pastEnd(r, i, raw, Math.sqrt(l2)) > 0) continue;   // past the tip of a road that just ends: not paved
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (d <= r.style.lanes + pad && fromOpenEnd(r, i, t) > PAVE_END) return 'asphalt';
      if (d <= r.style.half + pad) edge = 'dirt';   // (the last PAVE_END m before an open end: packed dirt)
    }
    return mouths.length && mouthAt(x, z) > 0.5 ? 'asphalt' : edge;
  }
  const pavedAt = (x, z, pad = 0) => pavedSurfaceAt(x, z, pad) != null;
  /** inside the lane paint of a paved road other than those in `except` (a junction mouth must not cover another road's lines) */
  function inLanes(x, z, except = []) {
    const g = segsFor(x, z, PAVED_HALF); if (!g) return false;
    for (let k = g[0], e = g[1], its = g[2]; k < e; k++) {
      const r = list[segR[its[k]]]; if (r.kind === 'dirt' || except.includes(r)) continue;
      const i = segI[its[k]], a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < r.style.lanes - 0.3) return true;
    }
    return false;
  }
  /** True where this road meets a paved road that should carry through. */
  function higherRoadAt(x, z, road, pad = 0) {
    const g = segsFor(x, z, PAVED_HALF + pad); if (!g) return false;
    const priority = r => r.kind === 'major' ? 3 : r.kind === 'secondary' ? 2 : r.kind === 'ramp' ? 1 : 0;
    for (let k = g[0], e = g[1], its = g[2]; k < e; k++) {
      const other = list[segR[its[k]]];
      if (other === road || other.kind === 'dirt' || priority(other) < priority(road) || (priority(other) === priority(road) && other.index > road.index)) continue;
      const i = segI[its[k]], a = other.pts[i], b = other.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < other.style.half + pad - 0.3) return true;
    }
    return false;
  }
  /** Distance to another road, used to clear painted lane markings at crossings. */
  function crossingDistance(x, z, road) {
    const c = Math.floor((x - x0) / CELL), rr = Math.floor((z - z0) / CELL);
    if (c < 0 || rr < 0 || c >= NX || rr >= NZ) return Infinity;
    let best = Infinity;
    for (let k = start[rr * NX + c], e = start[rr * NX + c + 1]; k < e; k++) {
      const r = list[segR[items[k]]]; if (r === road || r.kind === 'dirt') continue;
      const i = segI[items[k]], a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  }
  // every highway within REACH, each at its own closest point (roads that run side by side must blend, not jump where "closest" switches)
  const MAXN = 8, nR = new Int32Array(MAXN), nD = new Float64Array(MAXN), nH = new Float64Array(MAXN), nI = new Int32Array(MAXN), nT = new Float64Array(MAXN), nP = new Float64Array(MAXN);
  // hypot is the slow part of nearAll, so it runs only at the end, on each road's few candidates for nearest: the segments whose squared
  // distance is within a hair (TIE, far wider than rounding) of the road's smallest. The winner is then the first, in the order the
  // segments were walked, with the smallest hypot: exactly the one every segment going through hypot picked (streaming, Dec 5: same answers, a wheel lookup in town about 40% quicker)
  const TIE = 1 + 1e-9, CK = 4, nE2 = new Float64Array(MAXN), cN = new Int32Array(MAXN);
  const cS = new Int32Array(MAXN * CK), cRaw = new Float64Array(MAXN * CK), cX = new Float64Array(MAXN * CK), cZ = new Float64Array(MAXN * CK), cE2 = new Float64Array(MAXN * CK), cD = new Float64Array(MAXN * CK);
  /** road slot j's candidate with the smallest hypot within REACH, the first such in walk order (-1: none) */
  const best = j => {
    let w = -1, wd = Infinity;
    for (let q = j * CK, e = q + cN[j]; q < e; q++) { if (cD[q] < 0) cD[q] = Math.hypot(cX[q], cZ[q]); if (cD[q] <= REACH && cD[q] < wd) { wd = cD[q]; w = q; } }
    return w;
  };
  const addCand = (j, s, raw, ex, ez, e2, d) => {
    if (cN[j] === CK) { const w = best(j), q0 = j * CK; cN[j] = 0; if (w >= 0) { cS[q0] = cS[w]; cRaw[q0] = cRaw[w]; cX[q0] = cX[w]; cZ[q0] = cZ[w]; cE2[q0] = cE2[w]; cD[q0] = cD[w]; cN[j] = 1; } }   // too many near-ties: keep the one that wins so far
    const q = j * CK + cN[j]++; cS[q] = s; cRaw[q] = raw; cX[q] = ex; cZ[q] = ez; cE2[q] = e2; cD[q] = d;
  };
  /** a new smallest squared distance e2 for slot j: drop the candidates now clearly further */
  const prune = (j, e2) => {
    const q0 = j * CK; let k = q0;
    for (let q = q0, e = q0 + cN[j]; q < e; q++) if (cE2[q] <= e2 * TIE) { if (k !== q) { cS[k] = cS[q]; cRaw[k] = cRaw[q]; cX[k] = cX[q]; cZ[k] = cZ[q]; cE2[k] = cE2[q]; cD[k] = cD[q]; } k++; }
    cN[j] = k - q0;
  };
  let featureHeight = () => 0;
  let featureCutWeight = () => 1;
  function nearAll(x, z) {
    const c = Math.floor((x - x0) / CELL), rr = Math.floor((z - z0) / CELL);
    if (c < 0 || rr < 0 || c >= NX || rr >= NZ) return 0;
    let n = 0;
    for (let kb = bStart[rr * NX + c], eb = bStart[rr * NX + c + 1]; kb < eb; kb++) {
      const blk = bItems[kb], bd2 = boxD2(blk, x, z); if (bd2 > REACH2) continue;
      const ri = BR[blk]; let j = 0; while (j < n && nR[j] !== ri) j++;
      if (j < n && bd2 > nE2[j] * TIE) continue;   // this road already has a point nearer than anything in the block
      for (let s = blkS[blk], se = blkE[blk]; s < se; s++) {
        const ax = SAX[s], az = SAZ[s], dx = SDX[s], dz = SDZ[s], l2 = SL2[s];
        const raw = ((x - ax) * dx + (z - az) * dz) / l2, t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
        const ex = ax + dx * t - x, ez = az + dz * t - z, e2 = ex * ex + ez * ez; if (e2 > REACH2) continue;
        if (j === n) {   // the road's first point in reach takes the next slot (so the slots come in the same order as always)
          if (n === MAXN) continue;
          const d = Math.hypot(ex, ez); if (d > REACH) continue;
          n++; nR[j] = ri; cN[j] = 0; nE2[j] = e2; addCand(j, s, raw, ex, ez, e2, d); continue;
        }
        const m = nE2[j]; if (e2 > m * TIE) continue;
        if (e2 < m) { nE2[j] = e2; prune(j, e2); }
        addCand(j, s, raw, ex, ez, e2, -1);
      }
    }
    for (let j = 0; j < n; j++) {
      const q = best(j), s = cS[q], raw = cRaw[q], t = raw < 0 ? 0 : raw > 1 ? 1 : raw, r = list[nR[j]], i = segI[s], a = r.pts[i], b = r.pts[i + 1];
      nD[j] = cD[q]; nH[j] = a.hs + (b.hs - a.hs) * t; nI[j] = i; nT[j] = t; nP[j] = r.openEnds ? pastEnd(r, i, raw, Math.sqrt(SL2[s])) : 0;
    }
    return n;
  }
  // Finish the road field first, then supply the feature height. Both the terrain mesh and
  // physics call blend, so the shallow tire-worn grade remains a single height surface.
  function setFeatureHeight(fn) { featureHeight = fn; }
  function setFeatureCutWeight(fn) { featureCutWeight = fn; }
  /** the ground height h at (x, z) eased onto the highways' grade */
  function blend(x, z, h) {
    const n = nearAll(x, z); if (!n) return h;
    let edge = Infinity;
    for (let j = 0; j < n; j++) {
      const road = list[nR[j]];
      if (road.kind !== 'dirt') edge = Math.min(edge, nD[j] - road.style.half);
    }
    const dirtWeight = smooth(0, DIRT_HANDOVER, edge);   // a dirt road leaves the asphalt to its own road and takes hold just past its edge (was 12 m: the natural ground showed through between, a dip or hump at every junction)
    let wmax = 0, sw = 0, sh = 0;
    // Paved roads near each other at different heights (two highways side by side, one in a cut) used to meet in a wall: the
    // one level with the ground has a narrow bank, the other a wide one, and where the narrow one gave out the other took over
    // at once. Now each paved bank reaches at least as far as the drop to the other road needs, and the paved roads blend by
    // distance from their edges, so the ground ramps evenly between them and each road keeps its own grade on its surface.
    let drop = 0;
    for (let j = 0; j < n; j++) if (list[nR[j]].kind !== 'dirt') for (let k = j + 1; k < n; k++) if (list[nR[k]].kind !== 'dirt') drop = Math.max(drop, Math.abs(nH[j] - nH[k]));
    let pw = 0, ph = 0, pw4 = 0;
    for (let j = 0; j < n; j++) {
      const road = list[nR[j]]; if (road.kind === 'dirt') continue;
      const st = road.style, ease = Math.min(REACH - st.half, Math.max(st.shoulder, Math.abs(nH[j] - h) * CUT, drop * CUT));
      const w = nD[j] <= st.half ? 1 : 1 - smooth(st.half, st.half + ease, nD[j]); if (w <= 0) continue;
      const weight = nP[j] > 0 ? w * (1 - smooth(0, END_TAPER, nP[j])) : w;   // past an open tip the ground eases off the grade
      const w4 = weight ** 4, W = w4 / Math.max(0.05, nD[j] - st.half);   // by distance from the edge: a straight ramp between two roads' edges, each surface at its own grade
      wmax = Math.max(wmax, weight); pw4 = Math.max(pw4, w4); pw += W; ph += W * nH[j];
    }
    if (pw) { sw += pw4; sh += pw4 * (ph / pw); }   // the paved roads together, as one (a lone paved road: exactly as before)
    for (let j = 0; j < n; j++) {
      const road = list[nR[j]]; if (road.kind !== 'dirt') continue;
      const st = road.style, ease = Math.min(REACH - st.half, Math.max(st.shoulder, Math.abs(nH[j] - h) * CUT));   // deep cuts and tall fills get gentler banks
      const w = nD[j] <= st.half ? 1 : 1 - smooth(st.half, st.half + ease, nD[j]); if (w <= 0) continue;
      const weight = w * dirtWeight;
      const w4 = weight ** 4; wmax = Math.max(wmax, weight); sw += w4;
      let grade = nH[j];
      if (road.kind === 'dirt') {
        const pts = road.pts, i = nI[j], t = nT[j];
        const fromStart = (i + t) * STEP, fromEnd = (pts.length - 1 - i - t) * STEP;
        const endFade = smooth(0, 22, Math.min(fromStart, fromEnd));
        const a = pts[i], b = pts[i + 1];
        if (road.course) {
          // Race turns have a raised outside lip. The bank is part of the same
          // height field as the tires and ribbon, with a level centre line and
          // a long taper into each straight and paved crossing.
          const before = pts[Math.max(0, i - 9)], after = pts[Math.min(pts.length - 1, i + 9)];
          const curvature = Math.atan2(before.tx * after.tz - before.tz * after.tx, before.tx * after.tx + before.tz * after.tz);
          const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t;
          const outer = Math.sign(curvature) * ((x - cx) * a.tz - (z - cz) * a.tx);
          grade += 1.6 * smooth(0.025, 0.18, Math.abs(curvature))
            * smooth(0, st.half + 1.5, outer) * endFade * dirtWeight;
        }
      }
      sh += w4 * grade;
    }
    const out = sw ? h + (sh / sw - h) * wmax : h;
    // the dug bed (DIG): the deepest of the dirt roads here, under whatever the blend made, so the bank is exactly this shape
    let dig = 0;
    if (edge > 1) for (let j = 0; j < n; j++) {
      const road = list[nR[j]], st = road.style; if (road.kind !== 'dirt' || nD[j] >= st.half + DIG_BANK || nP[j] > 0) continue;
      const pts = road.pts, i = nI[j], t = nT[j], a = pts[i], b = pts[i + 1];
      const across = 1 - smooth(st.lanes, st.half + DIG_BANK, nD[j]); if (across <= 0) continue;
      const end = road.course ? 1 : Math.max(smooth(0, DIG_END, Math.min(i + t, pts.length - 1 - i - t) * STEP), 1 - smooth(DIG_IN, DIG_IN + 6, edge));   // an open end ramps out; an end on a paved road drops in (DIG_IN below); a race trail's ends are its own business
      const keep = road.course ? a.cutWeight + (b.cutWeight - a.cutWeight) * t : a.dryWeight + (b.dryWeight - a.dryWeight) * t;
      if (end * keep <= 0) continue;
      const feature = Math.min(featureCutWeight(x, z), 1 - smooth(0.015, 0.18, Math.abs(featureHeight(x, z))));
      dig = Math.max(dig, DIG * across * end * keep * feature);
    }
    return dig > 0 ? out - dig * smooth(1, DIG_IN, edge) : out;
  }
  /** 'asphalt' on the lanes, compacted dirt on the paved edge, else null */
  function surfaceKey(x, z) {
    const paved = pavedSurfaceAt(x, z); if (paved) return paved;
    const q = near(x, z); if (!q) return null;
    if (q.road.kind === 'dirt') return q.d <= q.road.style.lanes ? 'dirt' : q.d <= q.road.style.half ? 'looseDirt' : null;
    if (q.past > 0) return null;
    return q.d <= q.road.style.lanes && fromOpenEnd(q.road, q.i, q.t) > PAVE_END ? 'asphalt' : q.d <= q.road.style.half ? 'dirt' : null;
  }
  /** on (or within pad m of) a highway's paved width */
  const isNear = (x, z, pad = 0) => { const q = near(x, z); return (!!q && q.d <= q.road.style.half + pad && !(q.past > 2)) || (mouths.length > 0 && mouthAt(x, z) > 0.3); };
  return { roads: list, junctions, network, mouths, mouthAt, inLanes, kept, near, pavedAt, higherRoadAt, crossingDistance, blend, setFeatureHeight, setFeatureCutWeight, surfaceKey, isNear };
}
