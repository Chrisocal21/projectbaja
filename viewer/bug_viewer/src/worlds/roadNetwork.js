// Where the paved roads meet, and one height for each meeting (docs/WORLD_PLAN.md, roads; PROPOSAL). Pure JS: testable in node.
// The mapped roads are separate lines, each graded on its own, so two of them could cross 10 m apart in height and the ground
// between them became a staircase of tilted slabs. Here every place two paved roads touch is found once:
//   a junction: they cross, or one ends on the other. Junctions closer than CLUSTER m become one level spot.
//   an overlap: one runs on top of the other (a divided road's two lines, a ramp leaving its freeway, a toll road on the free one).
//               Along it both share one height.
// Then each road is bent to meet those heights: a change eases in and out along the road, never adding more than EXTRA grade.

const CELL = 64, MAX_HALF = 11;
export const CLUSTER = 55, CLUSTER_SPAN = 80, EXTRA = 0.05, MIN_REACH = 50, PIN_STEP = 8, ITER = 6, GRADE_ROOM = 0.10, MIN_EXTRA = 0.02;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const isPaved = r => r.kind !== 'dirt' && r.pts.length > 1;

/** how firmly a road keeps its own height where roads meet (the others bend to it): freeways most, ramps least */
export const roadWeight = r => (r.style?.freeway ? 6 : r.kind === 'major' ? 4 : r.kind === 'secondary' ? 2 : 1);

/** paved roads in drawing order, top first: the wider, then the firmer, then the longer one carries through a junction. Sets r.rank (0 = top) and r.layer (0..1, 1 = top) */
export function rankRoads(roads) {
  const paved = roads.filter(isPaved).sort((a, b) => b.style.half - a.style.half || roadWeight(b) - roadWeight(a) || b.total - a.total || a.index - b.index);
  paved.forEach((r, i) => { r.rank = i; r.layer = 1 - i / paved.length; });
  return paved;
}

/** arc length along a road, from its points (the end joins move the ends, so the s from the first sampling drifts) */
function measure(r) { let s = 0; r.pts.forEach((q, i) => { if (i) s += Math.hypot(q.x - r.pts[i - 1].x, q.z - r.pts[i - 1].z); q.s = s; }); r.total = s; }

/** the graded height of road r at arc length s */
export function heightAlong(r, s) {
  const p = r.pts, n = p.length;
  if (s <= p[0].s) return p[0].hs;
  if (s >= p[n - 1].s) return p[n - 1].hs;
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s <= s) lo = m; else hi = m; }
  return p[lo].hs + (p[hi].hs - p[lo].hs) * (s - p[lo].s) / ((p[hi].s - p[lo].s) || 1);
}

/** where segment ab crosses segment cd: { t (along ab), u (along cd) } or null */
function cross(a, b, c, d) {
  const ux = b.x - a.x, uz = b.z - a.z, vx = d.x - c.x, vz = d.z - c.z, den = ux * vz - uz * vx;
  if (Math.abs(den) < 1e-9) return null;
  const wx = c.x - a.x, wz = c.z - a.z, t = (wx * vz - wz * vx) / den, u = (wx * uz - wz * ux) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}

/**
 * Every place two paved roads touch: { nodes: [{ x, z, pins: [{ road, s }], endsA, endsB, a, b }], overlaps: [{ a, b, pairs: [{ sa, sb, x, z }] }] }.
 * Each pair is read once, along the lower-ranked road (b); a is the one above it.
 */
