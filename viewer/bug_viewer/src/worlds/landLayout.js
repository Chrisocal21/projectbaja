// The farmland, laid out from the roads (pure, deterministic). PROPOSAL look and numbers throughout; real-world farming, not lore.
// Chris (Nov 29): roads, water and dirt roads come first and everything is built off them; the fields should make sense round the
// roads and leave room for the towns to grow. So roads, creeks, water and built places come first. The farmland between them is cut
// into blocks: the land the roads go round. Each block lines its fields up with the roads along its edge. Farm tracks cross a block
// about every 336 m one way and 256 m the other, on lines that carry on across a road into the next block, but never within about
// 140 m of the block's edge (no sliver fields) and never into a yard; some have an irrigation canal beside them. Each piece between
// tracks (or between a track and a road) is split into fields: long flood-irrigated strips, squares, one big field, a round
// center-pivot field, an orchard, a farmstead yard facing the road, or cattle pens. Fields at the valley's edge are kept whole, so
// the farmland ends in straight field edges. The result is a 2 m grid of cells (which field each cell is in, how far it is from a
// road's edge and from a built place or creek) and the list of fields with their frames; farmTexture.js hands both to the shader.
import { MIX } from './farmCrops.js';
import { SHOULDER, ROAD_BANK } from './farmRoads.js';

export const RES = 2;                        // m: one cell
export const TRACK = 4.5, CANAL = 4.5, BANK = 2.8;
export const LANE = 4.5, LANE_CLEAR = 30;   // LANE_CLEAR: m a lane stops short of a built place or creek, as the farm tracks do                     // m: the dirt lane between two fields of a piece (Chris, Nov 29: a way through, as on real farms)
export const VERGE = SHOULDER + ROAD_BANK;   // m from a road's edge to the first field: the dirt shoulder, then the ditch bank
export { SHOULDER };
export const SPACING = { u: 336, v: 256 };   // farm tracks about this far apart
const COARSE = 16;                           // m: the valley share and water are looked up this far apart and blended between
const EDGE_IN = 0.15, KEEP = 0.5;            // farmland reaches out to this valley share; a field is kept if its middle is this far in
const CLEAR = 0.42;                          // share of the spacing a farm track keeps from its block's edge
const MIN_BLOCK = 2000, MIN_PIECE = 1200, MIN_FIELD = 900;   // m²
const FAR = 255;                             // distances are kept in quarter metres, up to 63.75 m
const HALF_PI = Math.PI / 2;
const OUT = 0, FARM = 1, BUILT = 2, ROAD = 3, WATER = 4, CREEK = 5;   // what a cell is
export const FALLOW = 65535;   // a cell's field number for farmland left out of every field (a corner cut off by roads): weeds
const PIVOT_CROPS = ['alfalfa', 'wheat', 'bermuda', 'sudan', 'alfalfa'];
export const SHAPE = { field: 0, pivot: 1, yard: 2, pens: 3, orchard: 4 };

export const hash = (a, b, k) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(k, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const pickCrop = r => { let t = r * MIX.reduce((s, [, w]) => s + w, 0); for (const [id, w] of MIX) if ((t -= w) < 0) return id; return MIX[0][0]; };

/** fewer, longer segments (a road's points come every 4 m): the grid is painted segment by segment */
function thin(pts, step = 12) {
  const out = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); if (acc >= step || i === pts.length - 1) { out.push(pts[i]); acc = 0; } }
  return out;
}
/** for every cell near a line: D = min(D, quarter metres from the line's edge) and A = the line's direction there (half degrees,
 *  0..179, square to the grid counts as 0); farmland cells closer than `block` m become `mark` */
