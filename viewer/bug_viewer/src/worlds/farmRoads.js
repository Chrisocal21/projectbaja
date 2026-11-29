// How the farmland keeps out of the way of roads (pure). A road never runs "through" a field: every road gets a dirt shoulder and
// a weedy ditch bank, the fields are laid out round the roads (landLayout.js), and nothing solid stands on the shoulder.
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
