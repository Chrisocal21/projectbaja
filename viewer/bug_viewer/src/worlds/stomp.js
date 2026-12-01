// PG3 (PROPOSAL, Nov 30; Chris: "buggy stomping grounds ... using the hills and flats", "what Glamis is to dunes"): an open free-ride area east
// of the Proving Grounds, no fixed line. It takes in the real escarpment where the PG flat (39 m) drops to the lower flat (24 m) and the rocky
// knobs at its north edge, and adds a sand bowl, sand hills, kickers off the escarpment edge, a spine and a mogul field, all in loose sand.
// Everything is a height added to the real ground (county.js realBase), so the car, the terrain mesh and the walkers agree on it.
// Heading convention is the game's: angle 0 faces +z, positive turns toward +x.
import { REAL } from './world.js';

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

// "Then the map" (PROPOSAL, Nov 30; docs/WORLD_PLAN.md): more stomping grounds round the real map, to find while exploring. The sites came
// from a search of the whole map (every 400 m): a 220 m circle of open desert with no road, water, farmland, town, built place, roadside
// jump or tree in it, 3 to 40 m of relief, gentle on average (no slope over 0.5), little bare rock, and a road 40 to 600 m from its edge.
// The best of each 4 km were kept (sandy ground and nearness to Walt's scored higher). sign: where a board stands, about 14 m off the nearest
// road, facing it. The shapes are made from the seed (stompFeatures), so a site keeps its layout from one load to the next.
export const MAP_STOMPS = [
  { id: 'sg1', x: 8800, z: 5800, seed: 1, sign: [8557, 5748] },
  { id: 'sg2', x: -2800, z: -5800, seed: 2, sign: [-2702, -6167] },
  { id: 'sg3', x: -2000, z: 3000, seed: 3, sign: [-1812, 2422] },
  { id: 'sg4', x: 8400, z: -5800, seed: 4, sign: [8913, -6133] },
  { id: 'sg5', x: 9600, z: 1800, seed: 5, sign: [9982, 1840] },
  { id: 'sg6', x: 2000, z: -5800, seed: 6, sign: [2036, -5105] },
  { id: 'sg7', x: 11600, z: -1800, seed: 7, sign: [11723, -2260] },
  { id: 'sg8', x: -5600, z: -1400, seed: 8, sign: [-5940, -1309] },
];
export const MAP_R = 200;
const rng = seed => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** how far a shape reaches from its centre (a kicker's reach includes 25 m of clear landing past its lip) */
const reach = f => (f.kind === 'kicker' ? 30 : f.kind === 'spine' ? f.len / 2 : f.r);
/**
 * One site's shapes, from its seed (PROPOSAL mix, the same kit as the Proving Grounds' area): a sand bowl, three or four sand hills,
 * three kickers, a spine and a mogul field, set at random inside the inner 72% of the circle and 12 m clear of each other.
 */
export function stompFeatures({ x, z, seed }, r = MAP_R) {
  const rnd = rng(seed), out = [], R = r * 0.72;
  const want = [
    { kind: 'bowl', r: 22 + rnd() * 6, h: 4 + rnd() },
    ...Array.from({ length: 3 + Math.round(rnd()) }, () => ({ kind: 'mound', r: 16 + rnd() * 10, h: 3 + rnd() * 2.5 })),
    ...Array.from({ length: 3 }, () => ({ kind: 'kicker', a: rnd() * Math.PI * 2, h: 1.4 + rnd() * 0.5 })),
    { kind: 'spine', a: rnd() * Math.PI, len: 50 + rnd() * 10, w: 22, h: 3 },
    { kind: 'moguls', r: 32 + rnd() * 6, h: 0.6, lam: 9 },
  ];
  for (const f of want) for (let k = 0; k < 500; k++) {
    const d = R * Math.sqrt(rnd()), t = rnd() * Math.PI * 2, c = { ...f, x: Math.round(x + Math.sin(t) * d), z: Math.round(z + Math.cos(t) * d) };
    if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) > reach(o) + reach(c) + 12)) { out.push(c); break; }
  }
  return out;
}
/** every stomping ground: the Proving Grounds' own (PG3), then the ones round the map (real map only: ?classicmap keeps its scenery) */
const withBox = a => ({ ...a, box: { x0: a.x - a.rx, x1: a.x + a.rx, z0: a.z - a.rz, z1: a.z + a.rz } });
/** the areas round the map, with their shapes (built everywhere, so the tests check them; only the real map uses them) */
export const MAP_AREAS = MAP_STOMPS.map(a => withBox({ ...a, rx: MAP_R, rz: MAP_R, features: stompFeatures(a) }));
export const STOMP_AREAS = [withBox({ id: 'pg', x: STOMP.x, z: STOMP.z, rx: STOMP.rx, rz: STOMP.rz, features: STOMP_FEATURES }), ...(REAL ? MAP_AREAS : [])];
const areaAt = (x, z) => STOMP_AREAS.find(a => x >= a.box.x0 && x <= a.box.x1 && z >= a.box.z0 && z <= a.box.z1) || null;
/** 0 outside area `a`, 1 well inside it */
export const areaMask = (a, x, z) => { const e = Math.hypot((x - a.x) / a.rx, (z - a.z) / a.rz); return e >= 1 ? 0 : 1 - smooth(0.8, 1, e); };
const maskOf = areaMask;
/** 0 outside every area, 1 well inside one (the shapes fade out over the outer fifth) */
export const stompMask = (x, z) => { const a = areaAt(x, z); return a ? maskOf(a, x, z) : 0; };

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
/** metres area `a` adds to the ground at (x, z) */
export function areaHeight(a, x, z) {
  const m = maskOf(a, x, z); if (m <= 0) return 0;
  let h = 0; for (const f of a.features) h += shape(f, x, z);
  return h * m;
}
/** metres added to the real ground at (x, z) */
export function stompHeight(x, z) { const a = areaAt(x, z); return a ? areaHeight(a, x, z) : 0; }
/** an area's ground: loose sand, except bare rock where the real ground is steep (`slope`: the summed 1 m height change there) */
export const stompSurface = (x, z, slope) => { const a = areaAt(x, z); return !a || maskOf(a, x, z) < 0.5 ? null : slope > 0.6 ? 'rock' : 'sand'; };