export function surveyPaved(roads) {
  const paved = rankRoads(roads); paved.forEach(measure);
  const grid = new Map(), key = (i, j) => i * 65536 + j;
  paved.forEach((r, ri) => {
    const pad = r.style.half + MAX_HALF;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      for (let cx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); cx++)
        for (let cz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); cz++) {
          const k = key(cx, cz); let list = grid.get(k); if (!list) grid.set(k, list = []); list.push(ri, i);
        }
    }
  });
  const nodes = [], overlaps = [];
  paved.forEach((B, bi) => {
    const n = B.pts.length, runs = new Map();
    const close = (ai, run) => {
      const A = paved[ai];
      let best = run.hits[0]; for (const h of run.hits) if (h.d < best.d) best = h;
      const q = B.pts[best.i], a = A.pts[best.j], b = A.pts[best.j + 1];
      const ax = b.x - a.x, az = b.z - a.z, al = Math.hypot(ax, az) || 1;
      const along = (B.pts[run.i1].s - B.pts[run.i0].s), cos = Math.abs((q.tx * ax + q.tz * az) / al);
      const sOn = h => { const p = A.pts[h.j], o = A.pts[h.j + 1]; return p.s + (o.s - p.s) * h.t; };
      if (cos > 0.9 && along > 12) {   // runs along it: an overlap, pinned every PIN_STEP m
        const pairs = []; let last = -Infinity;
        run.hits.forEach((h, k) => {
          const p = B.pts[h.i]; if (k && k < run.hits.length - 1 && p.s - last < PIN_STEP) return;
          last = p.s; pairs.push({ sb: p.s, sa: sOn(h), x: p.x, z: p.z });
        });
        overlaps.push({ a: A, b: B, pairs, hits: run.hits, i0: run.i0, i1: run.i1 });
        return;
      }
      // a junction: where the centre lines cross, if they do near here, else the closest approach
      let x = q.x, z = q.z, sb = q.s, sa = sOn(best);
      search: for (let k = Math.max(0, run.i0 - 2); k < Math.min(n - 1, run.i1 + 2); k++)
        for (let j = Math.max(0, best.j - 4); j < Math.min(A.pts.length - 1, best.j + 5); j++) {
          const c = cross(B.pts[k], B.pts[k + 1], A.pts[j], A.pts[j + 1]); if (!c) continue;
          const p = B.pts[k], o = B.pts[k + 1], e = A.pts[j], f = A.pts[j + 1];
          x = p.x + (o.x - p.x) * c.t; z = p.z + (o.z - p.z) * c.t; sb = p.s + (o.s - p.s) * c.t; sa = e.s + (f.s - e.s) * c.u;
          break search;
        }
      nodes.push({ x, z, a: A, b: B, pins: [{ road: B, s: sb }, { road: A, s: sa }], endsB: run.i0 === 0 || run.i1 === n - 1, endsA: sa < 1 || sa > A.total - 1 });
    };
    for (let i = 0; i < n; i++) {
      const q = B.pts[i], cell = grid.get(key(Math.floor(q.x / CELL), Math.floor(q.z / CELL))), seen = new Map();
      if (cell) for (let k = 0; k < cell.length; k += 2) {
        const ai = cell[k]; if (ai >= bi) continue;   // only roads ranked above B (each pair once)
        const A = paved[ai], j = cell[k + 1], a = A.pts[j], b = A.pts[j + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / l2)), d = Math.hypot(a.x + dx * t - q.x, a.z + dz * t - q.z);
        if (d >= A.style.half + B.style.half) continue;   // the two pavements do not touch here
        const cur = seen.get(ai); if (!cur || d < cur.d) seen.set(ai, { i, j, t, d });
      }
      for (const [ai, hit] of seen) {
        const run = runs.get(ai);
        if (run && run.i1 === i - 1) { run.i1 = i; run.hits.push(hit); }
        else { if (run) close(ai, run); runs.set(ai, { i0: i, i1: i, hits: [hit] }); }
      }
      for (const [ai, run] of runs) if (run.i1 < i) { close(ai, run); runs.delete(ai); }
    }
    for (const [ai, run] of runs) close(ai, run);
  });
  return { paved, nodes, overlaps };
}

/** the point of road A nearest (x, z), looking first round segment j (A may have moved a little since j was found) */
export function nearestOn(A, x, z, j = 0, window = 40, fallback = true) {
  let best = null;
  const scan = (from, to) => {
    for (let k = Math.max(0, from); k < Math.min(A.pts.length - 1, to); k++) {
      const a = A.pts[k], b = A.pts[k + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(px - x, pz - z);
      if (!best || d < best.d) best = { x: px, z: pz, d, j: k, t };
    }
  };
  scan(j - window, j + window + 1); if (fallback && (!best || best.d > 40)) scan(0, A.pts.length);
  return best;
}
/** points every STEP m again along road r (joining it onto another bunches its points up where it slides onto the other's line);
 *  heights and water clearance are carried over */
const STEP = 4;
function resample(r) {
  const p = r.pts, out = [p[0]]; let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 1e-6) continue;
    for (let d = STEP - carry; d < L; d += STEP) {
      const t = d / L, q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, hs: a.hs + (b.hs - a.hs) * t };
      if (a.floor != null || b.floor != null) q.floor = Math.max(a.floor ?? -Infinity, b.floor ?? -Infinity);
      out.push(q);
    }
    carry = (carry + L) % STEP;
  }
  const last = p[p.length - 1], tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) < STEP * 0.4 && out.length > 1) out[out.length - 1] = last; else out.push(last);
  r.pts = out;
}
const retangent = r => r.pts.forEach((q, i, p) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; });

/**
 * Where one road runs on top of another (a divided road's two lines, a toll road on the free one), it joins the other's centre
 * line along the stretch and leaves it again in an easy S at each open end: two roads that share a stretch, then part. Ramps keep
 * their own lines (they already fade in from their freeway). Returns how many stretches were joined.
 */
