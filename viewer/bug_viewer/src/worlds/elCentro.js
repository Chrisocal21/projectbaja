// El Centro, first version (docs/WORLD_PLAN.md step C). Pure JS: no three.js and no game state, so it is tested in node.
// Real references (Nov 29): downtown is about four blocks of Main Street, one- and two-storey storefronts from the 1910s-1950s whose
// fronts reach out over the sidewalk; homes are single-storey on a street grid; the town's water tower stands on farmland on the
// south-east side, its painted name seen from I-8. The game squeezes distances (the map is 25x narrower than the real land) but not
// buildings, so this is a small town at game scale. Its centre is the real one (game/realPlaces.js: x -49, z 699), just north of
// I-8, with CA-86 running north-south through it. PROPOSAL: the layout, sizes, colours and the generic shop words (no business names).

import { railPath, lineIndex, CLEAR, BALLAST } from './railLine.js';

export const STREET_HALF = 4.4;   // the town streets are 'secondary' roads (worlds/highways.js HW_STYLE: paved half-width 4.4 m)
export const WALK = 3;            // sidewalk
/** Main Street is wider (a 'major' road, paved half-width 7.2 m): a parking lane along each curb and a full lane each way beside it, so
 *  nobody has to drive down the middle (Chris, Nov 29). PROPOSAL width. */
export const MAIN_HALF = 7.2;
/** half-width of the east-west street at z */
const halfAt = z => (z === MAIN_Z ? MAIN_HALF : STREET_HALF);
export const MAIN_Z = 690;        // Main Street, east-west
const ROWS = [550, 620, MAIN_Z];  // east-west streets (z)
const COLS = [-232, -152, 18, 98];// north-south streets (x); CA-86 runs between the second and third
/** everything the town owns, with its edge (the farmland, desert scatter and farm buildings keep out of it) */
export const TOWN_BOX = { x0: COLS[0] - 22, x1: 172, z0: ROWS[0] - 42, z1: MAIN_Z + 44 };   // x1: the school and its fields, east of the last side street, short of CA-111
/** the water tower: on the farmland south-east of town, by I-8 (real: on farmland in the south-east quadrant, seen from I-8) */
export const WATER_TOWER = { x: 128, z: 742, h: 30, r: 5.2 };

// The rail line (worlds/railLine.js) runs through town east of CA-86 (Dec 6): the houses, shops, parking lots, trees and parked cars
// it would cut through are left out, and the sidewalks stop either side of it. Within CLEAR of the track: buildings and trees; the bed
// itself (BED m): yards, parking lots and sidewalks.
const BED = BALLAST.foot / 2 + 1;
let railIx = null;
/** is (x, z) within r m of the rail line's centre? */
export const nearRail = (x, z, r) => !!(railIx ??= lineIndex([railPath().filter(p => inTown(p.x, p.z, 60))])).near(x, z, r);
/** does any part of the rectangle (centre x, z, size w across by d deep, turned ry) come within r m of the track? */
const rectNearRail = (x, z, w, d, ry, r) => {
  const c = Math.cos(ry), s = Math.sin(ry), nu = Math.max(1, Math.ceil(w / 3)), nv = Math.max(1, Math.ceil(d / 3));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = -w / 2 + w * i / nu, v = -d / 2 + d * j / nv; if (nearRail(x + u * c + v * s, z - u * s + v * c, r)) return true; }
  return false;
};
/** is a lot (store, parking lot or house with its yard and carport) clear of the track? */
const lotClear = l => {
  if (l.kind === 'lot') return !rectNearRail(l.x, l.z, l.w, l.d, l.ry, BED);
  if (l.kind !== 'house') return !rectNearRail(l.x, l.z, l.w, l.d, l.ry, CLEAR);
  const t = l.lot, [px, pz] = carportAt(l);
  return !rectNearRail(l.x, l.z, l.w, l.d, l.ry, CLEAR) && !rectNearRail(px, pz, 3.6, l.d, 0, CLEAR) && !rectNearRail(t.x, t.front + t.side * t.depth / 2, t.w, t.depth, 0, BED);
};

export const inTown = (x, z, pad = 0) => x > TOWN_BOX.x0 - pad && x < TOWN_BOX.x1 + pad && z > TOWN_BOX.z0 - pad && z < TOWN_BOX.z1 + pad;

