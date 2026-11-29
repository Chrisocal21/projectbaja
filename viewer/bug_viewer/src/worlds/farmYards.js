// Where the farm buildings stand (pure). Every farmstead has a yard at least 126 x 60 m on the side of its land that faces a road
// (else a farm track), so you can always drive in, and the buildings are lined up with that road. Three yard layouts, mirrored at
// random. No names, no owners. PROPOSAL throughout.
import { yardFrame, CANAL } from './landLayout.js';

/** footprint of each building along x (w) and z (d) before turning, in m. FarmScenery.jsx builds them to these sizes */
export const BUILDINGS = {
  house: { w: 12, d: 9 }, barn: { w: 22, d: 13 }, hayshed: { w: 24, d: 11 }, bins: { w: 13, d: 6.4 }, tank: { w: 5, d: 5 },
  tractor: { w: 4.4, d: 2.4 }, stack: { w: 9, d: 3.8 }, trailer: { w: 8, d: 2.6 },
};
// [kind, x, z, quarter turns]: x along the yard's front (the side on the road), z back from it, in m
const LAYOUTS = [
  [['house', 28, 18.5, 0], ['barn', 64, 21.5, 0], ['hayshed', 100, 19.5, 0], ['bins', 52, 45.5, 0], ['tank', 20, 43.5, 0], ['tractor', 76, 40.5, 0], ['stack', 96, 44.5, 0], ['stack', 110, 44.5, 0]],
  [['barn', 32, 23.5, 1], ['house', 102, 18.5, 0], ['hayshed', 66, 45.5, 0], ['bins', 62, 18.5, 0], ['tank', 112, 42.5, 0], ['tractor', 48, 31.5, 1], ['trailer', 90, 36.5, 0], ['stack', 24, 48.5, 0]],
  [['house', 106, 41.5, 0], ['barn', 80, 19.5, 0], ['hayshed', 34, 20.5, 0], ['hayshed', 34, 44.5, 0], ['bins', 62, 42.5, 0], ['tank', 112, 17.5, 0], ['trailer', 82, 39.5, 1], ['tractor', 56, 27.5, 0]],
];

/** the buildings of a farmstead yard (a field of type 'yard') as [{ kind, x, z, ry }] in world metres */
export function yardItems(yard) {
  if (yard?.type !== 'yard') return [];
  const F = yardFrame(yard), layout = LAYOUTS[yard.seed % LAYOUTS.length];
  const items = layout.map(([kind, lx, lz, turns]) => ({ kind, ...F.at(lx, lz), ry: F.turn + turns * Math.PI / 2 }));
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
