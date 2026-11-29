// What the farm ground and a build site DRIVE like (pure): the surface under the wheels matches what you see. Farm tracks and road
// shoulders are firm, worked ground is loose, crops are grassy, and there are no silt or soft-sand traps on farmland. PROPOSAL.
import { farmAt, SHOULDER } from './farmLayout.js';
import { cropState } from './farmCrops.js';

const DRY = ['cutHay', 'stubble', 'residue', 'weedy', 'dormant', 'yellowed', 'golden'];
/** a SURFACES key for farm ground at (x, z) on this day of the year, or null off the farmland */
export function farmSurfaceKey(x, z, day) {
  const f = farmAt(x, z); if (!f) return null;
  if (f.part === 'track' || f.part === 'canal') return 'hardpack';   // canals are painted flat for now, with the same firm crossing everywhere
  if (f.part === 'verge') return f.roadE < SHOULDER ? 'dirt' : 'dryGrass';
  if (f.part === 'bank') return 'dryGrass';
  if (f.part === 'corner') return 'dirt';
  const p = f.parcel;
  if (p.type === 'yard' || p.type === 'orchard') return 'dirt';
  if (p.type === 'pens') return 'looseDirt';
  const s = cropState(p.crop, day + p.shift);
  if (DRY.includes(s.look)) return 'dryGrass';
  return s.cover < 0.15 ? 'looseDirt' : 'grass';
}
/** a build site: a gravel pad inside a rim of graded dirt */
export const siteSurfaceKey = (claim, x, z) => (Math.abs(x - claim.x) < claim.w / 2 - 4 && Math.abs(z - claim.z) < claim.d / 2 - 4 ? 'gravel' : 'dirt');