const hash = (a, b, s = 0) => { let h = Math.imul(Math.round(a * 10), 374761393) ^ Math.imul(Math.round(b * 10), 668265263) ^ Math.imul(s + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/** the town streets, as roads for worlds/highways.js: [{ name, kind, pts: [[x, z], ...] }]. The east-west ones cross CA-86. */
export function townStreets() {
  const out = [];
  for (const z of ROWS) out.push({ name: z === MAIN_Z ? 'Main St' : 'side street', kind: z === MAIN_Z ? 'major' : 'secondary', ...(z === MAIN_Z ? { width: { half: MAIN_HALF, lanes: MAIN_HALF - 0.6 } } : {}), town: true, pts: [[COLS[0], z], [COLS[3], z]] });
  for (const x of COLS) out.push({ name: 'side street', kind: 'secondary', town: true, pts: [[x, ROWS[0]], [x, MAIN_Z]] });
  return out;
}

// PROPOSAL: generic shop words only (what the shop sells, never a name)
const SHOP_WORDS = ['HARDWARE', 'CAFE', 'BARBER', 'DRUGS', 'TIRES', 'FURNITURE', 'BAKERY', 'JEWELRY', 'SHOES', 'BANK', 'LAUNDRY', 'TACOS',
  'PANADERIA', 'MUEBLES', 'INSURANCE', 'DENTIST', 'THRIFT', 'AUTO PARTS', 'RADIO · TV', 'BOOTS', 'DRY GOODS', 'FLOWERS', 'BOOKS', 'MARKET'];
const STORE_COLORS = ['#c9a77c', '#d8c6a2', '#b9826a', '#e1d5bb', '#a8957a', '#c7b08a', '#d2b48c', '#9e7c62', '#cdbfa6'];
const TRIM_COLORS = ['#7a2f26', '#2f4a63', '#3f6b3a', '#5b3a22', '#2c3234', '#6e3a24', '#8a6a2a'];
const HOUSE_COLORS = ['#e4d8c2', '#dcc7a6', '#e8dccb', '#cfd8c8', '#e3c9b0', '#d6cfc0', '#efe6d6', '#c9b79c'];
const ROOF_COLORS = ['#8a6a58', '#6f6a64', '#9a7d62', '#7a5748', '#8d8577'];

/**
 * The lots along the streets: [{ kind: 'store' | 'house', x, z, w, d, h, ry, ... }]. A lot's local +z (sin ry, cos ry) faces its
 * street; x, z is the building's centre. spine: CA-86's x through town (the blocks either side stop short of it).
 */
export function townLots(spine = -72) {
  const out = [], cols = [COLS[0], COLS[1], spine, COLS[2], COLS[3]];
  const spans = [];   // [a, b] along x between the cross streets, kept clear of the street, its sidewalk and the corner
  for (let i = 0; i < cols.length - 1; i++) {
    const ea = cols[i] === spine ? 3 : 0, eb = cols[i + 1] === spine ? 3 : 0;   // a little more room beside CA-86 (its graded line wanders a few metres)
    spans.push([cols[i] + STREET_HALF + WALK + 1 + ea, cols[i + 1] - STREET_HALF - WALK - 1 - eb]);
  }
  // Main Street: storefronts both sides, wall to wall downtown (the middle two blocks), with the odd gap (a parking lot) further out
  for (const side of [-1, 1]) {
    const front = MAIN_Z + side * (MAIN_HALF + WALK), ry = side < 0 ? 0 : Math.PI;
    spans.forEach(([a, b], bi) => {
      const downtown = bi === 1 || bi === 2;
      for (let x = a; x < b - 6;) {
        const w = Math.min(b - x, pick([8, 10, 10, 12, 14], hash(x, front, 1))), ww = b - x - w < 6 ? b - x : w;   // the last one fills to the corner
        if (!downtown && hash(x, front, 2) < 0.22) { out.push({ kind: 'lot', x: x + ww / 2, z: front + side * 9, w: ww, d: 18, ry }); x += ww; continue; }
        const two = hash(x, front, 3) < (downtown ? 0.45 : 0.15), d = 14 + Math.floor(hash(x, front, 4) * 3) * 2;
        const word = SHOP_WORDS[Math.floor(hash(x, front, 5) * SHOP_WORDS.length)];
        out.push({ kind: 'store', x: x + ww / 2, z: front + side * d / 2, w: ww - 0.3, d, h: two ? 7.6 : 4.6 + hash(x, front, 6) * 0.8, ry, two,
          parapet: 0.6 + hash(x, front, 7) * 1.2, awning: hash(x, front, 8) < 0.8, color: pick(STORE_COLORS, hash(x, front, 9)), trim: pick(TRIM_COLORS, hash(x, front, 10)), word });
        x += ww;
      }
    });
  }
  // homes: facing the side streets, a lawn in front and a driveway to one side
  const faces = [];   // [street z, side]: side -1 = the lots north of the street (smaller z)
  faces.push([ROWS[0], -1], [ROWS[0], 1], [ROWS[1], -1], [ROWS[1], 1]);
  for (const [sz, side] of faces) {
    const front = sz + side * (STREET_HALF + WALK), ry = side < 0 ? 0 : Math.PI;
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.floor((b - a) / 17)), L = (b - a) / n;
      for (let k = 0; k < n; k++) {
        const cx = a + L * (k + 0.5), r = hash(cx, front, 11);
        if (r < 0.06) continue;   // an empty lot now and then
        const w = 10 + Math.floor(hash(cx, front, 12) * 3) * 1.2, d = 8.5 + hash(cx, front, 13) * 2, set = 6.5 + hash(cx, front, 14) * 2;
        const drive = hash(cx, front, 15) < 0.5 ? -1 : 1, shift = -drive * 1.6;   // the house sits off the driveway side
        out.push({ kind: 'house', x: cx + shift, z: front + side * (set + d / 2), w, d, h: 2.9, ry, lot: { x: cx, w: L, front, side, depth: 27 }, drive, set,
          color: pick(HOUSE_COLORS, hash(cx, front, 16)), roof: pick(ROOF_COLORS, hash(cx, front, 17)), carport: hash(cx, front, 18) < 0.45,
          fence: hash(cx, front, 19) < 0.4 ? (hash(cx, front, 20) < 0.5 ? 'wall' : 'chain') : null, tree: hash(cx, front, 21), lawn: hash(cx, front, 22) < 0.7 ? 'grass' : 'dryGrass' });
      }
    }
  }
  return out;
}