export function mergeOverlaps(overlaps) {
  let merged = 0; const moved = new Set();
  for (const o of [...overlaps].sort((p, q) => p.b.rank - q.b.rank)) {   // a road that is itself joined onto another moves first
    const A = o.a, B = o.b; if (A.kind === 'ramp' || B.kind === 'ramp') continue;
    // the stretch where B already lies mostly on A (its centre line within A's half-width plus half its own): that becomes one line.
    // Either side, B eases over to it across EASE m (at least 8 m of length per metre it moves), so the join has no kink.
    const pts = B.pts, core = A.style.half + 0.5 * B.style.half, ease = Math.max(50, 8 * core);
    const inside = o.hits.filter(h => nearestOn(A, pts[h.i].x, pts[h.i].z, h.j).d <= core); if (!inside.length) continue;
    const s0 = pts[inside[0].i].s, s1 = pts[inside[inside.length - 1].i].s;
    let j = o.hits[0].j;
    for (const q of pts) {
      if (q.s < s0 - ease || q.s > s1 + ease) continue;
      const w = q.s < s0 ? smooth(s0 - ease, s0, q.s) : q.s > s1 ? 1 - smooth(s1, s1 + ease, q.s) : 1; if (w <= 0) continue;
      const P = nearestOn(A, q.x, q.z, j); j = P.j; q.x += (P.x - q.x) * w; q.z += (P.z - q.z) * w;
    }
    moved.add(B); merged++;
  }
  for (const B of moved) { resample(B); retangent(B); measure(B); }   // once each, after all its joins (they point at its points)
  return merged;
}

/**
 * Where a road ends on another line of the same road (a divided highway's two halves) or a freeway ends on another road, at a
 * slant: its last stretch curves in to join along the other one, a smooth Y instead of a T with a stop line. Nearly square
 * meetings stay junctions. Returns how many ends were bent in.
 */
const BEND_MIN = 0.2, BEND_MAX = 0.97, BEND_LEAD = 45;   // cosines of the meeting angle (about 78 and 14 degrees); m it runs on along the other
export function bendEndsIn(nodes) {
  let bent = 0; const done = new Set();
  for (const node of nodes) {
    const A = node.a, B = node.b;
    if (!node.endsB || node.endsA || done.has(B) || B.kind === 'ramp' || B.pts.length < 8) continue;
    if (!(B.name && B.name === A.name) && !B.style.freeway) continue;
    const atStart = node.pins[0].s < B.total / 2, pts = B.pts, n = pts.length, sEnd = atStart ? 0 : B.total;
    const P = pointAlong(B, sEnd), Q = pointAlong(B, atStart ? 30 : B.total - 30), wl = Math.hypot(P.x - Q.x, P.z - Q.z) || 1;
    const w = { x: (P.x - Q.x) / wl, z: (P.z - Q.z) / wl };   // B's way of travel into the meeting
    const PA = pointAlong(A, node.pins[1].s), sign = PA.tx * w.x + PA.tz * w.z >= 0 ? 1 : -1, d = { x: PA.tx * sign, z: PA.tz * sign };
    const cos = w.x * d.x + w.z * d.z; if (cos < BEND_MIN || cos > BEND_MAX) continue;
    const L = Math.min(140, B.total * 0.45), S = pointAlong(B, atStart ? L : B.total - L), E = pointAlong(A, node.pins[1].s + sign * BEND_LEAD);
    if (!E || (sign > 0 ? node.pins[1].s + BEND_LEAD > A.total : node.pins[1].s - BEND_LEAD < 0)) continue;   // A must go on that far
    const ts = { x: (atStart ? -S.tx : S.tx), z: (atStart ? -S.tz : S.tz) }, chord = Math.hypot(E.x - S.x, E.z - S.z);
    const m = Math.max(2, Math.ceil(chord * 1.15 / 4)), curve = [];
    const h0 = heightAlong(B, atStart ? L : B.total - L), h1 = heightAlong(A, node.pins[1].s + sign * BEND_LEAD);
    for (let i = 1; i <= m; i++) {   // a cubic from where B starts to bend, leaving along B, to A's line, arriving along A
      const u = i / m, u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, b0 = 3 * u2 - 2 * u3, b1 = u3 - u2;
      curve.push({ x: a0 * S.x + a1 * ts.x * chord + b0 * E.x + b1 * d.x * chord, z: a0 * S.z + a1 * ts.z * chord + b0 * E.z + b1 * d.z * chord, hs: h0 + (h1 - h0) * smooth(0, 1, u) });
    }
    const cut = pts.findIndex(q => q.s >= L);   // first point past the bend's start, counted from the start
    if (atStart) B.pts = [...curve.reverse(), ...pts.slice(cut)];
    else { const keep = pts.findIndex(q => q.s > B.total - L); B.pts = [...pts.slice(0, keep), ...curve]; }
    if (B.pts.length < 4 || (atStart && cut < 0)) { B.pts = pts; continue; }
    resample(B); retangent(B); measure(B); done.add(B); bent++;
  }
  return bent;
}