function paintLine(G, cls, pts, half, D, A, block, mark) {
  const { x0, z0, nx, nz, res } = G, reach = half + 24;
  for (let s = 1; s < pts.length; s++) {
    const a = pts[s - 1], b = pts[s], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; if (l2 < 1e-6) continue;
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - x0) / res)), i1 = Math.min(nx - 1, Math.floor((Math.max(a.x, b.x) + reach - x0) / res));
    const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - z0) / res)), j1 = Math.min(nz - 1, Math.floor((Math.max(a.z, b.z) + reach - z0) / res));
    if (i0 > i1 || j0 > j1) continue;
    let ang = Math.atan2(dz, dx) % HALF_PI; if (ang < 0) ang += HALF_PI;
    const aq = Math.round(ang / HALF_PI * 180) % 180;
    for (let j = j0; j <= j1; j++) {
      const ez0 = z0 + (j + 0.5) * res - a.z;
      for (let i = i0; i <= i1; i++) {
        const ex0 = x0 + (i + 0.5) * res - a.x; let t = (ex0 * dx + ez0 * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ex0 - dx * t, ez = ez0 - dz * t, d = Math.sqrt(ex * ex + ez * ez) - half; if (d >= 63.75) continue;
        const k = j * nx + i, q = d <= 0 ? 0 : Math.round(d * 4);
        if (q < D[k]) { D[k] = q; if (A) A[k] = aq; }
        if (d < block && cls[k] === FARM) cls[k] = mark;
      }
    }
  }
}
/** a built place: a disc { x, z, r } or a rectangle { x0, x1, z0, z1 } */
function paintSite(G, cls, s, D) {
  const { x0, z0, nx, nz, res } = G, m = 24, rect = s.x0 != null;
  const a0 = rect ? s.x0 : s.x - s.r, a1 = rect ? s.x1 : s.x + s.r, b0 = rect ? s.z0 : s.z - s.r, b1 = rect ? s.z1 : s.z + s.r;
  const i0 = Math.max(0, Math.floor((a0 - m - x0) / res)), i1 = Math.min(nx - 1, Math.floor((a1 + m - x0) / res)), j0 = Math.max(0, Math.floor((b0 - m - z0) / res)), j1 = Math.min(nz - 1, Math.floor((b1 + m - z0) / res));
  for (let j = j0; j <= j1; j++) {
    const z = z0 + (j + 0.5) * res;
    for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + 0.5) * res; let d;
      if (rect) { const dx = Math.max(s.x0 - x, x - s.x1), dz = Math.max(s.z0 - z, z - s.z1); d = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); }
      else d = Math.hypot(x - s.x, z - s.z) - s.r;
      const k = j * nx + i, q = d <= 0 ? 0 : Math.min(FAR, Math.round(d * 4));
      if (q < D[k]) D[k] = q;
      if (d < 0 && (cls[k] === FARM || cls[k] === OUT)) cls[k] = BUILT;   // (a yard is a built place even where the valley map leaves it out)
    }
  }
}

/** One piece of land between farm tracks: split into fields, in its "canonical" grid whose rows run back from the front side
 *  (the road it faces, else a track) so a farmstead yard or the pens always open onto it. */
function layFields(pc, index, parcels, fits, quiet) {
  const W = pc.u1 - pc.u0, D = pc.v1 - pc.v0;
  if (W < 24 || D < 24) { pc.dropped = true; return; }
  const gx = Math.max(1, Math.min(16, Math.round(W / 42))), gz = Math.max(1, Math.min(16, Math.round(D / 32))), cw = W / gx, cd = D / gz;
  Object.assign(pc, { gx, gz, cw, cd, grid: new Array(gx * gz), parcels: [] });
  let kk = 300;
  const rand = () => hash(index * 31 + 7, 17, kk++);
  // the side a yard or pens face: a road, else a farm track
  const front = [2, 3, 0, 1].find(s => pc.road[s]) ?? [2, 3, 0, 1].find(s => pc.track[s]) ?? 2;
  const opens = pc.road[front] || pc.track[front];
  const alongU = front >= 2, CX = alongU ? gx : gz, CZ = alongU ? gz : gx, sx = alongU ? cw : cd, sz = alongU ? cd : cw;
  pc.front = front;
  const toGrid = (ci, cj, w, h) => front === 2 ? [ci, cj, w, h] : front === 3 ? [gx - ci - w, gz - cj - h, w, h] : front === 0 ? [cj, gz - ci - w, h, w] : [gx - cj - h, ci, h, w];
  const add = (ci, cj, w, h, type, crop) => {
    const [i0, j0, iw, ih] = toGrid(ci, cj, w, h), n = pc.parcels.length, seed = Math.floor(hash(index * 16 + n, n * 7 - index, 43) * 1e9);
    const p = {
      id: 0, piece: pc, n, type, seed, cells: 0, sx: 0, sz: 0,
      u0: pc.u0 + i0 * cw, u1: pc.u0 + (i0 + iw) * cw, v0: pc.v0 + j0 * cd, v1: pc.v0 + (j0 + ih) * cd,
      rowsAlongU: iw * cw >= ih * cd ? hash(seed, 1, 44) < 0.8 : hash(seed, 1, 44) < 0.2,
      crop: type === 'orchard' ? (hash(seed, 2, 45) < 0.62 ? 'citrus' : 'dates') : type === 'yard' || type === 'pens' ? null : crop ?? pickCrop(hash(seed, 3, 46)),
      shift: Math.round((hash(seed, 4, 47) - 0.5) * 36),   // days early or late: neighbours planted the same crop are not in step
    };
    if (type === 'yard' || type === 'pens') { p.front = front; p.flip = (seed >> 3) % 2 === 1; p.width = w * sx; p.depth = h * sz; }
    pc.parcels.push(p); parcels.push(p);
    for (let j = j0; j < j0 + ih; j++) for (let i = i0; i < i0 + iw; i++) pc.grid[j * gx + i] = p;
    return p;
  };
  /** cut a rectangle (canonical cells) into smaller rectangles of uneven size */
  const split = (ci, cj, w, h) => {
    const limit = 12 + Math.floor(rand() * 22), canX = w >= 4, canZ = h >= 4;
    if (w * h <= limit || (!canX && !canZ)) { add(ci, cj, w, h, w >= 3 && h >= 3 && rand() < 0.045 ? 'orchard' : 'field'); return; }
    const along = canX && (!canZ || w * sx > h * sz * (0.7 + rand() * 0.6)), len = along ? w : h, at = 2 + Math.floor(rand() * (len - 3));
    if (along) { split(ci, cj, at, h); split(ci + at, cj, w - at, h); } else { split(ci, cj, w, at); split(ci, cj + at, w, h - at); }
  };
  const roll = rand(), yw = Math.ceil(126 / sx), yh = Math.ceil(60 / sz), ph = Math.max(2, Math.round(96 / sz));
  /** no farmstead or pens this close to one of the game's own places (FarmScenery.jsx would leave their yard empty) */
  const calm = (w, h) => { const [i0, j0, iw, ih] = toGrid(0, 0, w, h), u = pc.u0 + (i0 + iw / 2) * cw, v = pc.v0 + (j0 + ih / 2) * cd, x = u * pc.block.ca - v * pc.block.sa, z = u * pc.block.sa + v * pc.block.ca; return !quiet.some(q => Math.hypot(x - q.x, z - q.z) < q.r); };
  const square = Math.abs(W - D) < 0.3 * Math.max(W, D) && Math.min(W, D) >= 200 && Math.max(W, D) <= 470;
  if (roll < 0.075 && square && fits(pc, (pc.u0 + pc.u1) / 2, (pc.v0 + pc.v1) / 2, Math.min(W, D) / 2 - 2)) { pc.kind = 'pivot'; add(0, 0, CX, CZ, 'pivot', PIVOT_CROPS[Math.floor(rand() * 5)]); }
  else if (roll < 0.19 && opens && CX >= yw + 2 && CZ >= yh + 2 && calm(yw, yh)) { pc.kind = 'farmstead'; add(0, 0, yw, yh, 'yard'); split(yw, 0, CX - yw, yh); split(0, yh, CX, CZ - yh); }
  else if (roll < 0.215 && opens && CZ >= ph + 2 && calm(CX, ph)) { pc.kind = 'pens'; add(0, 0, CX, ph, 'pens'); split(0, ph, CX, CZ - ph); }
  else if (roll < 0.47 && CX >= 2 && CZ >= 2) {   // border-strip flood irrigation: long narrow fields side by side
    pc.kind = 'strips'; const upright = rand() < 0.5, L = upright ? CX : CZ;
    for (let k = 0; k < L;) { let s = rand() < 0.6 ? 2 : 3; if (L - k - s < 2) s = L - k; if (upright) add(k, 0, s, CZ, 'field'); else add(0, k, CX, s, 'field'); k += s; }
  } else if (roll < 0.55) { pc.kind = 'big'; if (rand() < 0.5 || CZ < 4) add(0, 0, CX, CZ, 'field'); else { const hz = CZ >> 1; add(0, 0, CX, hz, 'field'); add(0, hz, CX, CZ - hz, 'field'); } }
  else { pc.kind = 'mixed'; split(0, 0, CX, CZ); }
}