/** palms along Main Street's sidewalks and shade trees in front yards: [{ kind: 'palm' | 'shade', x, z, s }] */
export function townTrees(lots) {
  const out = [];
  for (const side of [-1, 1]) for (let x = COLS[0] + 14; x < COLS[3] - 8; x += 22) {
    const z = MAIN_Z + side * (MAIN_HALF + WALK - 0.9);
    if (lots.some(l => l.kind === 'lot' && Math.abs(l.x - x) < l.w / 2 && Math.sign(l.z - MAIN_Z) === side)) continue;
    out.push({ kind: 'palm', x, z, s: 0.9 + hash(x, z, 30) * 0.3 });
  }
  for (const l of lots) if (l.kind === 'house' && l.tree < 0.55) {
    const t = l.lot, s = t.side, sx = t.x - l.drive * (t.w / 2 - 3.5);
    out.push({ kind: l.tree < 0.18 ? 'palm' : 'shade', x: sx, z: t.front + s * 3.2, s: 0.8 + l.tree * 0.6 });
  }
  return out;
}

/** the sidewalks: [{ x0, x1, z0, z1, curb: 'x0' | 'x1' | 'z0' | 'z1' }] strips either side of every town street (curb: the edge on the
 *  street), cut where a cross street's roadway or CA-86 (spine) passes through them */
