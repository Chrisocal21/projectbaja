// The live farmland (PROPOSAL throughout; real-world farming, not lore). worlds/landLayout.js lays it out from the county's roads,
// creeks and built places (worlds/cover.js hands over the maker, so it is worked out the first time anything asks); this file
// answers what is where. Tests hand in their own layout with setLand().
import { landAt, landNear, TRACK, CANAL, BANK, VERGE, SHOULDER } from './landLayout.js';
import { ROTATIONS } from './farmCrops.js';

export { TRACK, CANAL, BANK, VERGE, SHOULDER };
let LAND = null, maker = null;
/** fn() -> a layout (landLayout.js buildLand); the layout is made the first time it is needed */
export function setLandMaker(fn) { maker = fn; LAND = null; }
export function setLand(L) { LAND = L; }
export const land = () => LAND ?? (maker ? (LAND = maker()) : null);

/** what is at (x, z) on the farmland, or null off it (landLayout.js landAt) */
export const farmAt = (x, z) => { const L = land(); return L ? landAt(L, x, z) : null; };
/** is (x, z) farmland: a field, a farm track or canal, or a road's verge among the fields */
export const onFarmland = (x, z) => !!farmAt(x, z);
/** farmland within r m of (x, z) */
export const farmNear = (x, z, r = 6) => { const L = land(); return !!L && landNear(L, x, z, r); };
/** the pieces of farmland (land between farm tracks) whose middle is within reach of (x, z), nearest first: [{ piece, dist }] */
export function piecesNear(x, z, reach) {
  const L = land(); if (!L) return [];
  const T = L.tile, out = [], seen = new Set();
  for (let tx = Math.floor((x - reach) / T); tx <= Math.floor((x + reach) / T); tx++) for (let tz = Math.floor((z - reach) / T); tz <= Math.floor((z + reach) / T); tz++) {
    for (const pc of L.tiles.get(tx * 65536 + tz) || []) {
      if (seen.has(pc)) continue; seen.add(pc);
      const dist = Math.hypot(pc.x - x, pc.z - z); if (dist < reach) out.push({ piece: pc, dist });
    }
  }
  return out.sort((a, b) => a.dist - b.dist);
}
export const ROTATION_IDS = Object.keys(ROTATIONS);