/**
 * Lay out the farmland. bounds { x0, x1, z0, z1 }; valley(x, z) 0..1 (looked up every 16 m); roads [{ pts: [{ x, z }], half }]: every
 * road, track and drive (each becomes a block edge with a 5 m dirt shoulder and a 3 m ditch bank); wet [{ pts, half }]: creeks, half
 * taking in the banks and trees; sites: built places the fields keep clear of, discs { x, z, r } or rectangles { x0, x1, z0, z1 };
 * water(x, z) true on open water; quiet [{ x, z, r }]: no farmstead or pens within r of these. Returns the grid (id, cls, roadD,
 * siteD) and the pieces and fields; landAt() reads it.
 */
export function buildLand({ bounds, valley, roads = [], wet = [], sites = [], water = () => false, quiet = [], res = RES }) {
  const started = Date.now();
  const pad = 120;   // m round the valley's box: a whole field at the edge, turned with its roads, can reach past it
  const x0 = Math.floor((bounds.x0 - pad) / res) * res, z0 = Math.floor((bounds.z0 - pad) / res) * res;
  const nx = Math.ceil((bounds.x1 + pad - x0) / res), nz = Math.ceil((bounds.z1 + pad - z0) / res), N = nx * nz, G = { x0, z0, nx, nz, res };
  const cx = i => x0 + (i + 0.5) * res, cz = j => z0 + (j + 0.5) * res;
  const cellAt = (x, z) => { const i = Math.floor((x - x0) / res), j = Math.floor((z - z0) / res); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };

  // 1. the valley share and water, looked up every 16 m and blended between
  const cn = Math.ceil(nx * res / COARSE) + 2, cm = Math.ceil(nz * res / COARSE) + 2, CV = new Float32Array(cn * cm), CW = new Float32Array(cn * cm);
  for (let j = 0; j < cm; j++) for (let i = 0; i < cn; i++) { const x = x0 + i * COARSE, z = z0 + j * COARSE; CV[j * cn + i] = valley(x, z); CW[j * cn + i] = water(x, z) ? 1 : 0; }
  const coarse = (A, x, z) => {
    const fx = Math.min(cn - 1.0001, Math.max(0, (x - x0) / COARSE)), fz = Math.min(cm - 1.0001, Math.max(0, (z - z0) / COARSE)), i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * cn + i;
    return (A[k] * (1 - tx) + A[k + 1] * tx) * (1 - tz) + (A[k + cn] * (1 - tx) + A[k + cn + 1] * tx) * tz;
  };
  // 2. what each cell is
  const cls = new Uint8Array(N);
  for (let j = 0; j < nz; j++) {
    const fz = Math.min(cm - 1.0001, Math.max(0, (cz(j) - z0) / COARSE)), jj = fz | 0, tz = fz - jj, row = jj * cn;
    for (let i = 0; i < nx; i++) {
      const fx = Math.min(cn - 1.0001, (cx(i) - x0) / COARSE), ii = fx | 0, tx = fx - ii, k = row + ii;
      if ((CW[k] * (1 - tx) + CW[k + 1] * tx) * (1 - tz) + (CW[k + cn] * (1 - tx) + CW[k + cn + 1] * tx) * tz > 0.5) { cls[j * nx + i] = WATER; continue; }
      if ((CV[k] * (1 - tx) + CV[k + 1] * tx) * (1 - tz) + (CV[k + cn] * (1 - tx) + CV[k + cn + 1] * tx) * tz >= EDGE_IN) cls[j * nx + i] = FARM;
    }
  }
  // 3. built places and creeks (the fields keep a weedy margin round them), then every road with its shoulder and ditch bank
  const siteD = new Uint8Array(N).fill(FAR), roadD = new Uint8Array(N).fill(FAR), roadA = new Uint8Array(N);
  for (const s of sites) paintSite(G, cls, s, siteD);
  for (const c of wet) if (c.pts?.length > 1) paintLine(G, cls, thin(c.pts), c.half, siteD, null, 0, CREEK);
  for (const r of roads) if (r.pts?.length > 1) paintLine(G, cls, thin(r.pts), r.half, roadD, roadA, VERGE, ROAD);

  // 4. blocks: the pieces of farmland the roads, creeks and built places cut it into
  const lab = new Int32Array(N).fill(-1), queue = new Int32Array(N), sizes = [];
  for (let k0 = 0; k0 < N; k0++) {
    if (cls[k0] !== FARM || lab[k0] >= 0) continue;
    const id = sizes.length; let head = 0, tail = 1; queue[0] = k0; lab[k0] = id;
    while (head < tail) {
      const k = queue[head++], i = k % nx;
      if (i > 0 && cls[k - 1] === FARM && lab[k - 1] < 0) { lab[k - 1] = id; queue[tail++] = k - 1; }
      if (i < nx - 1 && cls[k + 1] === FARM && lab[k + 1] < 0) { lab[k + 1] = id; queue[tail++] = k + 1; }
      if (k >= nx && cls[k - nx] === FARM && lab[k - nx] < 0) { lab[k - nx] = id; queue[tail++] = k - nx; }
      if (k + nx < N && cls[k + nx] === FARM && lab[k + nx] < 0) { lab[k + nx] = id; queue[tail++] = k + nx; }
    }
    sizes.push(tail);
  }
  const big = new Int32Array(sizes.length).fill(-1), blocks = [];
  sizes.forEach((n, b) => { if (n * res * res >= MIN_BLOCK) { big[b] = blocks.length; blocks.push({ index: blocks.length, n }); } });
  const blockOf = k => { const b = lab[k]; return b < 0 ? -1 : big[b]; };

  // 5. each block's frame: lined up with the roads along its edge (their most common direction), else north-south
  const H = new Float32Array(blocks.length * 180);
  for (let k = 0; k < N; k++) {
    const B = blockOf(k); if (B < 0) continue;
    const i = k % nx, h = B * 180;
    if (i > 0 && cls[k - 1] === ROAD) H[h + roadA[k - 1]]++;
    if (i < nx - 1 && cls[k + 1] === ROAD) H[h + roadA[k + 1]]++;
    if (k >= nx && cls[k - nx] === ROAD) H[h + roadA[k - nx]]++;
    if (k + nx < N && cls[k + nx] === ROAD) H[h + roadA[k + nx]]++;
  }
  for (const B of blocks) {
    let best = 0, bestV = 0, total = 0; const h = B.index * 180;
    for (let a = 0; a < 180; a++) {
      total += H[h + a]; let s = 0;
      for (let d = -6; d <= 6; d++) s += H[h + ((a + d + 180) % 180)] * (7 - Math.abs(d));
      if (s > bestV) { bestV = s; best = a; }
    }
    let deg = total < 40 ? 0 : best / 2; if (deg < 3 || deg > 87) deg = 0;
    Object.assign(B, { deg, ca: Math.cos(deg * Math.PI / 180), sa: Math.sin(deg * Math.PI / 180), umin: Infinity, umax: -Infinity, vmin: Infinity, vmax: -Infinity });
  }
  for (let j = 0; j < nz; j++) {
    const z = cz(j);
    for (let i = 0; i < nx; i++) {
      const B = blockOf(j * nx + i); if (B < 0) continue;
      const b = blocks[B], x = cx(i), u = x * b.ca + z * b.sa, v = z * b.ca - x * b.sa;
      if (u < b.umin) b.umin = u; if (u > b.umax) b.umax = u; if (v < b.vmin) b.vmin = v; if (v > b.vmax) b.vmax = v;
    }
  }

  // 6. farm tracks: on lines every SPACING counted from the world's origin in the block's frame (so they carry on across a road into
  //    the next block lined up the same way), not near the block's edge, and not into a yard
  const nearBuilt = k => { const i = k % nx, j = (k - i) / nx; for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < nz && cls[jj * nx + ii] === BUILT) return true; } return false; };
  for (const B of blocks) {
    B.lines = [0, 1].map(axis => {
      const S = axis ? SPACING.v : SPACING.u, lo = axis ? B.vmin : B.umin, hi = axis ? B.vmax : B.umax, olo = axis ? B.umin : B.vmin, ohi = axis ? B.umax : B.vmax, out = [];
      for (let k = Math.ceil((lo + CLEAR * S) / S); k * S <= hi - CLEAR * S; k++) {
        const at = k * S; let hits = false;
        for (let o = olo; o <= ohi && !hits; o += res) {
          const u = axis ? o : at, v = axis ? at : o, c = cellAt(u * B.ca - v * B.sa, u * B.sa + v * B.ca);
          if (c >= 0 && blockOf(c) === B.index && nearBuilt(c)) hits = true;
        }
        if (hits) continue;
        const seed = Math.round(B.deg * 2) * 7 + axis;
        out.push({ at, k, canal: hash(k, seed, 51) < 0.3 ? (hash(k, seed, 52) < 0.5 ? 1 : -1) : 0 });
      }
      return out;
    });
  }
  // 7. pieces: the land between the tracks
  const pieces = [], pieceOf = queue; pieceOf.fill(-1);
  for (const B of blocks) {
    const [U, V] = B.lines; B.first = pieces.length; B.nu = U.length + 1; B.nv = V.length + 1;
    for (let iv = 0; iv < B.nv; iv++) for (let iu = 0; iu < B.nu; iu++) pieces.push({ block: B, iu, iv, n: 0, umin: Infinity, umax: -Infinity, vmin: Infinity, vmax: -Infinity });
  }
  for (let j = 0; j < nz; j++) {
    const z = cz(j);
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, Bi = blockOf(k); if (Bi < 0) continue;
      const B = blocks[Bi], x = cx(i), u = x * B.ca + z * B.sa, v = z * B.ca - x * B.sa, [U, V] = B.lines;
      let iu = 0; while (iu < U.length && U[iu].at < u) iu++;
      let iv = 0; while (iv < V.length && V[iv].at < v) iv++;
      const pi = B.first + iv * B.nu + iu, pc = pieces[pi]; pieceOf[k] = pi; pc.n++;
      if (u < pc.umin) pc.umin = u; if (u > pc.umax) pc.umax = u; if (v < pc.vmin) pc.vmin = v; if (v > pc.vmax) pc.vmax = v;
    }
  }
  const sidePoint = (pc, s, t, out) => {
    const B = pc.block, u = s < 2 ? (s ? pc.U1 + out : pc.U0 - out) : pc.U0 + (pc.U1 - pc.U0) * t, v = s < 2 ? pc.V0 + (pc.V1 - pc.V0) * t : (s === 3 ? pc.V1 + out : pc.V0 - out);
    return cellAt(u * B.ca - v * B.sa, u * B.sa + v * B.ca);
  };
  pieces.forEach(pc => {
    const [U, V] = pc.block.lines;
    if (pc.n * res * res < MIN_PIECE) { pc.dropped = true; return; }
    pc.U0 = pc.iu > 0 ? U[pc.iu - 1].at : pc.umin - res / 2; pc.U1 = pc.iu < U.length ? U[pc.iu].at : pc.umax + res / 2;
    pc.V0 = pc.iv > 0 ? V[pc.iv - 1].at : pc.vmin - res / 2; pc.V1 = pc.iv < V.length ? V[pc.iv].at : pc.vmax + res / 2;
    pc.track = [pc.iu > 0, pc.iu < U.length, pc.iv > 0, pc.iv < V.length];
    pc.canal = [pc.iu > 0 && U[pc.iu - 1].canal === 1, pc.iu < U.length && U[pc.iu].canal === -1, pc.iv > 0 && V[pc.iv - 1].canal === 1, pc.iv < V.length && V[pc.iv].canal === -1];
    const inset = s => (pc.track[s] ? TRACK / 2 : 0) + (pc.canal[s] ? CANAL : 0);
    pc.u0 = pc.U0 + inset(0); pc.u1 = pc.U1 - inset(1); pc.v0 = pc.V0 + inset(2); pc.v1 = pc.V1 - inset(3);
    pc.road = [0, 1, 2, 3].map(s => {   // is the land past this side a road? (the yard and pens face one)
      if (pc.track[s]) return false;
      let hit = 0; for (let t = 0.15; t < 0.86; t += 0.7 / 6) { const c = sidePoint(pc, s, t, 10); if (c >= 0 && (cls[c] === ROAD || roadD[c] < (VERGE + 6) * 4)) hit++; }
      return hit >= 3;
    });
  });
  // 8. the fields of each piece
  const parcels = [];
  const fits = (pc, mu, mv, r) => {   // a round field stays inside its own piece of land (no road across it)
    const B = pc.block, me = pieces.indexOf(pc);
    for (let a = 0; a < 24; a++) { const u = mu + Math.cos(a / 24 * Math.PI * 2) * r, v = mv + Math.sin(a / 24 * Math.PI * 2) * r, c = cellAt(u * B.ca - v * B.sa, u * B.sa + v * B.ca); if (c < 0 || pieceOf[c] !== me) return false; }
    return true;
  };
  pieces.forEach((pc, index) => { if (!pc.dropped) layFields(pc, index, parcels, fits, quiet); });
  parcels.forEach((p, i) => { p.index = i; });
  // 9. which field each cell is in (the strip along a track goes to the field beside it: the ground shader draws the track there)
  lab.fill(-1);
  for (let j = 0; j < nz; j++) {
    const z = cz(j);
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, pi = pieceOf[k]; if (pi < 0) continue;
      const pc = pieces[pi]; if (pc.dropped) continue;
      const B = pc.block, x = cx(i), u = x * B.ca + z * B.sa, v = z * B.ca - x * B.sa;
      let gi = Math.floor((u - pc.u0) / pc.cw), gj = Math.floor((v - pc.v0) / pc.cd);
      gi = gi < 0 ? 0 : gi >= pc.gx ? pc.gx - 1 : gi; gj = gj < 0 ? 0 : gj >= pc.gz ? pc.gz - 1 : gj;
      const p = pc.grid[gj * pc.gx + gi]; lab[k] = p.index; p.cells++; p.sx += x; p.sz += z;
    }
  }
  // 9b. a field a road cuts in two (a road that ends inside its block) is two fields, each with its own crop
  const seen = new Uint8Array(N);
  for (let k0 = 0; k0 < N; k0++) {
    const pi = lab[k0]; if (pi < 0 || seen[k0]) continue;
    let head = 0, tail = 1, sx = 0, sz = 0; queue[0] = k0; seen[k0] = 1;
    while (head < tail) {
      const k = queue[head++], i = k % nx; sx += cx(i); sz += cz((k - i) / nx);
      if (i > 0 && lab[k - 1] === pi && !seen[k - 1]) { seen[k - 1] = 1; queue[tail++] = k - 1; }
      if (i < nx - 1 && lab[k + 1] === pi && !seen[k + 1]) { seen[k + 1] = 1; queue[tail++] = k + 1; }
      if (k >= nx && lab[k - nx] === pi && !seen[k - nx]) { seen[k - nx] = 1; queue[tail++] = k - nx; }
      if (k + nx < N && lab[k + nx] === pi && !seen[k + nx]) { seen[k + nx] = 1; queue[tail++] = k + nx; }
    }
    const p = parcels[pi];
    if (!p.found) { Object.assign(p, { found: true, cells: tail, sx, sz }); continue; }   // its first part keeps it
    const seed = Math.floor(hash(pi, parcels.length, 49) * 1e9);
    const q = { ...p, n: p.piece.parcels.length, seed, cells: tail, sx, sz, crop: p.type === 'field' ? pickCrop(hash(seed, 3, 46)) : p.crop, shift: Math.round((hash(seed, 4, 47) - 0.5) * 36), index: parcels.length };
    parcels.push(q); p.piece.parcels.push(q);
    for (let t = 0; t < tail; t++) lab[queue[t]] = q.index;
  }
  // 10. a field a road cuts down to a sliver goes back to weeds; one mostly outside the valley goes; the rest are kept whole, out to
  //     their straight edges (filled out over the open ground past the farmland's soft edge, not across a road)
  for (const p of parcels) {   // (judged by the middle of its own ground: a field wrapped round a yard has the yard in its middle)
    const B = p.piece.block, mu = (p.u0 + p.u1) / 2, mv = (p.v0 + p.v1) / 2, area = (p.u1 - p.u0) * (p.v1 - p.v0);
    p.x = mu * B.ca - mv * B.sa; p.z = mu * B.sa + mv * B.ca; p.area = area;
    const c = cellAt(p.x, p.z), openDesert = c < 0 || (cls[c] === OUT && coarse(CV, p.x, p.z) < KEEP);   // (its middle may be a yard or road: not desert)
    const cx0 = p.sx / p.cells, cz0 = p.sz / p.cells, cc = p.cells ? cellAt(cx0, cz0) : -1;
    // a field wrapped right round a built place (Walt's yard) has that place as its middle: judge it by points on its own ground instead
    const ownIn = ([a, b]) => { const u = p.u0 + (p.u1 - p.u0) * a, v = p.v0 + (p.v1 - p.v0) * b, x = u * B.ca - v * B.sa, z = u * B.sa + v * B.ca, k = cellAt(x, z); return k >= 0 && lab[k] === p.index && coarse(CV, x, z) >= KEEP; };
    const ringed = cc >= 0 && cls[cc] === BUILT && [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]].filter(ownIn).length >= 4;
    const out = !p.cells || openDesert || (coarse(CV, cx0, cz0) < KEEP && !ringed), small = p.cells * res * res < Math.max(MIN_FIELD, area * 0.25);
    p.dropped = out || small; p.fallow = small && !out;
  }
  // 10a. a field that reaches the water or the beach is left out whole (open ground, not weeds): the farmland ends in straight field
  //      edges there, not in the water's 16 m steps
  for (const p of parcels) {
    if (p.dropped) continue;
    const B = p.piece.block;
    wet: for (let u = p.u0 + 1; u < p.u1; u += 4) for (let v = p.v0 + 1; v < p.v1; v += 4) { const c = cellAt(u * B.ca - v * B.sa, u * B.sa + v * B.ca); if (c >= 0 && cls[c] === WATER) { p.dropped = true; p.fallow = false; break wet; } }
  }
  for (const p of parcels) {
    if (p.dropped) continue;
    const B = p.piece.block, m = res, corners = [[p.u0 - m, p.v0 - m], [p.u1 + m, p.v0 - m], [p.u0 - m, p.v1 + m], [p.u1 + m, p.v1 + m]].map(([u, v]) => [u * B.ca - v * B.sa, u * B.sa + v * B.ca]);
    const i0 = Math.max(0, Math.floor((Math.min(...corners.map(c => c[0])) - x0) / res)), i1 = Math.min(nx - 1, Math.floor((Math.max(...corners.map(c => c[0])) - x0) / res));
    const j0 = Math.max(0, Math.floor((Math.min(...corners.map(c => c[1])) - z0) / res)), j1 = Math.min(nz - 1, Math.floor((Math.max(...corners.map(c => c[1])) - z0) / res));
    const inRect = k => { const i = k % nx, j = (k - i) / nx, x = cx(i), z = cz(j), u = x * B.ca + z * B.sa, v = z * B.ca - x * B.sa; return u > p.u0 - m && u < p.u1 + m && v > p.v0 - m && v < p.v1 + m; };
    let head = 0, tail = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (lab[k] === p.index) queue[tail++] = k; }
    while (head < tail) {
      const k = queue[head++], i = k % nx;
      for (const c of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k >= nx ? k - nx : -1, k + nx < N ? k + nx : -1]) {
        if (c < 0 || cls[c] !== OUT || lab[c] >= 0 || roadD[c] < (VERGE + 1) * 4 || siteD[c] < 12 || !inRect(c)) continue;
        lab[c] = p.index; queue[tail++] = c;
      }
    }
  }
  // 11. number the kept fields 1.. (0: no field)
  const kept = parcels.filter(p => !p.dropped), ids = new Int32Array(parcels.length);
  if (kept.length >= FALLOW) throw new Error('landLayout: too many fields');
  kept.forEach((p, i) => { p.id = i + 1; ids[p.index] = p.id; });
  // the sides a field shares with the next field of its piece get a dirt lane (each field has half); not round a farmyard or pens
  const shut = q => !q || q.type === 'yard' || q.type === 'pens';
  for (const p of kept) {
    const pc = p.piece, { gx, gz, cw, cd, grid } = pc, i0 = Math.round((p.u0 - pc.u0) / cw), i1 = Math.round((p.u1 - pc.u0) / cw), j0 = Math.round((p.v0 - pc.v0) / cd), j1 = Math.round((p.v1 - pc.v0) / cd);
    const across = (s) => { const out = []; if (s < 2) { const i = s ? i1 : i0 - 1; if (i < 0 || i >= gx) return null; for (let j = j0; j < j1; j++) out.push(grid[j * gx + i]); } else { const j = s === 3 ? j1 : j0 - 1; if (j < 0 || j >= gz) return null; for (let i = i0; i < i1; i++) out.push(grid[j * gx + i]); } return out; };
    p.inner = [0, 1, 2, 3].map(s => { if (shut(p)) return false; const n = grid && across(s); return !!n && n.length > 0 && !n.some(shut); });
  }
  for (const p of parcels) if (p.fallow) ids[p.index] = FALLOW;
  const id = new Uint16Array(N);
  for (let k = 0; k < N; k++) { const pi = lab[k]; if (pi >= 0) id[k] = ids[pi]; else if (cls[k] === FARM) id[k] = FALLOW; }   // (a corner too small for a field)
  const live = pieces.filter(pc => !pc.dropped && pc.parcels);
  live.forEach((pc, i) => { pc.parcels = pc.parcels.filter(p => !p.dropped); pc.index = i; pc.grid = null; });
  const tiles = new Map(), T = 256;
  for (const pc of live) {
    const B = pc.block, xs = [], zs = [];
    for (const [u, v] of [[pc.U0, pc.V0], [pc.U1, pc.V0], [pc.U0, pc.V1], [pc.U1, pc.V1]]) { xs.push(u * B.ca - v * B.sa); zs.push(u * B.sa + v * B.ca); }
    pc.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    pc.x = (pc.box[0] + pc.box[1]) / 2; pc.z = (pc.box[2] + pc.box[3]) / 2;
    for (let tx = Math.floor(pc.box[0] / T); tx <= Math.floor(pc.box[1] / T); tx++) for (let tz = Math.floor(pc.box[2] / T); tz <= Math.floor(pc.box[3] / T); tz++) {
      const key = tx * 65536 + tz; (tiles.get(key) || tiles.set(key, []).get(key)).push(pc);
    }
  }
  return { x0, z0, nx, nz, res, id, cls, roadD, siteD, parcels: kept, pieces: live, blocks, tiles, tile: T, ms: Date.now() - started };
}

