// What grows on the ground, and where (pure, deterministic). PROPOSAL look and numbers throughout.
// Real geography, not lore: Walt's Garage sits in the Imperial Valley, which (with the Mexicali Valley south of the border) is
// irrigated farmland laid out on a north-south grid: alfalfa, hay, plowed and fallow fields, weedy ditch banks and windbreak
// tree rows. Round it the desert is bare between clumps of bunchgrass, greener only where water gathers (washes, road ditches,
// the shade of trees). Models: public/models/ENV_Grass.glb (assets/pipeline/export_grass.py, from Chris's grass pack).
import { projectPlace } from '../game/realPlaces.js';
import { farmAt } from './farmLayout.js';
import { TRACK, CANAL, BANK, SPACING, landAt, frameToWorld, hash as landHash } from './landLayout.js';
import { cropState, START_DAY } from './farmCrops.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function hash(ix, iz, k) { let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** smooth value noise 0..1 with features about `scale` metres across */
export function vnoise(x, z, scale, seed) {
  const fx = x / scale, fz = z / scale, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
  const sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed), c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}

// ---------------- the irrigated valley ----------------
/** Rough outline of the irrigated land of the Imperial and Mexicali valleys, [lat, lon], clockwise from the north-west.
 *  Hand-traced from the towns that sit in it (Westmorland, Niland, Holtville, Calexico, Mexicali) and the Salton Sea, the
 *  sand hills to the east, the Colorado River and the Sierra Cucapah: APPROXIMATE, not survey data. */
export const VALLEY_LATLON = [
  [33.12, -115.76], [33.15, -115.62], [33.22, -115.56], [33.30, -115.50], [33.27, -115.42], [33.10, -115.33], [32.90, -115.27], [32.72, -115.25],
  [32.70, -115.05], [32.55, -114.85], [32.35, -114.88], [32.20, -115.05], [32.25, -115.25], [32.45, -115.40], [32.60, -115.52], [32.68, -115.62],
  [32.80, -115.76], [32.98, -115.78],
];
export const VALLEY_FEATHER = 140;   // metres over which the farmland fades into the desert at the valley's edge
/** valley(x, z) -> 0..1 (1 well inside the farmland), from the border map's meta (projection) */
export function makeValley(meta, outline = VALLEY_LATLON) {
  const P = outline.map(([la, lo]) => projectPlace(la, lo, meta)), n = P.length;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const at = (x, z) => {
    if (x < x0 || x > x1 || z < z0 || z > z1) return 0;
    let inside = false, d2 = Infinity;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = P[i], b = P[j];
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
      const ex = b.x - a.x, ez = b.z - a.z, t = clamp01(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)), dx = x - a.x - ex * t, dz = z - a.z - ez * t;
      d2 = Math.min(d2, dx * dx + dz * dz);
    }
    return inside ? smooth(0, 1, Math.sqrt(d2) / VALLEY_FEATHER) : 0;
  };
  at.bounds = { x0, x1, z0, z1 };
  return at;
}

// ---------------- fields ----------------
// The layout (blocks lined up with their roads, tracks, canals, fields) is landLayout.js; what grows on a given day is farmCrops.js.
/** the farm ground at (x, z), or null off the farmland: its field (none on a road's verge), the part of it (field / bank / track /
 *  canal / verge / corner), the crop, and which way the rows run (along the frame's u or v) */
export function fieldAt(x, z) {
  const f = farmAt(x, z); if (!f) return null;
  return { ...f, id: f.parcel?.id ?? 0, crop: f.parcel?.crop ?? null, rowsAlongU: !!f.parcel?.rowsAlongU };
}
/** what the parcel's crop looks like on this day of the year */
export const fieldState = (parcel, day = START_DAY) => cropState(parcel.crop, day + parcel.shift);

