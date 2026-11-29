// How the farmland keeps out of the way of roads (pure). A road never runs "through" a field: every road gets a dirt shoulder and
// a weedy ditch bank, a field cut by one becomes two fields (each side with its own crop), and nothing solid stands on the shoulder.
// A road line is { pts: [{ x, z }], half, dirt }. PROPOSAL widths.

export const SHOULDER = 5;    // m of bare dirt beyond the road's own half width (room for a race truck to run wide)
export const ROAD_BANK = 3;   // m of ditch bank beyond that
const BUCKET = 96;

/** a lookup over many road lines */
export function makeRoadIndex(lines) {
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  lines.forEach(line => {
    for (let k = 1; k < line.pts.length; k++) {
      const a = line.pts[k - 1], b = line.pts[k], seg = [a.x, a.z, b.x, b.z, line.half];
      for (let i = Math.floor(Math.min(a.x, b.x) / BUCKET); i <= Math.floor(Math.max(a.x, b.x) / BUCKET); i++)
        for (let j = Math.floor(Math.min(a.z, b.z) / BUCKET); j <= Math.floor(Math.max(a.z, b.z) / BUCKET); j++) (cells.get(key(i, j)) || cells.set(key(i, j), []).get(key(i, j))).push(seg);
    }
  });
  /** metres from (x, z) to the nearest road's edge (negative on the road), or `max` when none is that close */
  function edgeDistance(x, z, max = 20) {
    let best = max;
    const R = Math.ceil((max + 20) / BUCKET), ci = Math.floor(x / BUCKET), cj = Math.floor(z / BUCKET);
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      const list = cells.get(key(i, j)); if (!list) continue;
      for (const [ax, az, bx, bz, half] of list) {
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - half; if (d < best) best = d;
      }
    }
    return best;
  }
  return { edgeDistance, lines };
}

const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
/** where the segment from an inside point a to an outside point b leaves the rectangle */
function exitPoint(r, a, b) {
  let t = 1;
  if (b.x < r.x0) t = Math.min(t, (r.x0 - a.x) / (b.x - a.x)); if (b.x > r.x1) t = Math.min(t, (r.x1 - a.x) / (b.x - a.x));
  if (b.z < r.z0) t = Math.min(t, (r.z0 - a.z) / (b.z - a.z)); if (b.z > r.z1) t = Math.min(t, (r.z1 - a.z) / (b.z - a.z));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
/** the stretches of a road that cross the rectangle from edge to edge, as lists of points starting and ending on its edge */
export function crossings(rect, pts) {
  const out = []; let run = null;
  for (let k = 1; k < pts.length; k++) {
    const len = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z), n = Math.max(1, Math.ceil(len / 6));
    for (let s = k === 1 ? 0 : 1; s <= n; s++) {
      const p = { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * s / n, z: pts[k - 1].z + (pts[k].z - pts[k - 1].z) * s / n };
      const prev = s ? { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * (s - 1) / n, z: pts[k - 1].z + (pts[k].z - pts[k - 1].z) * (s - 1) / n } : null;
      if (inside(rect, p.x, p.z)) {
        if (!run && prev && !inside(rect, prev.x, prev.z)) run = [exitPoint(rect, p, prev)];   // came in over the edge (a road that starts inside never "crosses")
        run?.push(p);
      } else if (run) { run.push(exitPoint(rect, run[run.length - 1], p)); out.push(run); run = null; }
    }
  }
  return out;
}
/** how far round the rectangle's edge a point on it lies: 0 at (x0, z0), going along z0, then x1, z1, x0 */
function around(r, p) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, off = [Math.abs(p.z - r.z0), Math.abs(p.x - r.x1), Math.abs(p.z - r.z1), Math.abs(p.x - r.x0)], side = off.indexOf(Math.min(...off));
  return side === 0 ? p.x - r.x0 : side === 1 ? w + p.z - r.z0 : side === 2 ? w + d + r.x1 - p.x : 2 * w + d + r.z1 - p.z;
}
/** the part of the rectangle on one side of a crossing: the road's points, then back round the edge from where it left to where it came in */
export function sidePolygon(rect, run) {
  const w = rect.x1 - rect.x0, d = rect.z1 - rect.z0, total = 2 * (w + d), from = around(rect, run[run.length - 1]), to = around(rect, run[0]);
  const corners = [[0, rect.x0, rect.z0], [w, rect.x1, rect.z0], [w + d, rect.x1, rect.z1], [2 * w + d, rect.x0, rect.z1]], span = (to - from + total) % total;
  const back = corners.map(([s, x, z]) => ({ s: (s - from + total) % total, x, z })).filter(c => c.s > 0 && c.s < span).sort((a, b) => a.s - b.s);
  return [...run, ...back.map(({ x, z }) => ({ x, z }))];
}