/** the places along each paved road where it meets another: Map road -> [{ s, other }] (junction pins and overlap pins) */
function meetings(nodes, overlaps = []) {
  const out = new Map(), add = (road, s, other) => { let l = out.get(road); if (!l) out.set(road, l = []); l.push({ s, other }); };
  for (const n of nodes) { add(n.b, n.pins[0].s, n.a); add(n.a, n.pins[1].s, n.b); }
  for (const o of overlaps) for (const q of o.pairs) { add(o.b, q.sb, o.a); add(o.a, q.sa, o.b); }
  return out;
}
const attachedAt = (r, list, s) => (list || []).some(q => Math.abs(q.s - s) < r.style.half + q.other.style.half + 2);
/** cut road r to keep only [from, to] of its length (the cut ends land exactly there) */
function cut(r, from, to) {
  const out = [];
  for (const s of [from]) { const q = pointAlong(r, s); out.push({ x: q.x, z: q.z, hs: heightAlong(r, s) }); }
  for (const q of r.pts) if (q.s > from + 0.5 && q.s < to - 0.5) out.push(q);
  { const q = pointAlong(r, to); out.push({ x: q.x, z: q.z, hs: heightAlong(r, to) }); }
  r.pts = out; retangent(r); measure(r);
}
export const TRIM = 130, STUB = 160;
/**
 * A paved road that crosses another and runs on a little way to nothing (the mapped line overshoots the junction) is cut back
 * to the junction: it ends there, a T. A short road with a loose end (a mapped stub) is dropped (r.dropped). Returns how many.
 */
export function trimStubs(nodes, paved = [], overlaps = []) {
  const meet = meetings(nodes, overlaps); let trimmed = 0;   // an end that runs onto another road (an overlap) is attached too
  for (const [r, list] of meet) {
    if (r.kind === 'ramp' || r.dropped) continue;
    for (const atEnd of [true, false]) {
      const sEnd = atEnd ? r.total : 0;
      if (attachedAt(r, list, sEnd)) continue;
      const near = list.filter(q => Math.abs(q.s - sEnd) <= TRIM).sort((p, q) => Math.abs(p.s - sEnd) - Math.abs(q.s - sEnd))[0];   // the meeting nearest the loose end
      if (!near) continue;
      if (atEnd) cut(r, 0, near.s); else cut(r, near.s, r.total);
      for (const q of list) q.s = atEnd ? q.s : q.s - near.s;   // keep the pins in step for the other end
      trimmed++;
    }
  }
  for (const r of paved) {
    const list = meet.get(r);
    if (r.kind !== 'ramp' && r.total < STUB && (!attachedAt(r, list, 0) || !attachedAt(r, list, r.total))) { r.dropped = true; trimmed++; }
  }
  return trimmed;
}
export const REACH_OVER = 90;
/** a loose end that stops just short of another paved road ahead of it (within REACH_OVER m) runs on to it in a smooth curve */
export function reachOver(nodes, paved, overlaps = []) {
  const meet = meetings(nodes, overlaps); let reached = 0;
  for (const r of paved) {
    if (r.kind === 'ramp' || r.pts.length < 6) continue;
    const list = meet.get(r);
    for (const atEnd of [true, false]) {
      const sEnd = atEnd ? r.total : 0; if (attachedAt(r, list, sEnd)) continue;
      const E = pointAlong(r, sEnd), I = pointAlong(r, atEnd ? r.total - 20 : 20), el = Math.hypot(E.x - I.x, E.z - I.z) || 1, out = { x: (E.x - I.x) / el, z: (E.z - I.z) / el };
      let best = null;
      for (const o of paved) {
        if (o === r) continue;
        const b = o.box || (o.box = o.pts.reduce((m, p) => [Math.min(m[0], p.x), Math.min(m[1], p.z), Math.max(m[2], p.x), Math.max(m[3], p.z)], [Infinity, Infinity, -Infinity, -Infinity]));
        if (E.x < b[0] - REACH_OVER || E.x > b[2] + REACH_OVER || E.z < b[1] - REACH_OVER || E.z > b[3] + REACH_OVER) continue;
        const q = nearestOn(o, E.x, E.z, 0, o.pts.length, false); if (!q || q.d > REACH_OVER || q.d < 1) continue;
        const ahead = ((q.x - E.x) * out.x + (q.z - E.z) * out.z) / q.d; if (ahead < 0.5) continue;
        if (!best || q.d < best.d) best = q;
      }
      if (!best) continue;
      const L = best.d, m = Math.max(2, Math.ceil(L * 1.1 / 4)), h0 = heightAlong(r, sEnd), arrive = { x: (best.x - E.x) / L, z: (best.z - E.z) / L }, add = [];
      for (let i = 1; i <= m; i++) {   // leaves along the road, arrives heading straight at the other one
        const u = i / m, u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, b0 = 3 * u2 - 2 * u3, b1 = u3 - u2;
        add.push({ x: a0 * E.x + a1 * out.x * L + b0 * best.x + b1 * arrive.x * L, z: a0 * E.z + a1 * out.z * L + b0 * best.z + b1 * arrive.z * L, hs: h0 });
      }
      r.pts = atEnd ? [...r.pts, ...add] : [...add.reverse(), ...r.pts];
      retangent(r); measure(r); r.box = null; reached++;
    }
  }
  return reached;
}

