// The solid things the car is pushed out of (DriveWorld's obstacle loop: fences, rocks, props, parked cars; ~10,000 circles round
// Walt's place). The loop used to copy and check every one of them twice a frame, wherever you were. A grid over each list (built once
// per list) gives the few that can touch the car, in the list's own order, so the pushes come out exactly as before. PURE.
// docs/PERFORMANCE_WORK.md

const CELL = 16, PAD = 0.85;   // PAD: the car's body circle radius (DriveWorld: min = or + 0.85)
const OFF = 4096, SPAN = 8192;   // cell keys: (cx + OFF) * SPAN + (cz + OFF); +-65 km is plenty
const grids = new WeakMap();
const key = (cx, cz) => (cx + OFF) * SPAN + cz + OFF;

function gridOf(list) {
  let g = grids.get(list); if (g) return g;
  g = new Map();
  for (let i = 0; i < list.length; i++) {
    const o = list[i], e = o[2] + PAD;
    for (let cz = Math.floor((o[1] - e) / CELL), cz1 = Math.floor((o[1] + e) / CELL); cz <= cz1; cz++)
      for (let cx = Math.floor((o[0] - e) / CELL), cx1 = Math.floor((o[0] + e) / CELL); cx <= cx1; cx++) {
        const k = key(cx, cz), a = g.get(k); if (a) a.push(i); else g.set(k, [i]);
      }
  }
  grids.set(list, g); return g;
}

/** the obstacles of `list` ([x, z, r, top] each) that a body circle anywhere within `reach` m of (x, z) could touch, in list order */
export function obstaclesNear(list, x, z, reach) {
  if (!list.length) return list;
  const g = gridOf(list), out = [];
  for (let cz = Math.floor((z - reach) / CELL), cz1 = Math.floor((z + reach) / CELL); cz <= cz1; cz++)
    for (let cx = Math.floor((x - reach) / CELL), cx1 = Math.floor((x + reach) / CELL); cx <= cx1; cx++) {
      const a = g.get(key(cx, cz)); if (a) for (const i of a) out.push(i);
    }
  out.sort((a, b) => a - b);
  const res = []; for (let k = 0; k < out.length; k++) if (k === 0 || out[k] !== out[k - 1]) res.push(list[out[k]]);
  return res;
}
