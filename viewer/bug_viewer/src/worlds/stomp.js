// PG3 (PROPOSAL, Nov 30; Chris: "buggy stomping grounds ... using the hills and flats", "what Glamis is to dunes"): an open free-ride area east
// of the Proving Grounds, no fixed line. It takes in the real escarpment where the PG flat (39 m) drops to the lower flat (24 m) and the rocky
// knobs at its north edge, and adds a sand bowl, sand hills, kickers off the escarpment edge, a spine and a mogul field, all in loose sand.
// Everything is a height added to the real ground (county.js realBase), so the car, the terrain mesh and the walkers agree on it.
// Heading convention is the game's: angle 0 faces +z, positive turns toward +x.

/** the area: an oval round (x, z) */
export const STOMP = { x: 2420, z: -1660, rx: 240, rz: 250 };
const E = Math.PI / 2;
export const STOMP_FEATURES = [
  { kind: 'bowl', x: 2520, z: -1560, r: 27, h: 5 },
  { kind: 'mound', x: 2468, z: -1488, r: 24, h: 4.5 },
  { kind: 'mound', x: 2565, z: -1655, r: 28, h: 5.5 },
  { kind: 'mound', x: 2420, z: -1580, r: 18, h: 3 },
  { kind: 'mound', x: 2540, z: -1500, r: 20, h: 3.5 },
  { kind: 'kicker', x: 2392, z: -1760, a: E, h: 1.6 },
  { kind: 'kicker', x: 2382, z: -1700, a: E, h: 1.9 },
  { kind: 'kicker', x: 2362, z: -1632, a: E + 0.25, h: 1.6 },
  { kind: 'spine', x: 2490, z: -1730, a: 0.2, len: 60, w: 22, h: 3 },
  { kind: 'moguls', x: 2280, z: -1530, r: 38, h: 0.6, lam: 9 },
];

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 outside the area, 1 well inside (the shapes fade out over the outer fifth) */
export const stompMask = (x, z) => { const e = Math.hypot((x - STOMP.x) / STOMP.rx, (z - STOMP.z) / STOMP.rz); return e >= 1 ? 0 : 1 - smooth(0.8, 1, e); };

function shape(f, x, z) {
  const dx = x - f.x, dz = z - f.z;
  if (f.kind === 'bowl' || f.kind === 'mound') {
    const d = Math.hypot(dx, dz); if (d >= f.r) return 0;
    const c = Math.cos((Math.PI * d) / (2 * f.r)) ** 2;
    return f.kind === 'bowl' ? -f.h * c : f.h * c;
  }
  if (f.kind === 'moguls') {
    const d = Math.hypot(dx, dz); if (d >= f.r) return 0;
    return f.h * (0.5 - 0.5 * Math.cos((2 * Math.PI * dx) / f.lam)) * (0.5 - 0.5 * Math.cos((2 * Math.PI * dz) / f.lam)) * (1 - smooth(f.r * 0.7, f.r, d));
  }
  const s = dx * Math.sin(f.a) + dz * Math.cos(f.a), t = dx * Math.cos(f.a) - dz * Math.sin(f.a);
  if (f.kind === 'kicker') {   // a 12 m ramp up to the lip, then a 5 m back face; 8 m wide with 4 m tapered sides
    if (s < -12 || s > 5 || Math.abs(t) > 8) return 0;
    const side = 1 - smooth(4, 8, Math.abs(t));
    return side * (s <= 0 ? f.h * ((s + 12) / 12) ** 2 : f.h * (1 - smooth(0, 5, s)));
  }
  if (f.kind === 'spine') {    // a long rounded ridge, tapered at both ends
    if (Math.abs(s) > f.len / 2 || Math.abs(t) > f.w / 2) return 0;
    return f.h * Math.cos((Math.PI * t) / f.w) ** 2 * smooth(f.len / 2, f.len / 2 - 14, Math.abs(s));
  }
  return 0;
}
const B = { x0: STOMP.x - STOMP.rx, x1: STOMP.x + STOMP.rx, z0: STOMP.z - STOMP.rz, z1: STOMP.z + STOMP.rz };
/** metres added to the real ground at (x, z) */
export function stompHeight(x, z) {
  if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return 0;
  const m = stompMask(x, z); if (m <= 0) return 0;
  let h = 0; for (const f of STOMP_FEATURES) h += shape(f, x, z);
  return h * m;
}
/** the area's ground: loose sand, except bare rock where the real knobs are steep (`slope`: the summed 1 m height change there) */
export const stompSurface = (x, z, slope) => (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1 || stompMask(x, z) < 0.5 ? null : slope > 0.6 ? 'rock' : 'sand');