/** which ends of each paved road meet nothing: r.openEnds = [start, end] (true = open: the pavement fades out there) */
function markOpenEnds(paved, nodes, overlaps) {
  const meet = meetings(nodes, overlaps);
  for (const r of paved) { const list = meet.get(r); r.openEnds = [!attachedAt(r, list, 0), !attachedAt(r, list, r.total)]; }
}

/** the stretches of each road that lie wholly on a higher road (merged overlaps): r.hidden = [[from, to], ...] point indices, not drawn */
function hideCovered(overlaps) {
  const marks = new Map();
  for (const o of overlaps) for (const h of o.hits) {
    const P = nearestOn(o.a, o.b.pts[h.i].x, o.b.pts[h.i].z, h.j);
    if (P.d + o.b.style.half <= o.a.style.half + 0.3) { let m = marks.get(o.b); if (!m) marks.set(o.b, m = new Set()); m.add(h.i); }
  }
  for (const [r, m] of marks) {
    const runs = [], idx = [...m].sort((a, b) => a - b);
    for (const i of idx) { const last = runs[runs.length - 1]; if (last && i === last[1] + 1) last[1] = i; else runs.push([i, i]); }
    r.hidden = runs.map(([a, b]) => [a === 0 ? 0 : a + 1, b === r.pts.length - 1 ? b : b - 1]).filter(([a, b]) => b >= a);   // keep one row at each open end, so the ribbon still meets
  }
}

/** junctions closer than CLUSTER m become one, as long as it stays within CLUSTER_SPAN across (a dense grid is not one big flat) */
export function clusterNodes(nodes) {
  const parent = nodes.map((_, i) => i), members = nodes.map((_, i) => [i]);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const pairs = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z); if (d < CLUSTER) pairs.push([d, i, j]);
  }
  pairs.sort((p, q) => p[0] - q[0]);
  for (const [, i, j] of pairs) {
    const a = find(i), b = find(j); if (a === b) continue;
    const all = members[a].concat(members[b]);
    let wide = false; for (let p = 0; p < all.length && !wide; p++) for (let q = p + 1; q < all.length; q++) if (Math.hypot(nodes[all[p]].x - nodes[all[q]].x, nodes[all[p]].z - nodes[all[q]].z) > CLUSTER_SPAN) { wide = true; break; }
    if (wide) continue;
    parent[b] = a; members[a] = all; members[b] = [];
  }
  const out = [];
  members.forEach((m, i) => {
    if (!m.length || find(i) !== i) return;
    const list = m.map(k => nodes[k]);
    out.push({ x: list.reduce((s, q) => s + q.x, 0) / list.length, z: list.reduce((s, q) => s + q.z, 0) / list.length, nodes: list, pins: list.flatMap(q => q.pins) });
  });
  return out;
}

/** a smooth correction through pins [{ s, d }] (sorted by s): exactly d at each pin, eased back to 0 beyond the outer ones and across wide gaps */
export function correction(pins, extra = EXTRA, minReach = MIN_REACH) {
  const n = pins.length, R = pins.map(p => Math.max(minReach, 1.5 * Math.abs(p.d) / (p.extra ?? extra)));   // p.extra: this pin's own limit
  const link = []; for (let k = 0; k < n - 1; k++) link.push(pins[k + 1].s - pins[k].s <= R[k] + R[k + 1]);
  const m = pins.map((p, k) => {   // slopes for a smooth, overshoot-free curve through linked pins (Fritsch-Butland); flat where a pin eases out
    if (!(k > 0 && link[k - 1] && k < n - 1 && link[k])) return 0;
    const d0 = (p.d - pins[k - 1].d) / (p.s - pins[k - 1].s), d1 = (pins[k + 1].d - p.d) / (pins[k + 1].s - p.s);
    return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  });
  return s => {
    if (s <= pins[0].s) return pins[0].d * (1 - smooth(0, R[0], pins[0].s - s));
    if (s >= pins[n - 1].s) return pins[n - 1].d * (1 - smooth(0, R[n - 1], s - pins[n - 1].s));
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pins[mid].s <= s) lo = mid; else hi = mid; }
    const a = pins[lo], b = pins[hi];
    if (!link[lo]) return a.d * (1 - smooth(0, R[lo], s - a.s)) + b.d * (1 - smooth(0, R[hi], b.s - s));
    const h = b.s - a.s, t = (s - a.s) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a.d + (t3 - 2 * t2 + t) * h * m[lo] + (3 * t2 - 2 * t3) * b.d + (t3 - t2) * h * m[hi];
  };
}

