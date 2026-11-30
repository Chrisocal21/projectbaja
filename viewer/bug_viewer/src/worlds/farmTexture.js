// The farm ground's textures (read by the terrain shader: farmShader.js). The layout (landLayout.js) goes up once: one texel per
// 2 m cell saying which field it is in (red, green) and how far it is from a road's edge and from a built place or creek (blue,
// alpha, blended between texels so the edges are smooth). Each field has a row in a small table: its frame, its piece of land
// (with the farm tracks and canals along its sides), its own rectangle, and what its crop looks like today. A new day only means
// rewriting the crop part of the table.
import * as THREE from 'three';
import { cropState } from './farmCrops.js';
import { SHAPE } from './landLayout.js';

export const PER_ROW = 256, TEXELS = 5;   // fields per table row, texels per field
const placeholder = (data, type) => { const t = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat, type); t.needsUpdate = true; return t; };
export const farmUniforms = {
  tLand: { value: placeholder(new Uint8Array(4), THREE.UnsignedByteType) },
  tParcel: { value: placeholder(new Float32Array(4), THREE.FloatType) },
  uLand: { value: new THREE.Vector4(0, 0, 2, 0) },   // x0, z0, metres a cell, on
  uLandN: { value: new THREE.Vector2(1, 1) },        // cells across, down
};

const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
let up = null;
/** send a layout to the shader (once), then the crops of this day of the year */
export function showLand(L, day) {
  if (up?.L !== L) {
    const N = L.nx * L.nz, img = new Uint8Array(N * 4);
    for (let k = 0; k < N; k++) { const id = L.id[k], o = k * 4; img[o] = id & 255; img[o + 1] = id >> 8; img[o + 2] = L.roadD[k]; img[o + 3] = L.siteD[k]; }
    const land = new THREE.DataTexture(img, L.nx, L.nz, THREE.RGBAFormat, THREE.UnsignedByteType);
    land.magFilter = land.minFilter = THREE.LinearFilter; land.generateMipmaps = false; land.needsUpdate = true;
    const rows = Math.ceil((L.parcels.length + 1) / PER_ROW), table = new Float32Array(PER_ROW * TEXELS * rows * 4);
    for (const p of L.parcels) {
      const pc = p.piece, B = pc.block, o = ((p.id % PER_ROW) * TEXELS + Math.floor(p.id / PER_ROW) * PER_ROW * TEXELS) * 4;
      const shape = p.type === 'orchard' && p.crop === 'dates' ? 5 : SHAPE[p.type];
      let flags = 0; for (let s = 0; s < 4; s++) { if (pc.track[s]) flags |= 1 << s; if (pc.canal[s]) flags |= 16 << s; if (p.inner?.[s]) flags |= 256 << s; }
      table.set([B.ca, B.sa, shape + (p.rowsAlongU ? 8 : 0), flags, pc.U0, pc.V0, pc.U1, pc.V1, p.u0, p.v0, p.u1, p.v1], o);
      table[o + 17] = (p.seed % 256) / 255;   // its tone, and where a pivot's arm stands
    }
    const tex = new THREE.DataTexture(table, PER_ROW * TEXELS, rows, THREE.RGBAFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    farmUniforms.tLand.value.dispose(); farmUniforms.tParcel.value.dispose();
    farmUniforms.tLand.value = land; farmUniforms.tParcel.value = tex;
    farmUniforms.uLand.value.set(L.x0, L.z0, L.res, 1); farmUniforms.uLandN.value.set(L.nx, L.nz);
    up = { L, table, tex, day: null };
  }
  if (up.day === day) return;
  const { table, tex } = up;
  for (const p of L.parcels) {
    const o = ((p.id % PER_ROW) * TEXELS + Math.floor(p.id / PER_ROW) * PER_ROW * TEXELS) * 4, s = p.crop ? cropState(p.crop, day + p.shift) : null;
    table[o + 12] = lin(s ? s.rgb[0] : 150); table[o + 13] = lin(s ? s.rgb[1] : 128); table[o + 14] = lin(s ? s.rgb[2] : 96); table[o + 15] = s ? s.cover : 0;
    table[o + 16] = s ? s.style : 0;
  }
  tex.needsUpdate = true; up.day = day;
}
