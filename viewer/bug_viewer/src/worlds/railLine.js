// World plan F2, the rail line (PROPOSAL, Dec 4). The real Imperial Valley main line (Natural Earth 1:10m railroads, public domain,
// lines 21012 and 20919, projected like the highways: assets/pipeline/west_roads.py) runs from El Centro north beside CA-86 and on
// past Brawley. The data is only good to about 40 game m and puts the track through Walt's yard, so (Chris, Dec 4: "your rec") it
// keeps the real side of CA-86 out of town, then swings east round Walt's (about 60 m past the yard fence, 105 m from the garage)
// and joins the real line north of the CA-111 loop, to a stub siding 2.2 km north-west of Walt's.
// Dec 6 (PROPOSAL): the line on south through El Centro, on the real line too (21012 down the east side of CA-86 to the junction just
// south of Main Street, then 21077, the line to Calexico): across Main Street and two side streets, I-8 and CA-86, to a buffer stop on
// the north edge of Calexico, short of CA-111 (the real line goes on through Calexico to the border). The freight yard stays north of
// town. Up the valley past the stub comes later. Pure: no three.js, no game state.

/** the route's control points (game m, north = -z), south to north, smoothed through by railPath(). The first nine are the line
 *  through El Centro to Calexico (Dec 6); the freight yard starts at [-50, 505] */
export const RAIL_CTRL = [[175, 1122], [141, 1069], [106, 987], [71, 908], [33, 828], [2, 752], [-24, 680], [-40, 623], [-48, 565],
  [-50, 505], [-50, 450], [-40, 370], [0, 290], [55, 215], [95, 140], [105, 60], [105, 0], [105, -121], [108, -250],
  [130, -380], [170, -500], [188, -620], [190, -800], [190, -940], [180, -1110], [125, -1225], [-94, -1476], [-194, -1617], [-289, -1759],
  [-459, -1848], [-637, -1826], [-803, -1875], [-934, -2046]];
const YARD_AT = [-50, 505];                 // where the freight yard begins (the line's south end until Dec 6)

export const GAUGE = 1.435;                 // m between the rails (standard gauge)
export const BALLAST = { top: 3.6, foot: 7, h: 0.45 };   // the stone bed: width on top, width at the foot, height above the ground
export const CLEAR = 9;                     // m each side kept clear of fields, trees and buildings (the right of way)
export const STEP = 4;                      // m between path points

/** the smoothed route: [{ x, z, s }] every STEP m, s = metres from the south end */
export function railPath(ctrl = RAIL_CTRL, step = STEP) {
  const out = [], P = ctrl;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, c = j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push({ x: c(0), z: c(1) });
    }
  }
  out.push({ x: P[P.length - 1][0], z: P[P.length - 1][1] });
  let s = 0; out.forEach((p, i) => { if (i) s += Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z); p.s = s; });
  return out;
}

/** m along the main line from its south end to where the freight yard begins */
export const YARD_S = (() => { const P = railPath(); let b = P[0]; for (const p of P) if (Math.hypot(p.x - YARD_AT[0], p.z - YARD_AT[1]) < Math.hypot(b.x - YARD_AT[0], b.z - YARD_AT[1])) b = p; return b.s; })();
/** the freight yard north of El Centro: two tracks beside the main line (s = m from the main line's south end) */
export const SIDINGS = [{ off: 4.6, s0: YARD_S + 20, s1: YARD_S + 190 }, { off: 9.2, s0: YARD_S + 40, s1: YARD_S + 170 }];

/** the path offset sideways by `off` m (+ = right of the direction of travel, south to north) between s0 and s1, easing in and out over `ease` m */
export function offsetPath(path, off, s0, s1, ease = 45) {
  const out = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i]; if (p.s < s0 || p.s > s1) continue;
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len, e = Math.min(1, (p.s - s0) / ease, (s1 - p.s) / ease), k = off * e * e * (3 - 2 * e);
    out.push({ x: p.x + nx * k, z: p.z + nz * k, s: p.s });
  }
  return out;
}