/** the road's steepest grade within `reach` m either side of s (over 20 m stretches) */
function gradeNear(r, s, reach) {
  let g = 0; const p = r.pts;
  for (let i = 0, j = 0; i < p.length; i++) {
    if (p[i].s < s - reach) continue; if (p[i].s > s + reach) break;
    if (j < i - 5) j = i - 5; if (j < 0) j = 0;
    const d = p[i].s - p[j].s; if (d > 10) g = Math.max(g, Math.abs(p[i].hs - p[j].hs) / d);
  }
  return g;
}
/** move road r onto the target heights [{ s, target }]; returns the biggest change */
function bend(r, targets) {
  targets.sort((a, b) => a.s - b.s);
  const merged = [];
  for (const p of targets) {
    const last = merged[merged.length - 1];
    if (last && p.s - last.s < 2) { last.target = (last.target * last.n + p.target) / (last.n + 1); last.n++; }
    else merged.push({ s: Math.max(0, Math.min(r.total, p.s)), target: p.target, n: 1 });
  }
  // where the road already climbs, the change may add only what is left under GRADE_ROOM (it eases in over a longer stretch)
  const pins = merged.map(p => ({ s: p.s, d: p.target - heightAlong(r, p.s), extra: Math.max(MIN_EXTRA, Math.min(EXTRA, GRADE_ROOM - gradeNear(r, p.s, 150))) }));
  if (pins.every(p => Math.abs(p.d) < 1e-4)) return 0;
  const c = correction(pins);
  let worst = 0; for (const q of r.pts) { const dc = c(q.s); q.hs += dc; worst = Math.max(worst, Math.abs(dc)); }
  return worst;
}

/** the steepest grade along a road over any WINDOW m (a short bump does not count), and where */
const WINDOW = 20;
export function steepest(r) {
  let g = 0, at = null;
  for (let i = 0, j = 0; i < r.pts.length; i++) {
    while (j < i && r.pts[i].s - r.pts[j].s > WINDOW) j++;
    const a = r.pts[j], b = r.pts[i], d = b.s - a.s; if (d < WINDOW * 0.75) continue;
    const k = Math.abs(b.hs - a.hs) / d; if (k > g) { g = k; at = b; }
  }
  return { g, x: at?.x, z: at?.z };
}

export const JOIN = 4, LINK = 300, KEEP_GRADE = 40000;
/**
 * Level the paved roads (in place) so they meet at one height wherever they touch. Overlapping stretches are joined first
 * (mergeOverlaps). Every place roads must share a height is a spot: a junction, or each pin of an overlap; pins of one road
 * closer than JOIN m belong to the same spot. The spot heights are solved together: each road is moved as little as it can
 * (firmer roads less), while keeping the rise between its neighbouring spots (1 % of grade weighs like 0.5 m of height).
 * Then each road is bent through its spots. Points keep their q.floor (water clearance). The stretches that lie wholly on a
 * higher road get r.hidden. First, overshooting ends are cut back to their junction and loose stubs dropped (trimStubs), and
 * ends that meet their own road (or a freeway's) at a slant are bent in (bendEndsIn). Last, r.openEnds marks the ends that meet
 * nothing (the pavement fades out there).
 * Returns { paved, nodes, clusters, overlaps, spots, joined, merged, moved, spread, steeper, steepBefore }.
 */
