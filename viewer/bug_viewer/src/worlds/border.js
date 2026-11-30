// The real border slice (docs/WORLD_MAP.md, PROPOSAL): heights and water from public/terrain/border.png, made by
// assets/pipeline/west_dem.py from public elevation data. Game metres, origin = Walt's Garage (Imperial Valley), north = -z.
// makeBorder() is pure (testable in node); loadBorder() fetches the file once in the browser.
import { SURFACES } from './kit.js';

export const SEA_Y = 0;   // the ocean surface
const SEA_FLOOR = -30;    // outside the data box: open sea

/** meta = border.json, H = Float32Array heights (m), M = Uint8Array mask (bit0 sea, bit1 Salton Sea) */
export function makeBorder(meta, H, M) {
  const { nx, nz, cell, x0, z0 } = meta, lakeY = meta.lakeLevel;
  // The Salton Sea's mask is whole data cells, so its edge is a staircase and the waterline zigzags. Spread each lake cell over its
  // neighbours (a Gaussian about 1.2 cells wide) into a smooth 0..1 "how much lake" field LK: the shore is where it is one half.
  // The data's lake is flat at its own surface, so the ground follows the field: the bed 1.5 m down in open water (as before),
  // rising through the water level on the half line to a shallow beach that meets the real land (all of it 0.9 m+ above the water).
  const LK = new Uint8Array(nx * nz), LR = 3, LS = 1.2, lw = [];
  let lsum = 0; for (let dj = -LR; dj <= LR; dj++) for (let di = -LR; di <= LR; di++) { const w = Math.exp(-(di * di + dj * dj) / (2 * LS * LS)); lw.push(w); lsum += w; }
  // only the sea itself: the data's few stray lake specks elsewhere (a handful of cells each, some in the LA harbour) stay as they were
  const seen = new Uint8Array(nx * nz), big = [];
  for (let k0 = 0; k0 < M.length; k0++) if ((M[k0] & 2) && !seen[k0]) {
    const comp = [k0]; seen[k0] = 1;
    for (let n = 0; n < comp.length; n++) { const k = comp[n], i = k % nx; for (const q of [i > 0 && k - 1, i < nx - 1 && k + 1, k - nx, k + nx]) if (q !== false && q >= 0 && q < M.length && (M[q] & 2) && !seen[q]) { seen[q] = 1; comp.push(q); } }
    if (comp.length >= 200) big.push(...comp); else for (const k of comp) { LK[k] = 255; H[k] = Math.min(H[k], lakeY - 1.5); }
  }
  const acc = new Map();
  for (const k of big) {
    const i = k % nx, j = (k - i) / nx; let n = 0;
    for (let dj = -LR; dj <= LR; dj++) for (let di = -LR; di <= LR; di++, n++) { const a = i + di, c = j + dj; if (a >= 0 && c >= 0 && a < nx && c < nz) { const q = c * nx + a; acc.set(q, (acc.get(q) || 0) + lw[n] / lsum); } }
  }
  for (const [k, v] of acc) { const s = Math.min(1, v); LK[k] = Math.round(s * 255); H[k] = Math.min(H[k], lakeY + 3 * (0.5 - s)); }
  const x1 = x0 + (nx - 1) * cell, z1 = z0 + (nz - 1) * cell;
  const at = (i, j) => H[j * nx + i];
  // Distance to marine water in map metres. Build once so vegetation and
  // terrain tiles can sample the same coastal belt without neighbourhood scans.
  const marine = Float32Array.from(M, mask => mask & 1 ? 0 : 3200);
  for (const dir of [1,-1]) {
    for (let n=0; n<marine.length; n++) {
      const k = dir === 1 ? n : marine.length-1-n, i=k%nx, j=Math.floor(k/nx);
      const prevRow=j-dir >= 0 && j-dir < nz;
      if (prevRow) marine[k]=Math.min(marine[k],marine[k-dir*nx]+cell);
      if (i-dir >= 0 && i-dir < nx) marine[k]=Math.min(marine[k],marine[k-dir]+cell);
      if (prevRow) for (const side of [-1,1]) if (i+side >= 0 && i+side < nx)
        marine[k]=Math.min(marine[k],marine[k-dir*nx+side]+cell*Math.SQRT2);
    }
  }
  function coastalGrowth(x,z) {
    const fx=(x-x0)/cell, fz=(z-z0)/cell, i=Math.floor(fx), j=Math.floor(fz);
    if (i<0 || j<0 || i+1>=nx || j+1>=nz) return 0;
    const k=j*nx+i, u=fx-i, v=fz-j;
    const d=(marine[k]*(1-u)+marine[k+1]*u)*(1-v)+(marine[k+nx]*(1-u)+marine[k+nx+1]*u)*v;
    const t=Math.max(0,1-d/3200);
    return t*t*(3-2*t);
  }
  /** ground height, bilinear between the data cells */
  function heightAt(x, z) {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx > nx - 1 || fz > nz - 1) return SEA_FLOOR;
    const i = Math.min(nx - 2, fx | 0), j = Math.min(nz - 2, fz | 0), tx = fx - i, tz = fz - j;
    return (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - tz) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * tz;
  }
  /** mask bits at the nearest cell (outside the box: sea) */
  function maskAt(x, z) {
    const i = Math.round((x - x0) / cell), j = Math.round((z - z0) / cell);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return 1;
    return M[j * nx + i];
  }
  /** 0..1, bilinear: how much of (x, z) is the Salton Sea (one half on the shoreline) */
  function lakeAt(x, z) {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx > nx - 1 || fz > nz - 1) return 0;
    const i = Math.min(nx - 2, fx | 0), j = Math.min(nz - 2, fz | 0), k = j * nx + i, tx = fx - i, tz = fz - j;
    if (!(LK[k] | LK[k + 1] | LK[k + nx] | LK[k + nx + 1])) return 0;
    return ((LK[k] * (1 - tx) + LK[k + 1] * tx) * (1 - tz) + (LK[k + nx] * (1 - tx) + LK[k + nx + 1] * tx) * tz) / 255;
  }
  /** the water surface over (x, z), or null: the ocean at SEA_Y, the Salton Sea at its own level (below sea level). The lake's
   *  edge follows the smoothed ground, so it is under water inside the shoreline and wet sand for a few metres up the beach */
  function waterAt(x, z) {
    const m = maskAt(x, z), h = heightAt(x, z);
    if ((m & 1) && h < SEA_Y) return SEA_Y;
    if (h < lakeY + 0.3 && ((m & 2) || lakeAt(x, z) > 0.05)) return lakeY;
    return null;
  }
  /** Sand carried inland from a mapped shoreline, fading with distance and elevation. */
  function shoreAt(x, z) {
    const h = heightAt(x, z);
    if (h > 12) return 0;
    const around = [[0, 0], [80, 0], [-80, 0], [0, 80], [0, -80]]
      .map(([dx, dz]) => maskAt(x + dx, z + dz));
    const lakeNearby = around.some(mask => mask & 2);
    const bit = lakeNearby ? 2 : 1;
    if (!around.some(mask => mask & bit)) return 0;
    const level = bit === 2 ? lakeY : SEA_Y;
    if (h > level + 12 || h < level - 3) return 0;
    let proximity = 0;
    for (const radius of [20, 40, 80]) {
      const near = [[radius, 0], [-radius, 0], [0, radius], [0, -radius]]
        .some(([dx, dz]) => maskAt(x + dx, z + dz) & bit);
      if (near) { proximity = 1 - radius / 120; break; }
    }
    if (maskAt(x, z) & bit) proximity = 1;
    const rise = Math.max(0, Math.min(1, (level + 12 - h) / 10));
    return proximity * rise;
  }
  /** Broad, feathered ground regions derived from the real map's geography and relief. */
  function regionAt(x, z) {
    const h = heightAt(x, z);
    const south = Math.max(0, Math.min(1, (z - 4500) / 7000));
    const basin = Math.max(0, Math.min(1, (95 - h) / 95));
    return { south, coastalGrowth: coastalGrowth(x,z), basin: basin * (1 - south * 0.35), coast: shoreAt(x, z) };
  }
  /** PROPOSAL ground rules until real biomes come in (step 6): water, beach sand, rock on steep ground, high-country dirt, desert scrub */
  function surfaceAt(x, z) {
    const h = heightAt(x, z), w = waterAt(x, z);
    if (w != null && h < w - 0.4) return SURFACES.water;
    const slope = (Math.abs(heightAt(x + 4, z) - heightAt(x - 4, z)) + Math.abs(heightAt(x, z + 4) - heightAt(x, z - 4))) / 8;
    if (slope > 0.55) return SURFACES.rock;
    if (w != null || shoreAt(x, z) > 0.35) return SURFACES.sand;
    if (h > 180) return slope > 0.3 ? SURFACES.rock : SURFACES.dirt;
    return SURFACES.scrub;
  }
  return { meta, bounds: { x0, x1, z0, z1 }, heightAt, maskAt, waterAt, lakeAt, lakeField: LK, shoreAt, coastalGrowth, regionAt, surfaceAt, lakeY };
}

let data = null, pending = null;
/** fetch + decode border.png once; resolves to the makeBorder() object (browser only) */
export function loadBorder() {
  if (data) return Promise.resolve(data);
  return pending || (pending = (async () => {
    const meta = await (await fetch('/terrain/border.json')).json();
    const blob = await (await fetch('/terrain/' + meta.file)).blob();
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, bmp.width, bmp.height).data, n = meta.nx * meta.nz, H = new Float32Array(n), M = new Uint8Array(n);
    for (let k = 0; k < n; k++) { H[k] = (px[k * 4] * 256 + px[k * 4 + 1] - 32768) / 10; M[k] = Math.round(px[k * 4 + 2] / 100); }
    data = makeBorder(meta, H, M); return data;
  })());
}
/** the loaded world, or null while it is still loading */
export const border = () => data;
