// Hard sections on the dirt roads, and whether a given vehicle can take them (pure). Sections are MEASURED from the ground you
// actually drive on (water depth, soft ground, grade, rock), never placed by hand. "No" is only ever said where the game really
// stops you: water deeper than the vehicle can wade (DriveWorld.jsx drowns the engine at the same depth). Everything else is
// "care": harder for this setup, not impossible. All thresholds are PROPOSALs.

export const HAZARDS = {
  water: { name: 'Water crossing', min: 0.25, minLength: 0 },   // m deep
  soft:  { name: 'Soft ground', min: 1, minLength: 30 },
  steep: { name: 'Steep climb', min: 0.28, minLength: 36 },     // rise over run, measured across GRADE_RUN so a jump or a bump is not a hill
  rock:  { name: 'Rock section', min: 1, minLength: 24 },
};
const STEP = 6, JOIN = 24, SAME = 70, GRADE_RUN = 6;   // GRADE_RUN: samples either side (36 m)

/** deepest water (m) this vehicle gets through: bigger tires and a lift put the intake higher */
export const wadeLimit = dims => 0.22 + Math.max(...dims.mounts.map(m => m.radius)) + (dims.lift || 0);
/** what matters about a vehicle here. diff: 'open' | 'lsd' | 'locker' */
export function capability(dims, diff = 'open') {
  const radius = Math.max(...dims.mounts.map(m => m.radius)), lift = dims.lift || 0;
  return { wade: wadeLimit(dims), radius, clearance: dims.bellyHeight ?? radius * 0.7 + lift,
    climb: 0.3 + (diff === 'locker' ? 0.08 : diff === 'lsd' ? 0.04 : 0) + (dims.offroad ? 0.06 : 0) };
}
/** 'no' (you will not get through), 'care' (you may struggle) or 'send' */
export function verdict(hazard, cap) {
  if (hazard.kind === 'water') return hazard.value > cap.wade ? 'no' : hazard.value > cap.wade * 0.7 ? 'care' : 'send';
  if (hazard.kind === 'soft') return cap.radius < 0.4 ? 'care' : 'send';
  if (hazard.kind === 'steep') return hazard.value > cap.climb ? 'care' : 'send';
  return cap.clearance < 0.3 ? 'care' : 'send';
}
export const VERDICTS = { no: { word: 'TURN BACK', color: '#e5392f' }, care: { word: 'CAUTION', color: '#f2a51a' }, send: { word: 'SEND IT', color: '#35b84e' } };
export const measureText = h => (h.kind === 'water' ? `${Math.round(h.value * 100)} cm deep` : h.kind === 'steep' ? `${Math.round(h.value * 100)}% grade` : `${Math.round(h.length)} m long`);

/** find the hard sections along the road lines. probe: { depth(x, z), surface(x, z) -> key, height(x, z) }
 *  -> [{ id, kind, value, length, road, half, x, z, ends: [{ x, z, tx, tz }, { ... }] }] where each end looks INTO the section */
export const findHazards = (lines, probe) => merge(lines.flatMap(line => sectionsOf(line, probe)));
/** where a road line is looked at: a point every STEP metres, with the direction of travel there */
export function samplesOf(line) {
  const pts = [];
  for (let k = 1; k < line.pts.length; k++) {
    const a = line.pts[k - 1], b = line.pts[k], len = Math.hypot(b.x - a.x, b.z - a.z); if (!len) continue;
    for (let s = 0; s < len; s += STEP) pts.push({ x: a.x + (b.x - a.x) * s / len, z: a.z + (b.z - a.z) * s / len, tx: (b.x - a.x) / len, tz: (b.z - a.z) / len });
  }
  return pts;
}
/** the hard sections of one road line */
export function sectionsOf(line, probe, pts = samplesOf(line)) {
  const out = [];
  {
    if (pts.length < 3) return out;
    const H = pts.map(p => probe.height(p.x, p.z)), S = pts.map(p => probe.surface(p.x, p.z));
    const read = {
      water: i => probe.depth(pts[i].x, pts[i].z),
      soft: i => (S[i] === 'silt' || S[i] === 'softSand' ? 1 : 0),
      steep: i => { const a = i - GRADE_RUN, b = i + GRADE_RUN; if (a < 0 || b >= pts.length) return 0; const run = Math.hypot(pts[b].x - pts[a].x, pts[b].z - pts[a].z); return run > GRADE_RUN * STEP ? Math.abs(H[b] - H[a]) / run : 0; },
      rock: i => (S[i] === 'rock' ? 1 : 0),
    };
    for (const [kind, rule] of Object.entries(HAZARDS)) {
      let from = -1, to = -1, value = 0;
      const close = () => {
        if (from < 0) return;
        const length = (to - from + 1) * STEP;
        if (length >= rule.minLength) {
          const mid = pts[(from + to) >> 1], a = pts[from], b = pts[to];
          out.push({ kind, value, length, road: line.name, half: line.half, x: mid.x, z: mid.z, ends: [{ x: a.x, z: a.z, tx: a.tx, tz: a.tz }, { x: b.x, z: b.z, tx: -b.tx, tz: -b.tz }] });
        }
        from = -1; value = 0;
      };
      for (let i = 0; i < pts.length; i++) {
        const v = read[kind](i);
        if (v >= rule.min) { if (from < 0) from = i; to = i; value = Math.max(value, v); } else if (from >= 0 && (i - to) * STEP > JOIN) close();
      }
      close();
    }
  }
  return out;
}
// roads that share a stretch report it once: keep the worst of each kind within SAME metres
export function merge(list) {
  const kept = [];
  for (const h of [...list].sort((a, b) => b.value - a.value || b.length - a.length)) if (!kept.some(k => k.kind === h.kind && Math.hypot(k.x - h.x, k.z - h.z) < SAME)) kept.push(h);
  return kept.map(h => ({ ...h, id: `${h.kind}:${Math.round(h.x)},${Math.round(h.z)}` }));
}
