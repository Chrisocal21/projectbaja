// The farm ground's lookup textures (read by the terrain shader: farmShader.js): one texel per 42 x 32 m cell round you, saying
// which parcel the cell belongs to and what its crop looks like today. The shader draws rows, banks, tracks and canals from that,
// so the fields stay sharp from the driver's seat and from high up, and a new day only means rewriting these small textures.
import * as THREE from 'three';
import { CELL, BLOCK, parcelOfCell, canalNorth, canalWest } from './farmLayout.js';
import { cropState, MIX } from './farmCrops.js';

export const FARM_TEX = { w: 256, h: 320 };   // 10.7 x 10.2 km: wider than you can see
const N = FARM_TEX.w * FARM_TEX.h;
const SHAPE = { field: 0, pivot: 1, yard: 2, pens: 3, orchard: 4 };

function dataTexture(srgb) {
  const t = new THREE.DataTexture(new Uint8Array(N * 4), FARM_TEX.w, FARM_TEX.h);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const farmUniforms = { tFarmA: { value: dataTexture(true) }, tFarmB: { value: dataTexture(false) }, tFarmC: { value: dataTexture(false) }, tFarmD: { value: dataTexture(true) }, uFarmOn: { value: 0 } };

const wrap = (v, n) => ((v % n) + n) % n;
/** the crop on the far side when a road splits a field: always a different one */
const otherCrop = p => { const list = MIX.filter(([id]) => id !== p.crop); return list[(p.seed >> 5) % list.length][0]; };
/** write one cell (ci, cj) for the day */
function writeCell(ci, cj, day, states, A, B, C, D) {
  const p = parcelOfCell(ci, cj), k = (wrap(cj, FARM_TEX.h) * FARM_TEX.w + wrap(ci, FARM_TEX.w)) * 4;
  let s = null;
  let o = null;
  if (p.crop) {
    let pair = states.get(p.id);
    if (!pair) states.set(p.id, pair = [cropState(p.crop, day + p.shift), p.type === 'field' ? cropState(otherCrop(p), day - p.shift) : null]);
    [s, o] = pair;
  }
  D[k] = o ? o.rgb[0] : 150; D[k + 1] = o ? o.rgb[1] : 128; D[k + 2] = o ? o.rgb[2] : 96; D[k + 3] = o ? Math.round(o.cover * 255) : 0;
  const li = ci - p.bx * BLOCK.nx - p.i0, lj = cj - p.bz * BLOCK.nz - p.j0;
  A[k] = s ? s.rgb[0] : 150; A[k + 1] = s ? s.rgb[1] : 128; A[k + 2] = s ? s.rgb[2] : 96; A[k + 3] = s ? Math.round(s.cover * 255) : 0;
  B[k] = li; B[k + 1] = lj; B[k + 2] = p.w; B[k + 3] = p.h;
  C[k] = p.type === 'orchard' && p.crop === 'dates' ? 5 : SHAPE[p.type];
  C[k + 1] = (p.rowsAlongX ? 1 : 0) | (canalNorth(p.bz) ? 2 : 0) | (canalWest(p.bx) ? 4 : 0);
  C[k + 2] = (s ? s.style : 0) + 4 * (o ? o.style : 0); C[k + 3] = p.seed % 256;
}

/** a job that fills the window centred on (x, z) in slices: call step(ms) until it returns true, then the textures are live */
export function farmFill(x, z, day) {
  const c0 = Math.floor(x / CELL.w) - FARM_TEX.w / 2, r0 = Math.floor(z / CELL.d) - FARM_TEX.h / 2, states = new Map();
  const [A, B, C, D] = ['tFarmA', 'tFarmB', 'tFarmC', 'tFarmD'].map(n => farmUniforms[n].value.image.data);
  let row = 0;
  return {
    x, z, day,
    step(ms = Infinity) {
      const until = performance.now() + ms;
      while (row < FARM_TEX.h) {
        for (let i = 0; i < FARM_TEX.w; i++) writeCell(c0 + i, r0 + row, day, states, A, B, C, D);
        row++;
        if (performance.now() >= until) break;
      }
      if (row < FARM_TEX.h) return false;
      for (const n of ['tFarmA', 'tFarmB', 'tFarmC', 'tFarmD']) farmUniforms[n].value.needsUpdate = true;
      farmUniforms.uFarmOn.value = 1; return true;
    },
  };
}