export function townWalks(spine = -72) {
  const out = [], inner = STREET_HALF - 0.45, outer = STREET_HALF + WALK, mainOut = MAIN_HALF + WALK;   // the curb right at the gutter (over the paving's edge band)
  const cuts = (list, a, b) => {   // [a, b] minus the [c0, c1] gaps
    const runs = []; let s = a;
    for (const [c0, c1] of list.sort((p, q) => p[0] - q[0])) { if (c0 > s) runs.push([s, Math.min(c0, b)]); s = Math.max(s, c1); }
    if (s < b) runs.push([s, b]);
    return runs.filter(([p, q]) => q - p > 1);
  };
  for (const z of ROWS) for (const side of [-1, 1]) {
    const z0 = z + side * (halfAt(z) - 0.45), z1 = z + side * (halfAt(z) + WALK), lo = Math.min(z0, z1), hi = Math.max(z0, z1);
    const gap = STREET_HALF + 1, gaps = [[spine - gap - 4, spine + gap + 4], ...COLS.filter(() => lo < MAIN_Z && hi > ROWS[0]).map(x => [x - gap, x + gap])];
    for (const [a, b] of cuts(gaps, COLS[0] - outer, COLS[3] + outer)) out.push({ x0: a, x1: b, z0: lo, z1: hi, curb: side < 0 ? 'z1' : 'z0' });
  }
  for (const x of COLS) for (const side of [-1, 1]) {
    const x0 = x + side * inner, x1 = x + side * outer;
    for (const [a, b] of cuts(ROWS.slice(1, -1).map(z => [z - outer, z + outer]), ROWS[0] + outer, MAIN_Z - mainOut)) out.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: a, z1: b, curb: side < 0 ? 'x1' : 'x0' });
  }
  return out.flatMap(w => {   // a gap where the rail line crosses (the strips run along x when the curb is z0 / z1)
    const alongX = w.curb[0] === 'z', a = alongX ? w.x0 : w.z0, b = alongX ? w.x1 : w.z1, mid = alongX ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2, gaps = [];
    for (let t = a; t <= b; t += 0.5) if (nearRail(alongX ? t : mid, alongX ? mid : t, BED)) { const g = gaps.at(-1); if (g && t - g[1] < 0.6) g[1] = t; else gaps.push([t, t]); }
    return cuts(gaps.map(([p, q]) => [p - 0.5, q + 0.5]), a, b).map(([p, q]) => (alongX ? { ...w, x0: p, x1: q } : { ...w, z0: p, z1: q }));
  });
}

/** a lot-local point (u across the street front, v back from it) to world, for a lot with yaw ry */
export function lotToWorld(l, u, v) { const c = Math.cos(l.ry), s = Math.sin(l.ry); return [l.x + u * c + v * s, l.z - u * s + v * c]; }

/** the town's own ground: { x0, x1, z0, z1, key } rectangles (sidewalks, shop aprons and parking, driveways, lawns), looked up by
 *  townGround(x, z). The streets themselves are the road network's. */
export function townGroundRects(lots) {
  const R = [], rect = (x0, x1, z0, z1, key) => R.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), key });
  const reach = STREET_HALF + WALK;
  for (const z of ROWS) { const r = halfAt(z) + WALK; rect(COLS[0] - reach, COLS[3] + reach, z - r, z + r, 'concrete'); }
  const mr = MAIN_HALF + WALK;
  for (const x of COLS) rect(x - reach, x + reach, ROWS[0] - reach, MAIN_Z + mr, 'concrete');
  for (const side of [-1, 1]) rect(COLS[0] - reach, COLS[3] + reach, MAIN_Z + side * mr, MAIN_Z + side * (mr + 22), 'concrete');   // behind the shops: lots and alleys
  for (const l of lots) if (l.kind === 'house') {
    const t = l.lot, s = t.side, dx = t.x + l.drive * (t.w / 2 - 2.2);
    rect(dx - 1.7, dx + 1.7, t.front, t.front + s * (l.set + l.d), 'concrete');          // the driveway
    rect(t.x - t.w / 2, t.x + t.w / 2, t.front, t.front + s * t.depth, l.lawn);           // the yard
  }
  return R;
}
const GC = 10;
/** (lots) => (x, z) => a SURFACES key or null: the first rectangle that holds the point (sidewalks before driveways before yards) */
export function makeTownGround(lots) {
  const R = townGroundRects(lots), cells = new Map();
  R.forEach((r, i) => { for (let cx = Math.floor(r.x0 / GC); cx <= Math.floor(r.x1 / GC); cx++) for (let cz = Math.floor(r.z0 / GC); cz <= Math.floor(r.z1 / GC); cz++) { const k = cx * 65536 + cz; (cells.get(k) || cells.set(k, []).get(k)).push(i); } });
  return (x, z) => {
    if (!inTown(x, z)) return null;
    const sg = schoolGround(x, z); if (sg) return sg;
    const list = cells.get(Math.floor(x / GC) * 65536 + Math.floor(z / GC)); if (!list) return 'dryGrass';
    for (const i of list) { const r = R[i]; if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.key; }
    return 'dryGrass';
  };
}