export function levelPavedNetwork(roads) {
  let first = surveyPaved(roads);
  const trimmed = trimStubs(first.nodes, first.paved, first.overlaps); if (trimmed) { for (let i = roads.length - 1; i >= 0; i--) if (roads[i].dropped) roads.splice(i, 1); first = surveyPaved(roads); }
  const reached = reachOver(first.nodes, first.paved, first.overlaps); if (reached) first = surveyPaved(roads);
  const joined = bendEndsIn(first.nodes); if (joined) first = surveyPaved(roads);
  const merged = mergeOverlaps(first.overlaps);
  const { paved, nodes, overlaps } = surveyPaved(roads), clusters = clusterNodes(nodes);   // again, on the joined lines
  const before = new Map(paved.map(r => [r, steepest(r)]));
  const raw = [...clusters.map(c => c.pins.map(p => ({ road: p.road, s: p.s }))), ...overlaps.flatMap(o => o.pairs.map(q => [{ road: o.a, s: q.sa }, { road: o.b, s: q.sb }]))];
  const parent = raw.map((_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const along = new Map();
  raw.forEach((pins, i) => pins.forEach(p => { p.s = Math.max(0, Math.min(p.road.total, p.s)); let l = along.get(p.road); if (!l) along.set(p.road, l = []); l.push({ p, i }); }));
  for (const l of along.values()) { l.sort((a, b) => a.p.s - b.p.s); for (let k = 1; k < l.length; k++) if (l[k].p.s - l[k - 1].p.s < JOIN) parent[find(l[k].i)] = find(l[k - 1].i); }
  const index = new Map(), spots = [];
  raw.forEach((pins, i) => { const root = find(i); let g = index.get(root); if (g == null) { index.set(root, g = spots.length); spots.push({ pins: [] }); } for (const p of pins) { p.g = g; p.h0 = heightAlong(p.road, p.s); spots[g].pins.push(p); } });
  const links = spots.map(() => []);
  for (const [r, l] of along) {
    const w = roadWeight(r);
    for (let k = 1; k < l.length; k++) {
      const p = l[k - 1].p, q = l[k].p, L = q.s - p.s; if (p.g === q.g || L > LINK) continue;
      const W = w * KEEP_GRADE / Math.max(L, JOIN) ** 2;
      links[p.g].push({ j: q.g, W, dh: p.h0 - q.h0 }); links[q.g].push({ j: p.g, W, dh: q.h0 - p.h0 });
    }
  }
  const H = spots.map(sp => { let sw = 0, sh = 0; for (const p of sp.pins) { const w = roadWeight(p.road); sw += w; sh += w * p.h0; } return sh / sw; });
  for (let it = 0; it < 400; it++) {   // Gauss-Seidel
    let change = 0;
    spots.forEach((sp, i) => {
      let num = 0, den = 0;
      for (const p of sp.pins) { const w = roadWeight(p.road); num += w * p.h0; den += w; }
      for (const l of links[i]) { num += l.W * (H[l.j] + l.dh); den += l.W; }
      const h = num / den; change = Math.max(change, Math.abs(h - H[i])); H[i] = h;
    });
    if (change < 1e-4) break;
  }
  let moved = 0;
  for (const [r, l] of along) moved = Math.max(moved, bend(r, l.map(({ p }) => ({ s: p.s, target: H[p.g] }))));
  for (const r of paved) for (const q of r.pts) if (q.floor != null && q.hs < q.floor) q.hs = q.floor;   // never under water
  let spread = 0;
  for (const sp of spots) { const h = sp.pins.map(p => heightAlong(p.road, p.s)); spread = Math.max(spread, Math.max(...h) - Math.min(...h)); }
  const steeper = [];
  for (const r of paved) { const b = before.get(r), a = steepest(r); if (a.g > b.g + 0.03) steeper.push({ road: r, before: b.g, after: a.g, x: a.x, z: a.z }); }
  hideCovered(overlaps);
  markOpenEnds(paved, nodes, overlaps);
  const steepBefore = [...before].sort((a, b) => b[1].g - a[1].g).slice(0, 8).map(([r, q]) => ({ road: r, ...q }));
  return { paved, nodes, clusters, overlaps, spots, trimmed, reached, joined, merged, moved, spread, steeper, steepBefore, open: paved.reduce((n, r) => n + r.openEnds[0] + r.openEnds[1], 0) };
}

// ---------------- junction mouths: the paved corners where a side road meets the road it stops at (PROPOSAL look) ----------------
const CORNER = 1.2, DUST = 1.2;   // smooth-min width per metre of the corner radius it gives; the dusty edge a ribbon has past its asphalt
const ribbonHalf = r => r.style.half + (r.kind === 'ramp' ? 0.4 : 0.8);   // County.jsx draws each road this wide
/** where a road's asphalt ends, and where its painted edge line runs, from its centre line (the ribbon textures in County.jsx:
 *  blacktop's asphalt starts 0.8 of its 8.8 units in from each side and its edge line at 1.05; the freeway's 1.5 of 23.2, edge
 *  lines 8.05 either side of the middle) */
export const asphaltEdge = r => ribbonHalf(r) * (1 - 2 * (r.style.freeway ? 1.5 / 23.2 : 0.8 / 8.8));
export const edgeLine = r => (r.style.freeway ? ribbonHalf(r) * 2 * 8.05 / 23.2 : ribbonHalf(r) * (1 - 2 * 1.05 / 8.8));
/** where road r is at arc length s, and which way it runs there: { x, z, tx, tz, j (segment) } */
function pointAlong(r, s) {
  const p = r.pts, n = p.length; s = Math.max(0, Math.min(p[n - 1].s, s));
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s <= s) lo = m; else hi = m; }
  const a = p[lo], b = p[hi], t = (s - a.s) / ((b.s - a.s) || 1), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * t, z: a.z + dz * t, tx: dx / l, tz: dz / l, j: lo };
}
/**
 * One mouth for every leg of a junction where road B meets road A (A is drawn over B): B's way out of the junction unless it
 * runs along A (a fork). Each: { x, z (centre lines meet), n (unit, across A toward the leg), u (unit, along the leg), A, B,
 * jA, jB (segments there), wA, wB (asphalt half-widths), k (corner rounding, m), inner (A's lanes stay clear inside this),
 * stop (m along the leg to the stop line), lane (B's lane half-width), r (reach of the mouth from x, z) }.
 */
