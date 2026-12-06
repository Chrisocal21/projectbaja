// Ground cover on the live map: binds the pure rules in groundCover.js to the county (heights, surfaces, roads, built places).
// Used by the terrain colours (County.jsx), the grass layer and windbreak trees (Flora.jsx) and the desert scatter (it stays out of the fields).
import { REAL } from './world.js';
import { border } from './border.js';
import { height, surface, onCore, SITES, biomeMasks, washAt, setGroundOverride, wildCreeks, junctions } from './county.js';
import { setLandMaker, land, farmAt, farmNear } from './farmLayout.js';
import { buildLand } from './landLayout.js';
import { farmSurfaceKey, siteSurfaceKey } from './farmSurface.js';
import { roadIndex } from './roadLines.js';
import { SHOULDER } from './farmRoads.js';
import { claimAt } from './landClaims.js';
import { savedClaims } from '../game/claims.js';
import { makeValley, coverFrom, windbreaks, EMPTY, smooth } from './groundCover.js';
import { farmDay } from '../game/farmDate.js';
import { townPlan, inTown, TOWN_BOX, WATER_TOWER } from './elCentro.js';
import { EC_SPINE } from './county.js';
import { stadiumSurface } from './stadium.js';   // PG4: the arena floor is kept bare
import { yardDressing } from './waltsYard.js';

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

// The farmland is laid out from the roads (worlds/landLayout.js), the first time anything asks: every road, track and drive, the
// creeks with their banks and trees, Walt's yard, the game's own places and the roadside stops come first; the fields fill the rest.
export const landStats = {};
if (VALLEY) setLandMaker(() => {
  const b = VALLEY.bounds, inside = l => l.pts.some(q => q.x > b.x0 - 50 && q.x < b.x1 + 50 && q.z > b.z0 - 50 && q.z < b.z1 + 50);
  const roads = roadIndex().lines.filter(inside).map(l => ({ pts: l.pts, half: l.half }));
  const wet = wildCreeks().map(c => ({ pts: c.pts.map(q => ({ x: q[0], z: q[1] })), half: c.hw * 2.4 + 4 })).filter(inside);
  const sites = [YARD, TOWN_BOX, { x: WATER_TOWER.x, z: WATER_TOWER.z, r: 14 }, ...Object.values(SITES).filter(s => s.id !== 'garage').map(s => ({ x: s.x, z: s.z, r: s.r + 10 })), ...(junctions()?.roadside?.sites || []).map(s => ({ x: s.x, z: s.z, r: 34 }))];
  const quiet = Object.values(SITES).map(s => ({ x: s.x, z: s.z, r: s.r + 130 + 70 }));   // FarmScenery.jsx keeps farm buildings 130 m off them
  const L = buildLand({ bounds: b, valley: valleyAt, roads, wet, sites, quiet, water: (x, z) => border().waterAt(x, z) != null || (border().lakeAt?.(x, z) || 0) > 0.15 });   // fields stop ~25 m short of the Salton Sea: a beach
  Object.assign(landStats, { ms: L.ms, cells: L.nx * L.nz, blocks: L.blocks.length, pieces: L.pieces.length, fields: L.parcels.length, turned: L.blocks.filter(B => B.deg).length });
  return L;
});
/** is (x, z) on a road or its dirt shoulder? */
export const onShoulder = (x, z, extra = 0) => roadIndex().edgeDistance(x, z, SHOULDER + extra + 1) < SHOULDER + extra;
const vnoise = (x, z) => {   // smooth value noise 0..1 (cell 1)
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
  return (h(ix, iz) * (1 - u) + h(ix + 1, iz) * u) * (1 - w) + (h(ix, iz + 1) * (1 - u) + h(ix + 1, iz + 1) * u) * w;
};
/** World plan D: Walt's yard is packed dirt, going weedy in a ragged band along the fence (it was a circle of dirt on a square of sand) */
export function yardGround(x, z) {
  const d = -yardOut(x, z); if (d < 0) return null;
  return d < 3.5 + 5 * vnoise(x / 9, z / 9) ? 'scrub' : 'dirt';
}
/** ?realmap: El Centro's own ground (sidewalks, shop lots, driveways, lawns: worlds/elCentro.js), or null outside it */
const townGround = REAL ? (x, z) => (inTown(x, z) ? townPlan(EC_SPINE).ground(x, z) : null) : () => null;
setGroundOverride((x, z) => {
  const claim = claimAt(savedClaims(), x, z); if (claim) return siteSurfaceKey(claim, x, z);
  const tg = townGround(x, z); if (tg) return tg;
  if (builtAt(x, z)) return null;
  if (REAL) { const yk = yardGround(x, z); if (yk) return yk; }
  return farmSurfaceKey(x, z, farmDay());   // null off the farmland
});