/** what is at (x, z): null off the farmland, else { parcel (null on a road's verge), part: track (lane: true on a lane between two
 *  fields) / canal / verge / bank / corner /
 *  field, edge (m to the field's edge), u, v (the block's frame), roadE, siteE (m to a road's edge, to a built place or creek) } */
export function landAt(L, x, z) {
  const i = Math.floor((x - L.x0) / L.res), j = Math.floor((z - L.z0) / L.res);
  if (i < 0 || j < 0 || i >= L.nx || j >= L.nz) return null;
  const k = j * L.nx + i, id = L.id[k], roadE = L.roadD[k] / 4, siteE = L.siteD[k] / 4;
  const verge = { parcel: null, part: 'verge', edge: 0, roadE, siteE };
  if (!id) return L.cls[k] === ROAD ? verge : null;
  if (id === FALLOW) return verge;   // a weedy corner
  const p = L.parcels[id - 1], pc = p.piece, B = pc.block, u = x * B.ca + z * B.sa, v = z * B.ca - x * B.sa;
  const ds = [u - pc.U0, pc.U1 - u, v - pc.V0, pc.V1 - v];
  for (let s = 0; s < 4; s++) if (ds[s] < 0 && !pc.track[s]) return roadE < VERGE + 1 ? verge : null;   // past the farmland's straight edge
  let part = null;
  for (let s = 0; s < 4; s++) if (pc.track[s] && Math.abs(ds[s]) < TRACK / 2) part = 'track';
  if (!part) for (let s = 0; s < 4; s++) if (pc.canal[s] && ds[s] < TRACK / 2 + CANAL) part = 'canal';
  if (!part && roadE < VERGE) part = 'verge';
  const de = [u - p.u0, p.u1 - u, v - p.v0, p.v1 - v]; let lane = false;
  if (p.inner) for (let s = 0; s < 4; s++) if (p.inner[s]) { if (!part && de[s] < LANE / 2 && siteE >= LANE_CLEAR) { part = 'track'; lane = true; } de[s] -= LANE / 2; }   // the lane to the next field (not up to a yard or creek)
  let edge = Math.min(de[0], de[1], de[2], de[3], roadE - VERGE, siteE - 2);
  if (!part && p.type === 'pivot') { const r = Math.min(p.u1 - p.u0, p.v1 - p.v0) / 2 - 6; edge = r - Math.hypot(u - (p.u0 + p.u1) / 2, v - (p.v0 + p.v1) / 2); if (edge < 0) part = 'corner'; }
  if (!part) part = edge < BANK && p.type !== 'yard' ? 'bank' : 'field';
  return { parcel: p, part, edge, u, v, roadE, siteE, lane };
}
/** is there farmland (a field, or a road's verge in the fields) within r m of (x, z)? (for the terrain's per-vertex farm weight) */
export function landNear(L, x, z, r = 6) {
  for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) {
    const i = Math.floor((x + dx - L.x0) / L.res), j = Math.floor((z + dz - L.z0) / L.res);
    if (i < 0 || j < 0 || i >= L.nx || j >= L.nz) continue;
    const k = j * L.nx + i; if (L.id[k] || L.cls[k] === ROAD) return true;
  }
  return false;
}
/** frame (u, v) of a block -> world [x, z] */
export const frameToWorld = (B, u, v) => [u * B.ca - v * B.sa, u * B.sa + v * B.ca];
/** a yard's or pens' own frame: (lx along the side it faces, lz back from it) -> world { x, z } and the turn (rotation.y) of something
 *  lined up with that side */
export function yardFrame(p) {
  const B = p.piece.block, f = p.front, W = p.width;
  const origin = f === 2 ? [p.u0, p.v0] : f === 3 ? [p.u1, p.v1] : f === 0 ? [p.u0, p.v1] : [p.u1, p.v0];
  const X = f === 2 ? [1, 0] : f === 3 ? [-1, 0] : f === 0 ? [0, -1] : [0, 1], Z = [-X[1], X[0]];
  const turn = -(Math.atan2(B.sa, B.ca) + Math.atan2(X[1], X[0]));
  return {
    turn, width: W, depth: p.depth,
    at(lx, lz) { const sx = p.flip ? W - lx : lx, u = origin[0] + X[0] * sx + Z[0] * lz, v = origin[1] + X[1] * sx + Z[1] * lz, [x, z] = frameToWorld(B, u, v); return { x, z }; },
    local(x, z) { const u = x * B.ca + z * B.sa - origin[0], v = z * B.ca - x * B.sa - origin[1], sx = u * X[0] + v * X[1]; return { lx: p.flip ? W - sx : sx, lz: u * Z[0] + v * Z[1] }; },
  };
}