export function junctionMouths(network) {
  const out = [];
  for (const node of network.nodes) {
    let A = node.a, B = node.b, sA = node.pins[1].s, sB = node.pins[0].s;
    if (node.endsA && !node.endsB) continue;   // the higher road stops on the lower one: no mouth (rare; drawn as before)
    if (node.endsA && node.endsB) continue;    // two roads end on each other: a bend, not a junction
    const PA = pointAlong(A, sA), PB = pointAlong(B, sB);
    for (const dir of [1, -1]) {
      if (dir > 0 ? sB > B.total - 25 : sB < 25) continue;   // B does not go on this way
      const q = pointAlong(B, sB + dir * 18), ul = Math.hypot(q.x - PB.x, q.z - PB.z) || 1, u = { x: (q.x - PB.x) / ul, z: (q.z - PB.z) / ul };
      const cos = u.x * PA.tx + u.z * PA.tz, sin = Math.sqrt(Math.max(0, 1 - cos * cos)); if (sin < 0.5) continue;   // runs along A: a fork
      let n = { x: -PA.tz, z: PA.tx }; if (n.x * u.x + n.z * u.z < 0) n = { x: -n.x, z: -n.z };
      const wA = asphaltEdge(A), wB = asphaltEdge(B), k = CORNER * (5 + 0.6 * B.style.half);   // curb-return radius ~8-9 m (PROPOSAL)
      const stop = Math.min(40, (wA + 1.5 + B.style.lanes * Math.abs(cos)) / sin);   // the stop line: just clear of A's asphalt, square to B
      out.push({ x: node.x, z: node.z, n, u, A, B, jA: PA.j, jB: PB.j, wA, wB, k, stopLine: !B.style.freeway && B.kind !== 'ramp', inner: edgeLine(A) - EDGE_CLEAR, innerB: edgeLine(B) - EDGE_CLEAR, stop, lane: B.style.lanes, r: Math.min(70, Math.max(stop, (wB + k) / sin + wA) + k + 4) });
    }
  }
  return out;
}
/** 0..1: how much of (x, z) a mouth paves, soft over its last FEATHER m. The rounded union of the two roads, but only: on the
 *  leg's side of A and clear of A's lanes (its edge line is covered), near the corner (within k of either road's asphalt), and
 *  on B's lanes only up to the stop line (B's edge lines are covered round the corner) */
export const FEATHER = 1.5, EDGE_CLEAR = FEATHER + 0.1;   // the patch is solid from just inside a road's edge line out
export function mouthCover(m, x, z) {
  if (Math.abs(x - m.x) > m.r || Math.abs(z - m.z) > m.r) return 0;
  const qa = nearestOn(m.A, x, z, m.jA, 14, false), qb = nearestOn(m.B, x, z, m.jB, 14, false); if (!qa || !qb) return 0;
  const a = qa.d - m.wA, b = qb.d - m.wB; if (a > m.k + 1 || b > m.k + 1) return 0;
  const ad = a - DUST, bd = b - DUST, h = Math.max(m.k - Math.abs(ad - bd), 0) / m.k, union = Math.min(ad, bd) - h * h * m.k * 0.25;   // out to the ribbons' dusty edges
  const side = (x - qa.x) * m.n.x + (z - qa.z) * m.n.z, along = (x - m.x) * m.u.x + (z - m.z) * m.u.z;
  const f = v => smooth(0, FEATHER, v);
  return f(-union) * f(side - m.inner) * f(m.k + 0.5 - a) * f(m.k + 0.5 - b) * f(Math.max(m.stop - along, qb.d - m.innerB));
}