// ---------------- cover ----------------
const BASE = {   // [dry, green] per surface: what grows on open ground with no extra water
  scrub: [0.32, 0.02], dirt: [0.18, 0.01], hardpack: [0.08, 0], looseDirt: [0.12, 0], redDirt: [0.12, 0], clay: [0.1, 0], gravel: [0.04, 0],
  grass: [0.15, 0.6], meadow: [0.2, 0.55], dryGrass: [0.6, 0.1], forestFloor: [0.1, 0.25], mud: [0.05, 0.2], sand: [0.05, 0], silt: [0.02, 0], softSand: [0.02, 0],
};
export const EMPTY = Object.freeze({ dry: 0, green: 0, crop: null, state: null, edge: false, valley: 0 });
/** how much dry and green growth a spot gets. env: { surface, slope, valley 0..1, wash 0..1, shoulder 0..1 (beside a road), tree 0..1 (in a tree's shade), yard 0..1 (round a building), excluded } */
export function coverFrom(x, z, e) {
  const base = BASE[e.surface];
  if (e.excluded || !base) return EMPTY;
  let [dry, green] = base;
  const water = Math.max(e.wash || 0, (e.shoulder || 0) * 0.6, e.tree || 0);   // where rain and runoff collect
  green += water * 0.45; dry += (e.wash || 0) * 0.2 + (e.shoulder || 0) * 0.45 + (e.yard || 0) * 0.4; green += (e.yard || 0) * 0.08;
  if (e.coastal != null && ['scrub','dirt','hardpack','redDirt','looseDirt'].includes(e.surface)) {
    green = green * (0.16 + 0.94 * e.coastal) + 0.20 * e.coastal;
    dry *= 0.68 + 0.32 * e.coastal;
  }
  let crop = null, edge = false, state = null;
  const v = e.valley || 0;
  if (v > 0) {
    const f = fieldAt(x, z);
    let d = 0.04, g = 0;   // farm tracks, canals, yards and pens are bare
    if (!f) { d = dry; g = green; }
    else if (f.part === 'bank' || f.part === 'verge' || f.part === 'corner') { edge = f.part !== 'corner'; d = f.part === 'corner' ? 0.4 : 0.55; g = f.part === 'corner' ? 0.04 : 0.45; }   // banks and road verges: weeds and tall grass
    else if (f.part === 'field' && f.crop) {
      const s = fieldState(f.parcel, e.day), dead = ['cutHay', 'stubble', 'residue', 'weedy', 'dormant', 'yellowed', 'golden'].includes(s.look);
      g = dead ? s.cover * 0.1 : s.cover * 0.95; d = dead ? s.cover * 0.55 : 0.02;
      if (v > 0.5 && s.clump) { crop = f.crop; state = s; }
    }
    dry = lerp(dry, d, v); green = lerp(green, g, v);
  }
  const flat = 1 - smooth(0.18, 0.45, e.slope || 0);   // little holds on a steep slope
  return { dry: clamp01(dry * flat), green: clamp01(green * flat), crop, state, edge, valley: v };
}

// ---------------- clumps (the grass layer drawn round you) ----------------
export const CLUMP_CELL = 1.6;
const DESERT_DRY = ['G_DRY_TALL', 'G_DRY_LOW', 'G_DRY_LOW', 'G_DRY_MAT'], WET_GREEN = ['G_GREEN_1', 'G_GREEN_2', 'G_WEED'];
/** per kind of plant: [share of cells with a clump, models, tints] */
// Chris (Nov 29): "get rid of these in most places". Low crops (sprouts, leafy rows, young grain blades, dead fields) are drawn by the
// ground's own crop rows and get no clumps; only tall crops and ripe grain stand up, at half the old share.
const CROP_CLUMPS = {
  sprout: [0, ['G_WEED'], ['#cfe39a', '#bcd886']],
  leaf: [0, ['G_GREEN_3', 'G_GREEN_3', 'G_GREEN_2'], ['#d2e0a0', '#c4d692', '#dfe8b0']],
  blade: [0, ['G_GREEN_2', 'G_GREEN_1'], ['#cbdc94', '#e0e6a8']],
  tall: [0.38, ['G_GREEN_1', 'G_GREEN_2'], ['#d6dc8c', '#c8d684']],
  grain: [0.38, ['G_DRY_TALL', 'G_DRY_LOW'], ['#ffe9a0', '#f4d884']],
  dry: [0, ['G_DRY_MAT', 'G_DRY_LOW'], ['#f4e8c0', '#ffffff']],
};
/** share of the open-ground clumps kept away from ditch banks and road verges (those keep all theirs) */
const WILD_KEEP = 0.42;
/** the clump growing in one cell, or null. cover(x, z) -> coverFrom result. Deterministic: the same clump always grows in the same place. */
export function clumpAt(ix, iz, cover) {
  const x = (ix + 0.1 + 0.8 * hash(ix, iz, 11)) * CLUMP_CELL, z = (iz + 0.1 + 0.8 * hash(ix, iz, 12)) * CLUMP_CELL;
  const cv = cover(x, z); if (!cv || (!cv.dry && !cv.green)) return null;
  const r = hash(ix, iz, 13), pick = (a, k) => a[Math.floor(hash(ix, iz, k) * a.length)], ry = hash(ix, iz, 16) * Math.PI * 2;
  if (cv.crop) {   // crops grow in rows: keep the clumps near the row lines
    const [dens, models, tints] = CROP_CLUMPS[cv.state.clump], f = fieldAt(x, z); if (!f?.parcel) return null;
    if (!dens || r > dens * Math.min(1, 0.35 + cv.state.cover)) return null;
    const across = f.rowsAlongU ? f.v : f.u, row = Math.round(across / 1.6) * 1.6;   // the rows run in the field's own frame
    const [rx, rz] = frameToWorld(f.parcel.piece.block, f.rowsAlongU ? f.u : row, f.rowsAlongU ? row : f.v);
    return { model: pick(models, 14), x: rx, z: rz, s: Math.min(1.8, 0.3 + cv.state.height * 1.35) * (0.85 + hash(ix, iz, 15) * 0.3), ry, tint: pick(tints, 17) };   // the plants get taller as the crop grows
  }
  const patch = 0.35 + 0.95 * vnoise(x, z, 14, 7);   // clumps gather in patches, with bare ground between
  const keep = cv.edge ? 1 : WILD_KEEP, g = cv.green * patch * keep, d = cv.dry * patch * keep;
  if (r < g) return { model: pick(WET_GREEN, 14), x, z, s: 0.8 + hash(ix, iz, 15) * 0.7, ry, tint: pick(['#ffffff', '#e6ecc4', '#d8e2a8'], 17) };
  if (r < g + d) {
    const tall = cv.edge ? r < g + d * 0.6 : r < g + d * 0.15;   // ditch banks and the odd big bunch grow tall
    return { model: tall ? 'G_DRY_TALL' : pick(DESERT_DRY, 14), x, z, s: (tall ? 0.9 : 0.75) + hash(ix, iz, 15) * (tall ? 0.8 : 0.6), ry, tint: pick(['#ffffff', '#f2e6c8', '#e4d6b0'], 17) };
  }
  return null;
}