/** solid circles [x, z, r, top] round the buildings' walls, the water tower's legs and the yard walls */
export function townColliders(lots) {
  const out = [], STEP = 1.1, R = 0.65;
  const edge = (l, a, b, top) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); for (let i = 0; i <= n; i++) { const [x, z] = lotToWorld(l, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); out.push([x, z, R, top]); } };
  for (const l of lots) {
    if (l.kind !== 'store' && l.kind !== 'house') continue;
    const w = l.w / 2 - 0.3, d = l.d / 2 - 0.3;
    for (const [a, b] of [[[-w, -d], [w, -d]], [[w, -d], [w, d]], [[w, d], [-w, d]], [[-w, d], [-w, -d]]]) edge(l, a, b, 99);
  }
  const T = WATER_TOWER;
  for (const a of [0.785, 2.356, 3.927, 5.498]) out.push([T.x + Math.cos(a) * T.r * 0.8, T.z + Math.sin(a) * T.r * 0.8, 0.5, 99]);
  return out;
}

// ---------------- parked cars (Chris, Nov 29: "no people on the sidewalks, just cars parked") ----------------
/** the two parked-car models (low-polygon, already in the game): length and width in metres. PROPOSAL mix. */
export const CAR_MODELS = { pickup: { len: 5.1, w: 2.3 }, bug: { len: 4.1, w: 1.75 } };
// sun-faded everyday colours (the customer rides' palette, game/custRides.js CAR_PAINTS bodies); the Bug's are lighter (it is tinted from white)
const PICKUP_PAINTS = ['#e8e4da', '#9b2b22', '#c9b48a', '#4d6b4a', '#2b2d30', '#55708c', '#c99a2e', '#9fa4a6', '#6e4a32', '#b65a2a', '#3e4f6b'];
const BUG_PAINTS = ['#f1ede3', '#d9c27a', '#9cc0d6', '#c9d9b0', '#e3a88e', '#bfc4c6', '#e8d9b0', '#a6c9c2'];
/** where a house's carport stands (world x, z of its middle): beside the house on the driveway side (ElCentro.jsx draws it here) */
export const carportAt = l => [l.x + l.drive * (l.w / 2 + 1.8), l.z - l.lot.side * (l.d / 2 - 0.2)];
/** the parked cars: [{ model, x, z, ry, paint, where }]. ry: the car's heading (+z forward). where: 'curb' (Main St parking lane, with the
 *  traffic), 'drive' (a house's driveway or carport, nose in) or 'lot' (a Main St parking lot, nose in). Deterministic. */
