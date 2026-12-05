// Where the farm buildings stand (pure). Every farmstead has a yard at least 126 x 60 m on the side of its land that faces a road
// (else a farm track), so you can always drive in, and the buildings are lined up with that road. Three yard layouts, mirrored at
// random. No names, no owners. PROPOSAL throughout.
import { yardFrame, CANAL } from './landLayout.js';

/** footprint of each building along x (w) and z (d) before turning, in m. FarmScenery.jsx builds them to these sizes */
export const BUILDINGS = {
  house: { w: 12, d: 9 }, barn: { w: 22, d: 13 }, hayshed: { w: 24, d: 11 }, bins: { w: 13, d: 6.4 }, tank: { w: 5, d: 5 },
  tractor: { w: 4.4, d: 2.4 }, stack: { w: 9, d: 3.8 }, trailer: { w: 8, d: 2.6 }, pickup: { w: 5.4, d: 2.1 }, packing: { w: 84, d: 30 }, reefer: { w: 16, d: 2.6 }, haystack: { w: 30, d: 7 }, polebarn: { w: 42, d: 16 }, flatbed: { w: 14, d: 2.6 }, pickupRed: { w: 5.4, d: 2.1 }, car: { w: 4.8, d: 1.9 },
};
// [kind, x, z, quarter turns]: x along the yard's front (the side on the road), z back from it, in m
const LAYOUTS = [
  [['house', 28, 18.5, 0], ['barn', 64, 21.5, 0], ['hayshed', 100, 19.5, 0], ['bins', 52, 45.5, 0], ['tank', 20, 43.5, 0], ['tractor', 76, 40.5, 0], ['stack', 96, 44.5, 0], ['stack', 110, 44.5, 0]],
  [['barn', 32, 23.5, 1], ['house', 102, 18.5, 0], ['hayshed', 66, 45.5, 0], ['bins', 62, 18.5, 0], ['tank', 112, 42.5, 0], ['tractor', 48, 31.5, 1], ['trailer', 90, 36.5, 0], ['stack', 24, 48.5, 0]],
  [['house', 106, 41.5, 0], ['barn', 80, 19.5, 0], ['hayshed', 34, 20.5, 0], ['hayshed', 34, 44.5, 0], ['bins', 62, 42.5, 0], ['tank', 112, 17.5, 0], ['trailer', 82, 39.5, 1], ['tractor', 56, 27.5, 0]],
];

// World plan E, signs of life (PROPOSAL, Nov 30): someone lives here. A mailbox by the way in, one or two everyday vehicles parked by
// the house ([kind, x, z, quarter turns] in the same yard frame, one set per layout), and the house lit after dark in most yards.
const PARKED = [
  [['pickup', 41, 16, 1], ['car', 45.5, 16, 1]],
  [['pickup', 88, 16, 1], ['car', 84, 16, 1]],
  [['pickup', 95, 40, 1], ['car', 106, 32, 0]],
];
const MAILBOX = [16, 2.5];

// World plan F1, landmarks (PROPOSAL, Dec 4): not every yard is a home. Imperial Valley's produce goes through packing sheds (a long
// open shed on a loading dock, a cold room at one end, refrigerated trailers backed up to the dock) and its hay through hay yards
// (long stacks of big bales, a pole barn, a flatbed being loaded). Yards near El Centro that face a road can be packing sheds; a few
// others anywhere are hay yards. Same yard, same ground: only what stands on it changes, so the fields don't move.
export const WORK = {
  packing: [['packing', 63, 36, 0], ['reefer', 34, 11, 1], ['reefer', 47, 11, 1], ['reefer', 84, 11, 1], ['crates', 100, 8, 0], ['crates', 104, 8, 0], ['pickup', 116, 30, 1]],
  hay: [['polebarn', 35, 40, 0], ['haystack', 88, 14, 0], ['haystack', 88, 26, 0], ['haystack', 88, 38, 0], ['haystack', 88, 50, 0], ['flatbed', 38, 14, 0], ['tractor', 60, 20, 1], ['pickup', 18, 14, 1]],
};
export const EL_CENTRO = { x: -49, z: 699 };

/** what a farmstead yard is used for: 'farm' (a home), 'packing' or 'hay' */
export function yardUse(yard) {
  const c = yardFrame(yard).at(63, 30), k = yard.seed % 7;
  if (k === 3) return 'hay';
  return yard.piece.road[yard.front] && Math.hypot(c.x - EL_CENTRO.x, c.z - EL_CENTRO.z) < 2600 && k < 3 ? 'packing' : 'farm';
}

/** the buildings of a farmstead yard (a field of type 'yard') as [{ kind, x, z, ry }] in world metres */
export function yardItems(yard) {
  if (yard?.type !== 'yard') return [];
  const F = yardFrame(yard), use = yardUse(yard);
  if (use !== 'farm') return WORK[use].map(([kind, lx, lz, turns]) => ({ kind, ...F.at(lx, lz), ry: F.turn + turns * Math.PI / 2 })).concat(yard.piece.canal[yard.front] ? [{ kind: 'culvert', ...F.at(22, -CANAL / 2), ry: F.turn }] : []);
  const layout = LAYOUTS[yard.seed % LAYOUTS.length];
  const items = layout.map(([kind, lx, lz, turns]) => ({ kind, ...F.at(lx, lz), ry: F.turn + turns * Math.PI / 2 }));
  const life = Math.floor(yard.seed / LAYOUTS.length) % 4;   // 0: the white pickup, 1: the red one, 2: pickup and car, 3: car only
  const [truck, car] = PARKED[yard.seed % LAYOUTS.length], parked = life === 2 ? [truck, car] : life === 3 ? [car] : [[life ? 'pickupRed' : 'pickup', ...truck.slice(1)]];
  for (const [kind, lx, lz, turns] of parked) items.push({ kind, ...F.at(lx, lz), ry: F.turn + turns * Math.PI / 2 });
  items.push({ kind: 'mailbox', ...F.at(...MAILBOX), ry: F.turn });
  for (const it of items) if (it.kind === 'house') it.lit = yard.seed % 5 !== 4;   // most houses have someone home after dark
  // where a canal runs along the front of the yard, a concrete crossing joins it to the farm track
  if (yard.piece.canal[yard.front]) items.push({ kind: 'culvert', ...F.at(22, -CANAL / 2), ry: F.turn });
  return items;
}
/** solid circles [[x, z, r], ...] covering one building, along its long side */
export function footprint({ kind, x, z, ry }) {
  const size = BUILDINGS[kind]; if (!size) return [];
  const long = Math.max(size.w, size.d), r = Math.min(size.w, size.d) / 2, n = Math.max(1, Math.ceil(long / (r * 1.4)));
  const ax = size.w >= size.d ? Math.cos(ry) : Math.sin(ry), az = size.w >= size.d ? -Math.sin(ry) : Math.cos(ry);   // the long side, turned (three.js rotation.y)
  return Array.from({ length: n }, (_, k) => { const t = n === 1 ? 0 : (k / (n - 1) - 0.5) * (long - 2 * r); return [x + ax * t, z + az * t, r]; });
}
