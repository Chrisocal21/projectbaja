// The shape of the irrigated valley (pure, deterministic). PROPOSAL look and numbers throughout; real-world farming, not lore.
// The land is cut into blocks by dirt farm tracks (some with an irrigation canal beside them). Each block is split into parcels of
// different sizes and shapes: long flood-irrigated strips, squares and rectangles, one big field, a round center-pivot field,
// orchards, a farmstead yard, or cattle pens. Everything sits on a 42 x 32 m cell grid so the ground shader can draw it sharply.
import { ROTATIONS, MIX } from './farmCrops.js';

export const CELL = { w: 42, d: 32 };
export const BLOCK = { nx: 8, nz: 8, w: 8 * CELL.w, d: 8 * CELL.d };   // 336 x 256 m
export const LANE = 4.5;     // m: farm track along each block's west and north edge
export const CANAL = 4.5;    // m: irrigation canal beside the track, where the block has one
export const BANK = 2.8;     // m: weedy bank round each field

const hash = (ix, iz, k) => { let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(k, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** canals run on for many blocks, so they depend on the row (or column) alone */
export const canalNorth = bz => hash(0, bz, 41) < 0.34;
export const canalWest = bx => hash(bx, 0, 42) < 0.18;

const pickCrop = r => { let t = r * MIX.reduce((s, [, w]) => s + w, 0); for (const [id, w] of MIX) if ((t -= w) < 0) return id; return MIX[0][0]; };

function makeBlock(bx, bz) {
  const rand = (k => () => hash(bx * 31 + 7, bz * 17 + 3, k++))(100);
  const parcels = [], cells = new Array(BLOCK.nx * BLOCK.nz);
  const add = (i0, j0, w, h, type, crop) => {
    const n = parcels.length, seed = Math.floor(hash(bx * 8 + n, bz * 8 - n, 43) * 1e9);
    const p = { bx, bz, n, id: `${bx},${bz},${n}`, i0, j0, w, h, type, seed, rowsAlongX: w * CELL.w >= h * CELL.d ? hash(seed, 1, 44) < 0.8 : hash(seed, 1, 44) < 0.2,
      crop: type === 'orchard' ? (hash(seed, 2, 45) < 0.62 ? 'citrus' : 'dates') : type === 'yard' || type === 'pens' ? null : crop ?? pickCrop(hash(seed, 3, 46)),
      shift: Math.round((hash(seed, 4, 47) - 0.5) * 36) };   // days early or late: neighbors planted the same crop are not in step
    parcels.push(p);
    for (let j = j0; j < j0 + h; j++) for (let i = i0; i < i0 + w; i++) cells[j * BLOCK.nx + i] = p;
    return p;
  };
  /** cut a rectangle into smaller rectangles of uneven size (never thinner than 2 cells) */
  const split = (i0, j0, w, h) => {
    const limit = 12 + Math.floor(rand() * 22), canX = w >= 4, canZ = h >= 4;
    if (w * h <= limit || (!canX && !canZ)) { add(i0, j0, w, h, w >= 3 && h >= 3 && rand() < 0.045 ? 'orchard' : 'field'); return; }
    const alongX = canX && (!canZ || w * CELL.w > h * CELL.d * (0.7 + rand() * 0.6)), len = alongX ? w : h, at = 2 + Math.floor(rand() * (len - 3));
    if (alongX) { split(i0, j0, at, h); split(i0 + at, j0, w - at, h); } else { split(i0, j0, w, at); split(i0, j0 + at, w, h - at); }
  };
  const roll = hash(bx, bz, 48);
  let kind;
  const circle = { x: (bx + 0.5) * BLOCK.w, z: (bz + 0.5) * BLOCK.d, r: Math.min(BLOCK.w, BLOCK.d) / 2 - 6 };
  if (roll < 0.075 && !noPivot?.(circle)) { kind = 'pivot'; add(0, 0, 8, 8, 'pivot', ['alfalfa', 'wheat', 'bermuda', 'sudan', 'alfalfa'][Math.floor(rand() * 5)]); }
  else if (roll < 0.19) { kind = 'farmstead'; add(0, 0, 3, 2, 'yard'); split(3, 0, 5, 2); split(0, 2, 8, 6); }
  else if (roll < 0.215) { kind = 'pens'; add(0, 0, 8, 3, 'pens'); split(0, 3, 8, 5); }
  else if (roll < 0.47) {   // border-strip flood irrigation: long narrow fields side by side
    kind = 'strips'; const upright = rand() < 0.5;
    for (let k = 0; k < 8;) { let s = rand() < 0.6 ? 2 : 3; if (8 - k - s < 2) s = 8 - k; if (upright) add(k, 0, s, 8, 'field'); else add(0, k, 8, s, 'field'); k += s; }
  } else if (roll < 0.55) { kind = 'big'; if (rand() < 0.5) add(0, 0, 8, 8, 'field'); else { add(0, 0, 8, 4, 'field'); add(0, 4, 8, 4, 'field'); } }
  else { kind = 'mixed'; split(0, 0, 8, 8); }
  return { bx, bz, kind, parcels, cells };
}

const CACHE = new Map();
let noPivot = null;   // (circle) => true where a round field must not go (a road would cross it). Set by worlds/cover.js, which knows the roads
export function setPivotBlocker(fn) { noPivot = fn; CACHE.clear(); }
export function blockAt(bx, bz) {
  const k = bx * 65536 + bz; let b = CACHE.get(k);
  if (!b) { if (CACHE.size > 6000) CACHE.clear(); b = makeBlock(bx, bz); CACHE.set(k, b); }
  return b;
}
/** the parcel owning cell (ci, cj) of the world cell grid */
export function parcelOfCell(ci, cj) {
  const bx = Math.floor(ci / BLOCK.nx), bz = Math.floor(cj / BLOCK.nz);
  return blockAt(bx, bz).cells[(cj - bz * BLOCK.nz) * BLOCK.nx + (ci - bx * BLOCK.nx)];
}
/** world rectangle of a parcel */
export const parcelRect = p => { const x0 = p.bx * BLOCK.w + p.i0 * CELL.w, z0 = p.bz * BLOCK.d + p.j0 * CELL.d; return { x0, z0, x1: x0 + p.w * CELL.w, z1: z0 + p.h * CELL.d }; };
/** the round field inside a pivot parcel */
export const pivotCircle = p => { const r = parcelRect(p); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, r: Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 - 6 }; };

/** what is at (x, z): the parcel, whether it is a track / canal / field bank / open desert corner of a pivot, and the distance to the field's edge */
export function farmAt(x, z) {
  const parcel = parcelOfCell(Math.floor(x / CELL.w), Math.floor(z / CELL.d)), r = parcelRect(parcel);
  const bx = parcel.bx, bz = parcel.bz, lx = x - bx * BLOCK.w, lz = z - bz * BLOCK.d;
  let part = 'field', edge = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
  if (lx < LANE || lz < LANE) part = 'lane';
  else if ((canalNorth(bz) && lz < LANE + CANAL) || (canalWest(bx) && lx < LANE + CANAL)) part = 'canal';
  else if (parcel.type === 'pivot') { const c = pivotCircle(parcel); edge = c.r - Math.hypot(x - c.x, z - c.z); if (edge < 0) part = 'corner'; }
  else if (edge < BANK && parcel.type !== 'yard') part = 'bank';
  return { parcel, part, edge };
}
export const ROTATION_IDS = Object.keys(ROTATIONS);
