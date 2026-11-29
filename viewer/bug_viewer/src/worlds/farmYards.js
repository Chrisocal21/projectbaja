// Where the farm buildings stand (pure). Every farmstead block has a 126 x 64 m yard in its north-west corner, beside the farm
// tracks, so you can always drive in. Three yard layouts, mirrored at random. No names, no owners. PROPOSAL throughout.
import { blockAt, parcelRect, canalNorth, BLOCK, LANE, CANAL } from './farmLayout.js';

/** footprint of each building along x (w) and z (d) before turning, in m. FarmScenery.jsx builds them to these sizes */
export const BUILDINGS = {
  house: { w: 12, d: 9 }, barn: { w: 22, d: 13 }, hayshed: { w: 24, d: 11 }, bins: { w: 13, d: 6.4 }, tank: { w: 5, d: 5 },
  tractor: { w: 4.4, d: 2.4 }, stack: { w: 9, d: 3.8 }, trailer: { w: 8, d: 2.6 },
};
// [kind, x, z, quarter turns] measured from the yard's north-west corner
const LAYOUTS = [
  [['house', 28, 23, 0], ['barn', 64, 26, 0], ['hayshed', 100, 24, 0], ['bins', 52, 50, 0], ['tank', 20, 48, 0], ['tractor', 76, 45, 0], ['stack', 96, 49, 0], ['stack', 110, 49, 0]],
  [['barn', 32, 28, 1], ['house', 102, 23, 0], ['hayshed', 66, 50, 0], ['bins', 62, 23, 0], ['tank', 112, 47, 0], ['tractor', 48, 36, 1], ['trailer', 90, 41, 0], ['stack', 24, 53, 0]],
  [['house', 106, 46, 0], ['barn', 80, 24, 0], ['hayshed', 34, 25, 0], ['hayshed', 34, 49, 0], ['bins', 62, 47, 0], ['tank', 112, 22, 0], ['trailer', 82, 44, 1], ['tractor', 56, 32, 0]],
];

/** the buildings of block (bx, bz) as [{ kind, x, z, ry }] in world metres, or [] when the block has no farmstead */
export function yardItems(bx, bz) {
  const block = blockAt(bx, bz); if (block.kind !== 'farmstead') return [];
  const yard = block.parcels.find(p => p.type === 'yard'), r = parcelRect(yard), layout = LAYOUTS[yard.seed % LAYOUTS.length], flip = (yard.seed >> 3) % 2 === 1;
  const items = layout.map(([kind, lx, lz, turns]) => ({ kind, x: r.x0 + (flip ? r.x1 - r.x0 + 6 - lx : lx), z: r.z0 + lz, ry: turns * Math.PI / 2 }));
  // where a canal runs past the front of the yard, a concrete crossing joins it to the farm track
  if (canalNorth(bz)) items.push({ kind: 'culvert', x: r.x0 + 22, z: bz * BLOCK.d + LANE + CANAL / 2, ry: 0 });
  return items;
}
/** solid circles [[x, z, r], ...] covering one building, along its long side */
export function footprint({ kind, x, z, ry }) {
  const size = BUILDINGS[kind]; if (!size) return [];
  const turned = Math.abs(Math.sin(ry)) > 0.5, w = turned ? size.d : size.w, d = turned ? size.w : size.d;
  const long = Math.max(w, d), r = Math.min(w, d) / 2, n = Math.max(1, Math.ceil(long / (r * 1.4)));
  return Array.from({ length: n }, (_, k) => { const t = n === 1 ? 0 : (k / (n - 1) - 0.5) * (long - 2 * r); return [x + (w >= d ? t : 0), z + (w >= d ? 0 : t), r]; });
}