export function townCars(lots, spine = -72) {
  const out = [], add = (where, model, x, z, ry) => out.push({ model, x, z, ry, where, paint: pick(model === 'pickup' ? PICKUP_PAINTS : BUG_PAINTS, hash(x, z, 41)) });
  const kind = r => (r < 0.62 ? 'pickup' : 'bug');
  // Main St: parallel along each curb, pointing the way the traffic on that side goes (right-hand traffic), clear of the corners
  const clear = x => COLS.every(c => Math.abs(x - c) > STREET_HALF + WALK + 4) && Math.abs(x - spine) > 14;
  for (const side of [-1, 1]) for (let x = COLS[0] + 8; x < COLS[3] - 8; x += 6.6) {
    if (!clear(x - 3) || !clear(x + 3)) continue;
    const downtown = x > COLS[1] && x < COLS[2];
    if (hash(x, side, 40) > (downtown ? 0.3 : 0.12)) continue;   // not many (Chris: special, but not a deserted town)
    const m = kind(hash(x, side, 42));
    add('curb', m, x, MAIN_Z + side * (MAIN_HALF - 0.45 - 0.15 - CAR_MODELS[m].w / 2), side < 0 ? -Math.PI / 2 : Math.PI / 2);   // north side drives west, south side east
  }
  for (const l of lots) {
    if (l.kind === 'house') {   // under the carport, or on the driveway short of the house; nose in
      const t = l.lot, s = t.side; if (hash(t.x, t.front, 43) > 0.3) continue;
      const m = kind(hash(t.x, t.front, 44)), ry = s > 0 ? 0 : Math.PI;
      if (l.carport) add('drive', m, ...carportAt(l), ry);
      else add('drive', m, t.x + l.drive * (t.w / 2 - 2.2), t.front + s * (l.set / 2 + 0.3), ry);
    } else if (l.kind === 'lot') {   // one row nose in at the back of the lot
      const side = Math.sign(l.z - MAIN_Z), front = MAIN_Z + side * (MAIN_HALF + WALK), n = Math.floor((l.w - 1.5) / 3);
      for (let k = 0; k < n; k++) { const x = l.x - l.w / 2 + 0.75 + (k + 0.5) * (l.w - 1.5) / n; if (hash(x, front, 45) < 0.3) add('lot', kind(hash(x, front, 46)), x, front + side * (18 - 3.2), side > 0 ? 0 : Math.PI); }
    }
  }
  { const L = schoolPlan().lot; for (const k of [1, 4, 5, 8]) add('lot', kind(hash(k, 7, 47)), L.x0 + 3 + k * 2.9, L.z1 - 3.2, 0); }   // a few in the school lot, nose in toward the building's side
  return out;
}
/** solid circles [x, z, r, top] along each parked car */
export function carColliders(cars) {
  const out = [];
  for (const c of cars) { const M = CAR_MODELS[c.model], r = M.w / 2, a = M.len / 2 - r, fx = Math.sin(c.ry), fz = Math.cos(c.ry); for (const k of [-1, 0, 1]) out.push([c.x + fx * a * k, c.z + fz * a * k, r, 1.6]); }
  return out;
}

