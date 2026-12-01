// "Then the map", M4 (PROPOSAL, Nov 30; docs/WORLD_PLAN.md): the playground pieces as one list, for the phone's Explorer (found by getting
// close), the big map and the GPS (marked once found, with your best time), the HUD's place line (the name of the one you are on) and the
// dev teleport list. Pure: it is handed the timed courses (worlds/raceTiming.js pgCourses) and the stomping grounds (worlds/stomp.js).
// Names come from the courses (themselves proposals); nothing new is invented here.

const title = s => s.toLowerCase().replace(/\b(pg|mx)\b/g, m => m.toUpperCase()).replace(/(^|\s)\S/g, m => m.toUpperCase());
/** what a spot is: a course you lap, a hill climb, a rally stage, or a stomping ground; and its map letter */
export const SPOT_KINDS = { course: { letter: 'C', color: '#2f9e5b' }, climb: { letter: 'H', color: '#d9822b' }, stage: { letter: 'S', color: '#c4372d' }, stomp: { letter: 'X', color: '#b08a3e' } };
const kindOf = id => (id === 'hillclimb' || /^hc\d/.test(id) ? 'climb' : /^rs\d/.test(id) ? 'stage' : 'course');

/**
 * courses: [{ id, name, start: { x, z, tx, tz }, route: [{ x, z }] }]; stomps: [{ id, name?, x, z, rx, rz }].
 * Returns [{ id, name, kind, x, z, h, reach, course?, route?, rx?, rz? }]: x, z where it starts (a course's start line, a stomping
 * ground's middle), h the heading to face there, reach how close counts as found.
 */
export function buildSpots({ courses = [], stomps = [] }) {
  const out = courses.map(c => ({ id: c.id, name: title(c.name), kind: kindOf(c.id), x: c.start.x, z: c.start.z, h: Math.atan2(c.start.tx ?? 0, c.start.tz ?? 1), reach: 60, course: c.id, route: c.route || [] }));
  for (const s of stomps) out.push({ id: s.id, name: s.name || 'Stomping grounds', kind: 'stomp', x: s.x, z: s.z, h: 0, reach: Math.max(s.rx, s.rz) + 30, rx: s.rx, rz: s.rz });
  return out;
}

/** (x, z) => the spot you are on (within 18 m of a course's line, or inside a stomping ground), else null; a 50 m grid of candidates */
export function spotLookup(spots, cell = 50) {
  const grid = new Map(), key = (i, j) => i * 100003 + j, add = (i, j, s) => { const k = key(i, j); const a = grid.get(k); if (!a) grid.set(k, [s]); else if (!a.includes(s)) a.push(s); };
  for (const s of spots) {
    if (s.kind === 'stomp') { for (let i = Math.floor((s.x - s.rx) / cell); i <= Math.floor((s.x + s.rx) / cell); i++) for (let j = Math.floor((s.z - s.rz) / cell); j <= Math.floor((s.z + s.rz) / cell); j++) add(i, j, s); continue; }
    for (const q of s.route) for (const [dx, dz] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]]) add(Math.floor((q.x + dx) / cell), Math.floor((q.z + dz) / cell), s);
  }
  return (x, z) => {
    const list = grid.get(key(Math.floor(x / cell), Math.floor(z / cell))); if (!list) return null;
    let best = null, bd = Infinity;
    for (const s of list) {
      if (s.kind === 'stomp') { if (((x - s.x) / s.rx) ** 2 + ((z - s.z) / s.rz) ** 2 <= 1) return s; continue; }
      for (const q of s.route) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd && d <= 18) { bd = d; best = s; } }
    }
    return best;
  };
}
