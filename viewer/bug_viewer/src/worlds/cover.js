// Ground cover on the live map: binds the pure rules in groundCover.js to the county (heights, surfaces, roads, built places).
// Used by the terrain colours (County.jsx), the grass layer and windbreak trees (Flora.jsx) and the desert scatter (it stays out of the fields).
import { REAL } from './world.js';
import { border } from './border.js';
import { height, surface, onCore, SITES, biomeMasks, washAt, setGroundOverride } from './county.js';
import { setPivotBlocker } from './farmLayout.js';
import { farmSurfaceKey, siteSurfaceKey } from './farmSurface.js';
import { roadIndex } from './roadLines.js';
import { SHOULDER } from './farmRoads.js';
import { claimAt } from './landClaims.js';
import { savedClaims } from '../game/claims.js';
import { makeValley, coverFrom, windbreaks, EMPTY, smooth } from './groundCover.js';
import { farmDay } from '../game/farmDate.js';

const VALLEY = REAL && border() ? makeValley(border().meta) : null;
const G = SITES.garage;
/** Walt's yard: the property and the customer lot in front of it (the garage faces +z), with a dirt margin. PROPOSAL size. */
const YARD = { x0: G.x - 42, x1: G.x + 42, z0: G.z - 36, z1: G.z + 60 };
/** metres from (x, z) out to the edge of Walt's yard (negative inside) */
export function yardOut(x, z) {
  const dx = Math.max(YARD.x0 - x, x - YARD.x1), dz = Math.max(YARD.z0 - z, z - YARD.z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

/** 0..1: how much of (x, z) is farmland. Built and wild places of the home county keep their own ground, and the garage keeps a
 *  square dirt yard: the fields come right up to it (PROPOSAL: a roadside garage among the fields, not a round clearing). */
export function valleyAt(x, z) {
  if (!VALLEY) return 0;
  let v = VALLEY(x, z); if (!v) return 0;
  const m = biomeMasks(x, z);
  v *= 1 - Math.min(1, Math.max(m.town, m.pg, m.lake, m.canyon, m.dunes, m.bio) * 1.6);
  v *= smooth(0, 10, yardOut(x, z));
  return v > 0.02 ? v : 0;
}

/** the built places' own ground: nothing grows on the pads, the customer lot or the garage yard's middle */
export function builtAt(x, z) {
  if (Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r * (s.id === 'garage' ? 0.45 : 1))) return true;
  const dx = x - G.x, dz = z - G.z; return Math.abs(dx) < 19 && dz > -8 && dz < 46;   // the customer lot stays bare (garage faces +z)
}

if (VALLEY) {
  setPivotBlocker(c => roadIndex().edgeDistance(c.x, c.z, c.r + 12) < c.r + 10);
}
/** is (x, z) on a road or its dirt shoulder? */
export const onShoulder = (x, z, extra = 0) => roadIndex().edgeDistance(x, z, SHOULDER + extra + 1) < SHOULDER + extra;
setGroundOverride((x, z) => {
  const claim = claimAt(savedClaims(), x, z); if (claim) return siteSurfaceKey(claim, x, z);
  if (valleyAt(x, z) < 0.6 || builtAt(x, z)) return null;
  return onShoulder(x, z) ? 'dirt' : farmSurfaceKey(x, z, farmDay());
});

const slopeAt = (x, z) => (Math.abs(height(x + 2, z) - height(x - 2, z)) + Math.abs(height(x, z + 2) - height(x, z - 2))) / 4;
/** 0..1: beside a road (its ditch), from a few samples either side */
function shoulderAt(x, z) {
  for (const [d, w] of [[4.5, 1], [8, 0.55]]) if (onCore(x + d, z) || onCore(x - d, z) || onCore(x, z + d) || onCore(x, z - d)) return w;
  return 0;
}

/** full cover at (x, z) for the grass layer. tree = 0..1 shade of a nearby tree (the caller knows the trees). */
export function coverAt(x, z, tree = 0) {
  if (onCore(x, z) || builtAt(x, z) || claimAt(savedClaims(), x, z) || (valleyAt(x, z) > 0.5 && onShoulder(x, z, -2))) return EMPTY;
  const yo = yardOut(x, z);
  return coverFrom(x, z, { day: farmDay(), coastal: REAL ? border()?.coastalGrowth(x,z) : undefined, surface: surface(x, z).key, slope: slopeAt(x, z), valley: valleyAt(x, z), wash: washAt(x, z), shoulder: shoulderAt(x, z), tree, yard: yo < 20 ? smooth(20, -10, yo) : 0 });
}
/** 0..1: how much of this spot the ground shader paints as farmland (terrain tiles: County.jsx). Slopes and built places stay as they are */
export function farmGround(x, z, slope) {
  const v = valleyAt(x, z);
  return v && !builtAt(x, z) ? v * (1 - smooth(0.18, 0.45, slope)) : 0;
}
/** cheap cover for the terrain colours (no road-ditch samples): the caller already has the surface, slope and core flag */
export function coverLite(x, z, sfKey, slope, core) {
  if (core || valleyAt(x, z) > 0.5) return EMPTY;   // farmland is painted by the ground shader (farmTexture.js)
  return coverFrom(x, z, { coastal: REAL ? border()?.coastalGrowth(x,z) : undefined, surface: sfKey, slope, valley: valleyAt(x, z), wash: sfKey === 'scrub' || sfKey === 'dirt' ? washAt(x, z) : 0 });
}

const clearForTree = (x, z) => !onShoulder(x, z, 2) && !onCore(x, z) && !onCore(x + 4, z) && !onCore(x - 4, z) && !onCore(x, z + 4) && !onCore(x, z - 4) && !builtAt(x, z) && !Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + 8);
let WB = null;
/** windbreak trees along field edges: [[x, z, scale, ry, type], ...] (worked out once) */
export const valleyTrees = () => (WB ??= VALLEY ? windbreaks(Object.assign((x, z) => valleyAt(x, z), { bounds: VALLEY.bounds }), clearForTree).map(t => (t.push(height(t[0], t[1])), t)) : []);
