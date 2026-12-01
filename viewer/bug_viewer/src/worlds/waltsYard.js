// World plan D, Walt's place (PROPOSAL, Nov 30): the yard round the garage gets a real edge instead of a square of dirt stamped on the
// fields: a post-and-wire fence round it with a gate wherever a road or the driveway goes through, a windbreak of tall trees along the
// back and the west side, and shade trees in the front corners. Pure: the yard, the property and the road lines in, the pieces out.
// The trees stay off the property (the build grid) and off the customer lot, and are dropped wherever `clear` says no.

export const YARD_LOOK = { inset: 1, postGap: 3, gateGap: 3, breakGap: 7, breakIn: 5 };

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** where line a-b crosses segment p-q: the fraction along a-b, or null */
function cross(a, b, p, q) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = q.x - p.x, sz = q.z - p.z, den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((p.x - a[0]) * sz - (p.z - a[1]) * sx) / den, u = ((p.x - a[0]) * rz - (p.z - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/**
 * yard: { x0, x1, z0, z1 } (the garage faces +z: the front is z1); property: { x0, x1, z0, z1 } kept clear of trees;
 * roads: [{ pts: [{ x, z }], half }]; clear(x, z): may a tree stand here.
 * Returns { runs: [{ a: [x, z], b: [x, z] }] (fence between gates), posts: [[x, z]], spans: [{ a, b }] (post to post), gates: [{ x, z, ry, w }], trees: [[x, z, scale, ry, type]] }.
 */
export function yardDressing(yard, property, roads, clear = () => true) {
  const k = YARD_LOOK, x0 = yard.x0 + k.inset, x1 = yard.x1 - k.inset, z0 = yard.z0 + k.inset, z1 = yard.z1 - k.inset;
  const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const runs = [], posts = [], spans = [], gates = [];
  for (let s = 0; s < 4; s++) {
    const a = corners[s], b = corners[(s + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const gaps = [];   // [from, to] metres along this side where a road goes through
    for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
      const t = cross(a, b, r.pts[i - 1], r.pts[i]); if (t == null) continue;
      const m = t * len, w = (r.half || 3) + k.gateGap; gaps.push([m - w, m + w]);
    }
    gaps.sort((p, q) => p[0] - q[0]);
    const merged = []; for (const g of gaps) { const l = merged[merged.length - 1]; if (l && g[0] <= l[1]) l[1] = Math.max(l[1], g[1]); else merged.push([...g]); }
    const at = m => [a[0] + (b[0] - a[0]) * m / len, a[1] + (b[1] - a[1]) * m / len], ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
    let from = 0;
    for (const [g0, g1] of [...merged, [len, len]]) {
      const e = Math.min(len, Math.max(from, g0));
      if (e - from > 0.5) {
        runs.push({ a: at(from), b: at(e) });
        const n = Math.max(1, Math.round((e - from) / k.postGap)), p = j => at(from + (e - from) * j / n);
        for (let j = s && from === 0 ? 1 : 0; j <= n; j++) posts.push(p(j));   // (a corner post is shared with the side before)
        for (let j = 1; j <= n; j++) spans.push({ a: p(j - 1), b: p(j) });
      }
      if (g1 < len + 1e-6 && g0 < len) { const c = at((Math.max(0, g0) + Math.min(len, g1)) / 2); gates.push({ x: c[0], z: c[1], ry, w: Math.min(len, g1) - Math.max(0, g0) }); }
      from = Math.min(len, g1);
    }
  }
  const off = (x, z) => x > property.x0 - 2 && x < property.x1 + 2 && z > property.z0 - 2 && z < property.z1 + 2;
  const trees = [];
  const row = (ax, az, bx, bz, seed, type, s0, s1) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / k.breakGap);
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n : 0.5, x = ax + (bx - ax) * t + (hash(seed, i) - 0.5) * 1.4, z = az + (bz - az) * t + (hash(i, seed) - 0.5) * 1.4;
      if (hash(seed + i, 7) < 0.1 || off(x, z) || !clear(x, z)) continue;   // a gap where one died
      trees.push([x, z, s0 + hash(seed * 3, i) * (s1 - s0), hash(i * 5, seed) * Math.PI * 2, type]);
    }
  };
  const b = k.breakIn;
  row(x0 + b, z0 + b, x1 - b, z0 + b, 11, 3, 1.05, 1.45);   // the back: tall windbreak behind the garage
  row(x0 + b, z0 + b + k.breakGap, x0 + b, z1 - 22, 23, 3, 1.0, 1.4);   // the west side, toward the highway
  for (const [x, z, s] of [[x0 + 7, z1 - 8, 1.25], [x1 - 7, z1 - 9, 1.15], [x1 - 6, (z0 + z1) / 2, 1.05]]) if (!off(x, z) && clear(x, z)) trees.push([x, z, s, hash(x, z) * Math.PI * 2, 1]);   // shade trees
  return { runs, posts, spans, gates, trees };
}