const slopeAt = (x, z) => (Math.abs(height(x + 2, z) - height(x - 2, z)) + Math.abs(height(x, z + 2) - height(x, z - 2))) / 4;
/** 0..1: beside a road (its ditch), from a few samples either side */
function shoulderAt(x, z) {
  for (const [d, w] of [[4.5, 1], [8, 0.55]]) if (onCore(x + d, z) || onCore(x - d, z) || onCore(x, z + d) || onCore(x, z - d)) return w;
  return 0;
}

/** full cover at (x, z) for the grass layer. tree = 0..1 shade of a nearby tree (the caller knows the trees). */
export function coverAt(x, z, tree = 0) {
  const farm = farmAt(x, z);
  if ((REAL && inTown(x, z)) || onCore(x, z) || stadiumSurface(x, z) || builtAt(x, z) || claimAt(savedClaims(), x, z) || (farm && onShoulder(x, z, -2))) return EMPTY;
  const yo = yardOut(x, z);
  return coverFrom(x, z, { day: farmDay(), coastal: REAL ? border()?.coastalGrowth(x,z) : undefined, surface: surface(x, z).key, slope: slopeAt(x, z), valley: farm ? 1 : 0, wash: washAt(x, z), shoulder: shoulderAt(x, z), tree, yard: yo < 20 ? smooth(20, -10, yo) : 0 });
}
/** 0..1: whether the ground shader may paint farmland here (terrain tiles: County.jsx, per vertex; the shader finds the field's own
 *  straight edge per pixel). Slopes and built places stay as they are */
export function farmGround(x, z, slope) {
  return !builtAt(x, z) && farmNear(x, z, 6) ? 1 - smooth(0.18, 0.45, slope) : 0;
}
/** cheap cover for the terrain colours (no road-ditch samples): the caller already has the surface, slope and core flag */
export function coverLite(x, z, sfKey, slope, core) {
  if (core || farmAt(x, z)) return EMPTY;   // farmland is painted by the ground shader (farmShader.js)
  return coverFrom(x, z, { coastal: REAL ? border()?.coastalGrowth(x,z) : undefined, surface: sfKey, slope, valley: 0, wash: sfKey === 'scrub' || sfKey === 'dirt' ? washAt(x, z) : 0 });
}

/** a tree in Walt's yard: off the roads, the driveway and the customer lot (the property itself is kept clear by waltsYard.js) */
const clearForYardTree = (x, z) => !onShoulder(x, z, 2) && !onCore(x, z) && !builtAt(x, z);
const clearForTree = (x, z) => !onShoulder(x, z, 2) && !onCore(x, z) && !onCore(x + 4, z) && !onCore(x - 4, z) && !onCore(x, z + 4) && !onCore(x, z - 4) && !builtAt(x, z) && !Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + 8);
let WB = null, YD = null;
/** the property (the build grid, game/home.js onProperty): no trees on it */
const PROP = { x0: G.x - 30, x1: G.x + 30, z0: G.z - 23, z1: G.z + 39 };
/** World plan D: Walt's yard's fence, gates, windbreak and shade trees (worlds/waltsYard.js), worked out once; null off the real map */
export const waltsYard = () => (YD ??= VALLEY ? yardDressing(YARD, PROP, roadIndex().lines.filter(l => l.pts.some(q => yardOut(q.x, q.z) < 30)), clearForYardTree) : null);
/** windbreak trees along field edges and round Walt's yard: [[x, z, scale, ry, type, y], ...] (worked out once); Walt's own carry `walts: true` */
export const valleyTrees = () => (WB ??= VALLEY ? [...windbreaks(land(), clearForTree), ...waltsYard().trees.map(t => Object.assign([...t], { walts: true }))].map(t => (t.push(height(t[0], t[1])), t)) : []);
