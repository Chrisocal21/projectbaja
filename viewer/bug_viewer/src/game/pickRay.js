// Camera and direction are in the oriented box's local frame. Direction is per
// metre of world travel, so the slab parameter remains a world-space distance.
export const PICK_REACH = Object.freeze({ hand: 2.5, furniture: 3.5, vehicle: 4.5, station: 4 });
const TAN_CONE = Math.tan(3 * Math.PI / 180);
export function boxEntry(origin, direction, box, reach) {
  let near = 0, far = reach;
  for (const axis of ['x', 'y', 'z']) {
    const o = origin[axis], d = direction[axis], lo = box.min[axis], hi = box.max[axis];
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return null;
    } else {
      const a = (lo - o) / d, b = (hi - o) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return null;
    }
  }
  return near;
}

// The smallest cone touching a missed box touches an edge. Maximise the
// cosine along each edge, checking its ends and its single stationary point.
export function boxAssist(o, d, box, reach) {
  let best = null;
  for (const [a,b,c] of [['x','y','z'],['y','z','x'],['z','x','y']]) {
    for (const sideB of [box.min,box.max]) for (const sideC of [box.min,box.max]) {
      const u = sideB[b]-o[b], v = sideC[c]-o[c], perpendicular = u*u+v*v;
      if (perpendicular > reach*reach) continue;
      const limit = Math.sqrt(reach*reach-perpendicular);
      const lo = Math.max(-limit,box.min[a]-o[a]), hi = Math.min(limit,box.max[a]-o[a]);
      if (lo > hi) continue;
      const dot = u*d[b]+v*d[c];
      const peak = dot > 0 ? Math.min(hi,Math.max(lo,d[a]*perpendicular/dot)) : lo;
      for (const t of [lo,peak,hi]) {
        const depth = dot+t*d[a];
        if (depth <= 0) continue;
        const angle = Math.sqrt(Math.max(0,(perpendicular+t*t)/(depth*depth)-1));
        if (angle > TAN_CONE || (best && angle >= best.angle)) continue;
        best = { angle, distance: depth, point: { [a]:o[a]+t,[b]:sideB[b],[c]:sideC[c] } };
      }
    }
  }
  return best;
}

export function firstPick(hits, previous) {
  let best = null;
  for (const hit of hits) {
    if (hit.blocked) continue;
    if (!best || (hit.direct !== best.direct ? hit.direct :
      hit.direct ? hit.distance < best.distance :
      hit.angle < best.angle || hit.angle === best.angle && hit.distance < best.distance)) best = hit;
  }
  if (!best || best.direct) return best;
  const incumbent = hits.find(h => !h.blocked && h.key === previous && h.angle <= best.angle + 0.005);
  return incumbent || best;
}