/** a lookup of the nearest point of any of `lines` (each [{ x, z }]): near(x, z, max) -> { d, line, i, t } or null beyond max */
export function lineIndex(lines, cell = 48) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  lines.forEach((L, li) => { for (let i = 0; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1], i0 = Math.floor(Math.min(a.x, b.x) / cell), i1 = Math.floor(Math.max(a.x, b.x) / cell), j0 = Math.floor(Math.min(a.z, b.z) / cell), j1 = Math.floor(Math.max(a.z, b.z) / cell);
    for (let gi = i0; gi <= i1; gi++) for (let gj = j0; gj <= j1; gj++) { const k = key(gi, gj); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(li, i); }
  } });
  return {
    near(x, z, max = cell) {
      let best = null; const r = Math.ceil(max / cell), ci = Math.floor(x / cell), cj = Math.floor(z / cell);
      for (let gi = ci - r; gi <= ci + r; gi++) for (let gj = cj - r; gj <= cj + r; gj++) {
        const list = grid.get(key(gi, gj)); if (!list) continue;
        for (let q = 0; q < list.length; q += 2) {
          const L = lines[list[q]], i = list[q + 1], a = L[i], b = L[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
          if (d <= max && (!best || d < best.d)) best = { d, line: list[q], i, t };
        }
      }
      return best;
    },
  };
}

/** height of the stone bed above the ground at d m from a track's centre: flat on top, sloping to the foot */
export function ballastAt(d) {
  const top = BALLAST.top / 2, foot = BALLAST.foot / 2;
  return d <= top ? BALLAST.h : d >= foot ? 0 : BALLAST.h * (foot - d) / (foot - top);
}

/** where the track crosses a road: roads [{ pts: [{ x, z }], half, name }] -> [{ x, z, s, angle (deg), half, name, ry (the track's heading), rd (the road's direction, unit) }] */
export function crossings(path, roads, cell = 64) {
  // the track's segments on a coarse grid, so each road segment is tested only against the track segments near it (was every one
  // against every one: 2.5 s on the first ground lookup). The near ones are tested in the same order as before, so the answer is the same.
  const grid = new Map(), key = (a, b) => a * 100003 + b, cand = [];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    for (let gi = Math.floor(Math.min(a.x, b.x) / cell); gi <= Math.floor(Math.max(a.x, b.x) / cell); gi++) for (let gj = Math.floor(Math.min(a.z, b.z) / cell); gj <= Math.floor(Math.max(a.z, b.z) / cell); gj++) {
      const k = key(gi, gj); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
    }
  }
  const out = [];
  for (const r of roads) for (let j = 0; j < r.pts.length - 1; j++) {
    const c = r.pts[j], e = r.pts[j + 1];
    cand.length = 0;
    for (let gi = Math.floor(Math.min(c.x, e.x) / cell); gi <= Math.floor(Math.max(c.x, e.x) / cell); gi++) for (let gj = Math.floor(Math.min(c.z, e.z) / cell); gj <= Math.floor(Math.max(c.z, e.z) / cell); gj++) { const l = grid.get(key(gi, gj)); if (l) cand.push(...l); }
    if (!cand.length) continue;
    cand.sort((p, q) => p - q);
    for (let q = 0; q < cand.length; q++) {
      const i = cand[q]; if (q && i === cand[q - 1]) continue;
      const a = path[i], b = path[i + 1], rx = b.x - a.x, rz = b.z - a.z, sx = e.x - c.x, sz = e.z - c.z, den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = a.x + rx * t, z = a.z + rz * t; if (out.some(o => Math.hypot(o.x - x, o.z - z) < 25)) continue;
      const angle = Math.acos(Math.abs(rx * sx + rz * sz) / (Math.hypot(rx, rz) * Math.hypot(sx, sz))) * 180 / Math.PI;
      const sl = Math.hypot(sx, sz);
      out.push({ x, z, s: a.s + (b.s - a.s) * t, angle, half: r.half, name: r.name, ry: Math.atan2(rx, rz), rd: { x: sx / sl, z: sz / sl } });
    }
  }
  return out.sort((p, q) => p.s - q.s);
}