// ---------------- the school and its ball fields (Chris, Nov 29: "make it a baseball field and probably a school there") ----------------
// The open strip east of the last side street, between it and CA-111 (x ~175-185), north of the water tower. North to south: a baseball
// diamond, the school (two storeys, facing the side street, a paved lot in front), a football field with bleachers and lights.
// PROPOSAL: no name; sizes scaled down to fit (a youth diamond, a short football field), like the rest of the town.
export const SCHOOL = { x0: 108, x1: 168, z0: 514, z1: 722 };
const HOME = { x: 117, z: 520 }, BASE = 21, FENCE = 49;   // home plate; the diamond's foul lines run +x (first base) and +z (third base)
const FIELD = { x0: 118, x1: 162, z0: 630, z1: 716 };    // the football field, end line to end line (north-south)
export function schoolPlan() {
  const S = SCHOOL, yard = (FIELD.z1 - FIELD.z0) / 12;   // 10 'yards' of play plus an end zone each end
  return {
    home: HOME, base: BASE, fence: FENCE, field: FIELD, yard,
    building: { x: 150, z: 600, w: 34, d: 22, h: 7.4, ry: -Math.PI / 2 },   // front faces -x (the side street); w along z, d along x
    lot: { x0: S.x0, x1: 138, z0: 584, z1: 616 },
    flag: { x: 136, z: 600 },
    bleachers: [{ x: 166, z: (FIELD.z0 + FIELD.z1) / 2, len: 40, ry: -Math.PI / 2 }, { x: HOME.x + 30, z: S.z0 + 0.5, len: 14, ry: 0 }],   // facing the field: east sideline; behind first base
    posts: [FIELD.z0 - 1, FIELD.z1 + 1],   // the goal posts, just behind each end line
    lights: [[FIELD.x0 - 4, FIELD.z0 + 8], [FIELD.x1 + 4, FIELD.z0 + 8], [FIELD.x0 - 4, FIELD.z1 - 8], [FIELD.x1 + 4, FIELD.z1 - 8]],
  };
}
/** the diamond's local frame: u along the first-base line (+x), v along the third-base line (+z) */
const uv = (x, z) => [x - HOME.x, z - HOME.z];
/** the school grounds' own surface at (x, z), or null: the diamond's skin and mound are dirt, the fields and the yard lawn, the lot concrete */
export function schoolGround(x, z) {
  const S = SCHOOL; if (x < S.x0 || x > S.x1 || z < S.z0 || z > S.z1) return null;
  const [u, v] = uv(x, z), r = Math.hypot(u, v);
  if (u > -4 && v > -4 && r < FENCE) {   // the baseball field
    if (Math.hypot(u - BASE * 0.48, v - BASE * 0.48) < 2.6) return 'dirt';   // the mound
    if (u > 2.2 && v > 2.2 && u < BASE - 2.2 && v < BASE - 2.2) return 'grass';   // the infield grass, inside the base paths
    if (r < BASE * 1.42 + 2 && u > -1.5 && v > -1.5) return 'dirt';   // the skin: base paths and the arc behind them
    if (r < 3.5) return 'dirt';   // round home plate
    return 'grass';
  }
  const P = schoolPlan(), L = P.lot;
  if (x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1) return 'concrete';
  if (x >= FIELD.x0 - 3 && x <= FIELD.x1 + 3 && z >= FIELD.z0 - 4 && z <= FIELD.z1 + 4) return 'grass';
  return null;   // the rest stays the town's dry grass
}
/** white lines over the fields: [[x0, z0, x1, z1, width], ...] (foul lines, batter's boxes, the football field's sidelines, end lines and yard lines) */
export function schoolLines() {
  const P = schoolPlan(), F = P.field, out = [];
  out.push([HOME.x, HOME.z, HOME.x + FENCE, HOME.z, 0.12], [HOME.x, HOME.z, HOME.x, HOME.z + FENCE, 0.12]);
  out.push([F.x0, F.z0, F.x0, F.z1, 0.25], [F.x1, F.z0, F.x1, F.z1, 0.25]);
  for (let k = 0; k <= 12; k++) { const z = F.z0 + k * P.yard; out.push([F.x0, z, F.x1, z, k === 0 || k === 12 || k === 1 || k === 11 ? 0.3 : 0.15]); }
  return out;
}
/** solid circles [x, z, r, top] for the school: its walls, the backstop and outfield fence posts, the bleachers, goal posts and light poles */
export function schoolColliders() {
  const P = schoolPlan(), out = [], b = P.building, c = Math.cos(b.ry), s = Math.sin(b.ry);
  const W = (u, v) => [b.x + u * c + v * s, b.z - u * s + v * c];
  const edge = (a, d) => { const n = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / 1.1); for (let i = 0; i <= n; i++) { const [x, z] = W(a[0] + (d[0] - a[0]) * i / n, a[1] + (d[1] - a[1]) * i / n); out.push([x, z, 0.65, 99]); } };
  const w = b.w / 2 - 0.3, d = b.d / 2 - 0.3; for (const [a, e] of [[[-w, -d], [w, -d]], [[w, -d], [w, d]], [[w, d], [-w, d]], [[-w, d], [-w, -d]]]) edge(a, e);
  for (let a = Math.PI; a <= Math.PI * 1.5 + 0.01; a += 0.2) out.push([HOME.x + Math.cos(a) * 5, HOME.z + Math.sin(a) * 5, 0.3, 99]);   // the backstop
  for (let a = 0; a <= Math.PI / 2 + 0.01; a += 0.04) out.push([HOME.x + Math.cos(a) * FENCE, HOME.z + Math.sin(a) * FENCE, 0.3, 99]);   // the outfield fence
  for (const B of P.bleachers) { const fx = Math.sin(B.ry), fz = Math.cos(B.ry); for (let t = -B.len / 2; t <= B.len / 2; t += 1.5) out.push([B.x + fz * t, B.z - fx * t, 1.4, 3]); }
  for (const z of P.posts) out.push([(P.field.x0 + P.field.x1) / 2, z, 0.3, 99]);
  for (const [x, z] of P.lights) out.push([x, z, 0.4, 99]);
  out.push([P.flag.x, P.flag.z, 0.2, 99]);
  return out;
}

/** the whole plan (cached per spine) */
let cached = null;
export function townPlan(spine = -72) {
  if (cached?.spine === spine) return cached;
  const lots = townLots(spine).filter(lotClear);
  const cars = townCars(lots, spine).filter(c => !nearRail(c.x, c.z, 12));   // none parked by a crossing
  return (cached = { spine, lots, trees: townTrees(lots).filter(t => !nearRail(t.x, t.z, CLEAR)), cars, streets: townStreets(), walks: townWalks(spine), ground: makeTownGround(lots), colliders: [...townColliders(lots), ...carColliders(cars), ...schoolColliders()] });
}