// ---------------- windbreaks ----------------
export const WINDBREAK_GAP = 6.5;
/** rows of trees beside some farm tracks. L: the farmland (landLayout.js); clear(x, z) false where nothing may stand (roads, built
 *  places). -> [[x, z, scale, ry, type], ...]; each row is mostly one kind (2 bushy, 3 tall: WildScenery.jsx), uneven, with gaps. Rows
 *  run in quarter-spacing lengths on the low side of a piece's track, just past the track and canal, on the field's bank. */
export function windbreaks(L, clear) {
  const out = []; if (!L) return out;
  const line = (seed, side, a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(len / WINDBREAK_GAP), kind = hash(seed, side, 27) < 0.65 ? 2 : 3;
    for (let k = 1; k < n; k++) {
      const t = k / n, x = a[0] + (b[0] - a[0]) * t + (hash(seed * 7 + k, side, 23) - 0.5) * 1.2, z = a[1] + (b[1] - a[1]) * t + (hash(seed, side * 7 + k, 24) - 0.5) * 1.2;
      if (hash(seed * 13 + k, side, 28) < 0.18 || !landAt(L, x, z)?.parcel || !clear(x, z)) continue;   // gaps: a tree that died or never took
      out.push([x, z, 0.65 + hash(seed + k, side - k, 25) * 0.75, hash(seed - k, side + k, 26) * Math.PI * 2, hash(seed + k * 3, side, 29) < 0.12 ? 5 - kind : kind]);
    }
  };
  for (const pc of L.pieces) {
    const B = pc.block, seed = Math.floor(landHash(pc.index, 3, 20) * 1e6);
    for (const s of [0, 2]) {   // the low-u and low-v sides (the piece across the track has the other side)
      if (!pc.track[s]) continue;
      const inset = TRACK / 2 + (pc.canal[s] ? CANAL : 0) + BANK / 2, len = s ? pc.U1 - pc.U0 : pc.V1 - pc.V0, Q = (s ? SPACING.u : SPACING.v) / 4, quarters = Math.max(1, Math.round(len / Q));
      for (let q = 0; q < quarters; q++) {
        if (hash(seed + q, s, 21) >= (s ? 0.09 : 0.045)) continue;
        const t0 = (q * len) / quarters + 6, t1 = ((q + 1) * len) / quarters - 2;
        const a = s ? frameToWorld(B, pc.U0 + t0, pc.V0 + inset) : frameToWorld(B, pc.U0 + inset, pc.V0 + t0);
        const b = s ? frameToWorld(B, pc.U0 + t1, pc.V0 + inset) : frameToWorld(B, pc.U0 + inset, pc.V0 + t1);
        line(seed + q, s + 1, a, b);
      }
    }
  }
  return out;
}
