// El Centro, first version (worlds/elCentro.js has the plan): Main Street's storefronts with their sidewalk overhangs, the homes on
// the side streets with lawns, driveways, carports and yard walls, palms and shade trees, and the water tower by I-8. Low-polygon
// shapes made here, merged into a few meshes (one draw call each). Shop windows and porch lights glow after dark. PROPOSAL look.
import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height, EC_SPINE } from './county.js';
import { townPlan, lotToWorld, WATER_TOWER, STREET_HALF, WALK, schoolPlan, schoolLines } from './elCentro.js';
import { TRUNKS } from './biomes/trunks.js';
import { clockHour } from '../game/clock.js';
import { dayPhase } from './clock.js';
import { partsOf, Instances } from './Flora.jsx';

// World plan G (Dec 6): Main Street's shops are ChatGPT's storefront models (ELC_Store{1,2}_{8,10,12}m.glb: 16 m deep, front face at +8),
// the nearest width stretched to the lot, the depth to the lot's; wall, trim and awning coloured per shop. The town never moves, so all
// 42 are baked into one mesh (colours in the vertices; as separate instanced models they cost ~3 fps on Main Street), and the lit
// shops' windows into the night-glow mesh as before. ?oldtown draws the old boxes.
const OLD_TOWN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldtown');
const AWNINGS = ['#7c3b30', '#2f5a4c', '#33506e', '#8a6c3c', '#5c4060', '#6f7a3e'];   // PROPOSAL colours
// The homes likewise (ELC_House_Hip / _Gable.glb, walls 11.2 x 9.5 m, stretched to each house), with their own wall and roof colours.
const STORE_TINT = { WallPaint: 'color', Trim: 'trim', Awning: 'awnColor', RoofPaint: 'roof' };
const STORE_FILES = [...['1_8', '1_10', '1_12', '2_8', '2_10', '2_12'].map(k => `/models/ELC_Store${k}m.glb`), '/models/ELC_House_Hip.glb', '/models/ELC_House_Gable.glb'];

function paint(g, color) {
  const out = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out;
}
const strip = g => { g.deleteAttribute('uv'); return g; };
const box = (w, h, d, x, y, z, color) => strip(paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color));
const quad = (w, h, x, y, z, color) => strip(paint(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), color));   // faces +z
const tube = (r1, r2, h, x, y, z, color, sides = 8) => strip(paint(new THREE.CylinderGeometry(r1, r2, h, sides).translate(x, y + h / 2, z), color));
/** a pitched roof along x (w long, d deep), eaves at y */
function gable(w, d, rise, y, color) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, rise); s.closePath();
  return strip(paint(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(0, y, 0), color));
}
/** a low hipped roof (a four-sided pyramid stretched over the house) */
const hip = (w, d, rise, y, color) => strip(paint(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(w, rise, d).translate(0, y + rise / 2, 0), color));
/** place lot-local geometry (local +z faces the street) at a world point and yaw */
const place = (g, x, y, z, ry) => g.rotateY(ry).translate(x, y, z);

// ---------------- the shop signs: one canvas, a row per shop word ----------------
const SIGN_ROWS = 26;   // the shop words, and SCHOOL
function signAtlas(words) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64 * SIGN_ROWS;
  const g = c.getContext('2d');
  words.forEach((w, i) => {
    const y = i * 64; g.fillStyle = ['#f3ead2', '#1f2b33', '#7a2f26', '#2f4a63', '#efe2b8', '#3f5a3a'][i % 6]; g.fillRect(0, y, 512, 64);
    g.fillStyle = i % 6 === 0 || i % 6 === 4 ? '#3a2a20' : '#f6efd8'; g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(w, 256, y + 34, 480);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** a sign quad (faces +z) showing atlas row `row` */
function signQuad(w, h, x, y, z, row) {
  const g = new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / SIGN_ROWS);
  return g;
}

function nameTexture(text) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#d9dcd6'; g.fillRect(0, 0, 2048, 256);
  g.fillStyle = '#9ea3a0'; g.fillRect(0, 0, 2048, 10); g.fillRect(0, 246, 2048, 10);
  g.fillStyle = '#2f4a63'; g.font = 'bold 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const u of [0.5, 0]) for (const dx of u ? [0] : [0, 2048]) g.fillText(text, u * 2048 + dx, 136, 700);   // facing I-8 (south) and the town (north)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** a sidewalk slab following the ground: its top 0.12 m up, with the curb face on the street side and the back edge sunk in */
function walkSlab(w) {
  const alongX = w.x1 - w.x0 >= w.z1 - w.z0, L = alongX ? w.x1 - w.x0 : w.z1 - w.z0, n = Math.max(1, Math.ceil(L / 4)), pos = [], col = [];
  const top = new THREE.Color('#b8b4aa'), curb = new THREE.Color('#9d998f');
  const at = (t, u, up) => { const x = alongX ? w.x0 + L * t : w.x0 + (w.x1 - w.x0) * u, z = alongX ? w.z0 + (w.z1 - w.z0) * u : w.z0 + L * t; return [x, height(x, z) + up, z]; };
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  const quadP = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  const curbU = w.curb === 'z0' || w.curb === 'x0' ? 0 : 1;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const a = at(t0, 0, 0.12), b = at(t1, 0, 0.12), c = at(t1, 1, 0.12), d = at(t0, 1, 0.12);
    if (alongX) quadP(a, d, c, b, top); else quadP(a, b, c, d, top);
    const e0 = at(t0, curbU, 0.12), e1 = at(t1, curbU, 0.12), f0 = at(t0, curbU, -0.2), f1 = at(t1, curbU, -0.2);
    quadP(f0, f1, e1, e0, curb); quadP(f0, e0, e1, f1, curb);   // both windings: the curb face shows whichever way it points
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

/** whether a building has its lights on after dark (most shops, about half the homes) */
const lit = l => ((Math.abs(Math.round(l.x * 7 + l.z * 13)) % 10) / 10) < (l.kind === 'store' ? 0.65 : 0.5);

function buildTown(P) {
  const solid = [], glass = [], signs = [], chain = [], extra = [], stores = [], shade = [];
  for (const w of P.walks) solid.push(walkSlab(w));
  const words = [...new Set(P.lots.filter(l => l.kind === 'store').map(l => l.word)), 'SCHOOL'];
  for (const l of P.lots) {
    const y = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [x, z] = lotToWorld(l, a * l.w / 2, b * l.d / 2); return height(x, z); })) - 0.05;
    if (l.kind === 'store' && !OLD_TOWN) {
      const mw = l.w < 9 ? 8 : l.w < 11 ? 10 : 12, sz = l.d / 16, f = l.d / 2;
      stores.push({ file: `/models/ELC_Store${l.two ? 2 : 1}_${mw}m.glb`, x: l.x, y, z: l.z, ry: l.ry, sx: l.w / mw, sz, color: l.color, trim: l.trim,
        awnColor: AWNINGS[Math.abs(Math.round(l.x * 3 + l.z)) % AWNINGS.length], awning: l.awning, lit: lit(l) });
      signs.push(place(signQuad(Math.min(l.w * 0.8, 9), 0.7, 0, 3.35, f + 0.1 * sz + 0.02, words.indexOf(l.word) % SIGN_ROWS), l.x, y, l.z, l.ry));   // on the model's sign board (3.3-4.1 m)
    } else if (l.kind === 'store') {
      const { w, d, h } = l, f = d / 2, parts = [box(w, h + 0.4, d, 0, -0.4, 0, l.color), box(w, l.parapet, 0.3, 0, h, f - 0.15, l.color),
        box(w + 0.1, 0.22, 0.45, 0, h + l.parapet - 0.22, f - 0.1, l.trim), box(w, 0.5, 0.06, 0, 0, f + 0.02, '#5d5248')];
      const win = [quad(w * 0.62, 2.1, -w * 0.12, 0.55, f + 0.04, '#5f7682')];
      parts.push(quad(1.1, 2.3, w * 0.36, 0, f + 0.04, '#3a2b20'));   // the door
      if (l.awning) parts.push(box(w, 0.16, 2.5, 0, 3.05, f + 1.25, l.trim), box(w, 0.4, 0.08, 0, 2.85, f + 2.48, l.trim));   // cantilevered over the sidewalk
      if (l.two) for (let k = 0; k < Math.max(2, Math.round(w / 4)); k++) { const n = Math.max(2, Math.round(w / 4)), x = -w / 2 + (k + 0.5) * w / n; win.push(quad(1.2, 1.5, x, 4.5, f + 0.04, '#5a707c')); parts.push(box(1.4, 0.12, 0.14, x, 4.4, f + 0.05, l.trim)); }
      const sy = l.two ? 3.45 : Math.min(h - 1.15, 3.5);
      signs.push(place(signQuad(Math.min(w * 0.8, 9), 0.9, 0, sy, f + 0.06, words.indexOf(l.word) % SIGN_ROWS), l.x, y, l.z, l.ry));
      solid.push(...parts.map(g => place(g, l.x, y, l.z, l.ry))); (lit(l) ? glass : solid).push(...win.map(g => place(g, l.x, y, l.z, l.ry)));
    } else if (l.kind === 'house') {
      const { w, d, h } = l, f = d / 2, k = Math.floor(l.tree * 1000) % 10;
      let parts = [], win = [];
      if (!OLD_TOWN) stores.push({ file: `/models/ELC_House_${k < 5 ? 'Gable' : 'Hip'}.glb`, x: l.x, y, z: l.z, ry: l.ry, sx: w / 11.2, sz: d / 9.5, color: l.color, roof: l.roof, lit: lit(l) });   // the old flat-roofed ones (k 8-9) take the hip roof
      else {
      parts = [box(w, h + 0.4, d, 0, -0.4, 0, l.color), box(w + 0.1, 0.35, d + 0.1, 0, -0.05, 0, '#a39a8a'), box(2.6, 0.18, 1.8, -w * 0.15, 0, f + 0.9, '#9d9a92')];
      parts.push(k < 5 ? gable(w + 0.9, d + 0.9, 1.5, h, l.roof) : k < 8 ? hip(w + 1, d + 1, 1.3, h, l.roof) : box(w + 0.2, 0.5, d + 0.2, 0, h, 0, l.color));
      parts.push(quad(1.0, 2.0, -w * 0.15, 0.15, f + 0.03, '#4a3626'));   // the front door
      win = [quad(1.6, 1.1, -w * 0.15 - 2.2, 1.0, f + 0.03, '#5a707c'), quad(1.6, 1.1, w * 0.25, 1.0, f + 0.03, '#5a707c')];
      }
      if (l.carport) { const cx = l.drive * (w / 2 + 1.8) * Math.cos(l.ry);   /* on the driveway side of the house in the world (the lots facing north are turned round) */ for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 3.5], [1.5, 3.5]]) parts.push(box(0.12, 2.4, 0.12, cx + a, 0, f - 2 + b * 0.9, '#7b7a74')); parts.push(box(3.6, 0.12, 5.6, cx, 2.4, f - 0.2, '#8d8c86')); }
      solid.push(...parts.map(g => place(g, l.x, y, l.z, l.ry))); (lit(l) ? glass : solid).push(...win.map(g => place(g, l.x, y, l.z, l.ry)));
      if (l.fence) {   // along the front of the yard, open at the driveway and the front walk
        const t = l.lot, s = t.side, fz = t.front + s * 0.4, dx = t.x + l.drive * (t.w / 2 - 2.2), walkX = l.x - w * 0.15 * Math.cos(l.ry);   // the front walk, at the door
        const gaps = [[dx - 1.9, dx + 1.9], [walkX - 0.8, walkX + 0.8]].sort((a, b) => a[0] - b[0]);
        let a = t.x - t.w / 2 + 0.3; const runs = [];
        for (const [g0, g1] of gaps) { if (g0 > a) runs.push([a, g0]); a = Math.max(a, g1); }
        if (t.x + t.w / 2 - 0.3 > a) runs.push([a, t.x + t.w / 2 - 0.3]);
        for (const [r0, r1] of runs) {
          if (r1 - r0 < 0.6) continue;
          const len = r1 - r0, mx = (r0 + r1) / 2, gy = height(mx, fz) - 0.05;
          if (l.fence === 'wall') solid.push(box(len, 1.0, 0.25, mx, gy, fz, '#c8bfae'));
          else { for (let px = r0; px <= r1 + 0.01; px += Math.max(1, len / Math.ceil(len / 2.4))) solid.push(tube(0.035, 0.035, 1.2, px, gy, fz, '#8a8f90', 5)); solid.push(box(len, 0.05, 0.05, mx, gy + 1.17, fz, '#8a8f90')); chain.push(strip(new THREE.PlaneGeometry(len, 1.15).translate(mx, gy + 0.6, fz))); }
          for (let px = r0; px <= r1; px += 0.9) extra.push([px, fz, 0.35, 99]);
        }
      }
    }
  }
  for (const t of P.trees) {
    const gy = height(t.x, t.z) - 0.1, s = t.s;
    if (t.kind === 'palm' && !OLD_TOWN) {   // ChatGPT's fan palm (ENV_Palm.glb, 11 m at scale 1, as tall as the old one)
      shade.push([t.x, t.z, 'PALM_FAN', s, (t.x * 3.1 + t.z) % 6.28]);
      extra.push([t.x, t.z, 0.35, 99]);
    } else if (t.kind === 'palm') {   // a tall, thin fan palm with a skirt of dead fronds
      solid.push(tube(0.2 * s, 0.32 * s, 11 * s, t.x, gy, t.z, '#8a7560', 6), tube(0.62 * s, 0.42 * s, 1.6 * s, t.x, gy + 9.6 * s, t.z, '#7d6648', 7));
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + t.x; solid.push(strip(paint(new THREE.BoxGeometry(2.4 * s, 0.05, 1.1 * s).translate(1.2 * s, 0, 0).rotateZ(-0.25 - (i % 3) * 0.18).rotateY(a).translate(t.x, gy + 11.1 * s, t.z), i % 2 ? '#56743a' : '#4b6633'))); }
      extra.push([t.x, t.z, 0.35, 99]);
    } else if (!OLD_TOWN) {   // the real tree model (ENV_Trees.glb, ~5 m at scale 1; the old one was ~5.4 m), A or B by place
      shade.push([t.x, t.z, (Math.round(t.x + t.z) & 1) ? 'TREE_B' : 'TREE_A', s * 1.1, (t.x * 7.3 + t.z) % 6.28]);
      extra.push([t.x, t.z, 0.45, 99]);
    } else {
      solid.push(tube(0.16 * s, 0.24 * s, 2.4 * s, t.x, gy, t.z, '#6b5440', 6));
      for (const [ox, oy, oz, r] of [[0, 3.6, 0, 2.3], [1.1, 3.0, 0.6, 1.6], [-0.9, 3.2, -0.8, 1.7]]) { const g = new THREE.IcosahedronGeometry(r * s, 1); g.scale(1, 0.8, 1); g.translate(t.x + ox * s, gy + oy * s, t.z + oz * s); solid.push(strip(paint(g, '#4f6a34'))); }
      extra.push([t.x, t.z, 0.45, 99]);
    }
  }
  // the school and its fields (worlds/elCentro.js schoolPlan)
  {
    const S = schoolPlan(), B = S.building, by = height(B.x, B.z) - 0.1, f = B.d / 2, gyAt = (x, z) => height(x, z) - 0.05;
    const parts = [box(B.w, B.h + 0.4, B.d, 0, -0.4, 0, '#d8ccb4'), box(B.w + 0.3, 0.6, B.d + 0.3, 0, B.h, 0, '#8a5a3c'), box(B.w + 0.1, 0.18, B.d + 0.1, 0, 3.55, 0, '#8a5a3c'),
      box(7, 0.25, 3.2, 0, 3.0, f + 1.6, '#8a5a3c'), quad(3.2, 2.5, 0, 0, f + 0.04, '#34444e')];
    for (const s of [-1, 1]) parts.push(tube(0.12, 0.12, 3.0, s * 3.2, 0, f + 3.0, '#8a5a3c', 6));
    const win = [];
    for (let k = 0; k < 9; k++) { const x = -B.w / 2 + (k + 0.5) * B.w / 9; if (Math.abs(x) < 4.5) continue; win.push(quad(2.3, 1.5, x, 1.1, f + 0.04, '#5a707c'), quad(2.3, 1.5, x, 4.6, f + 0.04, '#5a707c')); }
    for (let k = 0; k < 9; k++) { const x = -B.w / 2 + (k + 0.5) * B.w / 9; win.push(place(quad(2.3, 1.5, x, 4.6, 0.04, '#5a707c'), 0, 0, -f, Math.PI)); }   // the back, upstairs
    signs.push(place(signQuad(7.5, 1.0, 0, 3.75, f + 0.06, words.indexOf('SCHOOL') % SIGN_ROWS), B.x, by, B.z, B.ry));
    solid.push(...parts.map(g => place(g, B.x, by, B.z, B.ry))); glass.push(...win.map(g => place(g, B.x, by, B.z, B.ry)));
    // the flagpole, its flag of stripes and the blue corner
    { const { x, z } = S.flag, gy = gyAt(x, z); solid.push(tube(0.05, 0.08, 9, x, gy, z, '#cfd3d6', 6), box(0.4, 0.3, 0.4, x, gy, z, '#9d9a92'));
      for (let i = 0; i < 13; i++) solid.push(box(0.02, 0.077, 1.9, x, gy + 7.9 + i * 0.077, z - 1.0, i % 2 ? '#f1eee6' : '#a8262c'));
      solid.push(box(0.03, 0.54, 0.8, x, gy + 8.46, z - 0.45, '#24345c')); }
    // the baseball field: backstop, outfield fence, bases, mound, benches
    const H = S.home, at = (u, v) => [H.x + u, H.z + v];
    const fenceRun = (pts, hgt, color) => {   // posts and a top rail along a polyline, chain-link between
      pts.forEach(([x, z], i) => { const gy = gyAt(x, z); solid.push(tube(0.05, 0.05, hgt, x, gy, z, color, 5));
        if (i) { const [px, pz] = pts[i - 1], len = Math.hypot(x - px, z - pz), mx = (x + px) / 2, mz = (z + pz) / 2, a = -Math.atan2(z - pz, x - px), my = gyAt(mx, mz);
          const rail = new THREE.BoxGeometry(len, 0.06, 0.06); rail.rotateY(a); rail.translate(mx, my + hgt, mz); solid.push(strip(paint(rail, color)));
          const net = new THREE.PlaneGeometry(len, hgt); net.rotateY(a); net.translate(mx, my + hgt / 2, mz); chain.push(strip(net)); } });
    };
    fenceRun(Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i / 8 * Math.PI / 2; return [H.x + Math.cos(a) * 5, H.z + Math.sin(a) * 5]; }), 5, '#8a8f90');
    fenceRun(Array.from({ length: 21 }, (_, i) => { const a = i / 20 * Math.PI / 2; return [H.x + Math.cos(a) * S.fence, H.z + Math.sin(a) * S.fence]; }), 1.8, '#c9b44a');
    for (const [u, v] of [[S.base, 0], [S.base, S.base], [0, S.base]]) { const [x, z] = at(u, v); solid.push(box(0.4, 0.08, 0.4, x, gyAt(x, z) + 0.02, z, '#f4f2ea')); }
    { const [x, z] = at(0, 0); solid.push(box(0.45, 0.04, 0.45, x, gyAt(x, z) + 0.02, z, '#f4f2ea')); }
    { const [x, z] = at(S.base * 0.48, S.base * 0.48); solid.push(tube(2.4, 2.6, 0.22, x, gyAt(x, z), z, '#9a7552', 12), box(0.6, 0.05, 0.15, x, gyAt(x, z) + 0.22, z, '#f4f2ea')); }
    for (const [u, v, w, d] of [[9, -3, 6, 0.45], [-3, 9, 0.45, 6]]) { const [x, z] = at(u, v), gy = gyAt(x, z); solid.push(box(w, 0.45, d, x, gy, z, '#6d5a44')); }   // team benches along the lines
    // bleachers: aluminium steps facing the field
    for (const Bl of S.bleachers) { const gy = gyAt(Bl.x, Bl.z), steps = 5;
      for (let i = 0; i < steps; i++) solid.push(place(box(Bl.len, 0.42 * (i + 1), 0.8, 0, 0, -0.8 * i + 1.6, i % 2 ? '#b3b7ba' : '#9fa4a7'), Bl.x, gy, Bl.z, Bl.ry)); }
    // the football field: goal posts at both ends, four light poles
    const cx = (S.field.x0 + S.field.x1) / 2;
    for (const z of S.posts) { const gy = gyAt(cx, z), Y = '#e8c53a'; solid.push(tube(0.12, 0.14, 3.1, cx, gy, z, Y, 8), box(5.6, 0.14, 0.14, cx, gy + 3.0, z, Y)); for (const s of [-1, 1]) solid.push(tube(0.06, 0.06, 6, cx + s * 2.8, gy + 3.0, z, Y, 6)); }
    for (const [x, z] of S.lights) { const gy = gyAt(x, z), face = Math.atan2(cx - x, (S.field.z0 + S.field.z1) / 2 - z); solid.push(tube(0.16, 0.26, 16, x, gy, z, '#8d9194', 8), place(box(2.6, 1.1, 0.35, 0, 15.6, 0.2, '#3f4448'), x, gy, z, face)); }
    // white lines (worlds/elCentro.js schoolLines), laid a few cm over the ground in short pieces so they follow it
    for (const [x0, z0, x1, z1, w] of schoolLines()) { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 3)), a = -Math.atan2(z1 - z0, x1 - x0);
      for (let i = 0; i < n; i++) { const mx = x0 + (x1 - x0) * (i + 0.5) / n, mz = z0 + (z1 - z0) * (i + 0.5) / n; const g = new THREE.PlaneGeometry(len / n + 0.02, w); g.rotateX(-Math.PI / 2); g.rotateY(a); g.translate(mx, height(mx, mz) + 0.08, mz); solid.push(strip(paint(g, '#f1f1ec'))); } }
  }
  // the water tower: four legs with braces, the tank with the town's name, a cone roof and a catwalk
  const T = WATER_TOWER, ty = height(T.x, T.z) - 0.1, top = T.h - 7, leg = T.r * 0.8;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = T.x + Math.cos(a) * leg, z = T.z + Math.sin(a) * leg;
    solid.push(tube(0.28, 0.34, top + 0.5, x, ty, z, '#a7aba7', 6), box(0.9, 0.5, 0.9, x, ty, z, '#9d9a92'));
    const b = a + Math.PI / 2, x2 = T.x + Math.cos(b) * leg, z2 = T.z + Math.sin(b) * leg, len = Math.hypot(x2 - x, z2 - z);
    for (const hy of [top * 0.33, top * 0.66]) { const g = new THREE.BoxGeometry(len, 0.18, 0.18); g.rotateY(-Math.atan2(z2 - z, x2 - x)); g.translate((x + x2) / 2, ty + hy, (z + z2) / 2); solid.push(strip(paint(g, '#a7aba7'))); }
  }
  solid.push(tube(0.6, 0.6, top, T.x, ty, T.z, '#a7aba7', 8), tube(T.r + 0.9, T.r + 0.9, 0.15, T.x, ty + top - 0.1, T.z, '#7b7f7c', 20));
  solid.push(strip(paint(new THREE.ConeGeometry(T.r + 0.3, 2.4, 24).translate(T.x, ty + top + 6 + 1.2, T.z), '#c9ccc6')), strip(paint(new THREE.SphereGeometry(T.r, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(T.x, ty + top, T.z), '#c9ccc6')));
  const tank = new THREE.CylinderGeometry(T.r, T.r, 6, 40, 1, true, -Math.PI).translate(T.x, ty + top + 3, T.z);
  const merge = list => (list.length ? mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g))) : null);
  const byFile = {}; for (const s of stores) (byFile[s.file] ||= []).push(s);
  return { solid: merge(solid), glass: merge(glass), signs: merge(signs.map(g => g.toNonIndexed())), chain: merge(chain), tank, words, extra, stores: byFile, shade };
}

// ---------------- parked cars: the game's two low-polygon models, one instanced mesh each (worlds/elCentro.js townCars) ----------------
const CAR_FILES = { pickup: '/models/VEH_OldPickup.glb', bug: '/models/VEH_M_WhiteBug.glb' };
// Each car's own paint: the instance colour. The old pickup's blue is painted into its texture, so only the bluish texels take the new
// colour (as worlds/CustomerRides.jsx repaints it); the Bug is white, so only the white texels are tinted.
const PAINT_GLSL = {
  pickup: `{ vec3 c = diffuseColor.rgb; float blue = smoothstep(0.22, 0.42, (c.b - c.r) / max(c.b, 1e-4)) * step(c.g, c.b * 1.02);
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(c, min(vColor * (lum / 0.096), vec3(1.0)), blue); }`,
  bug: `{ vec3 c = diffuseColor.rgb; float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)), sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    diffuseColor.rgb = mix(c, c * vColor, smoothstep(0.3, 0.6, lum) * (1.0 - smoothstep(0.06, 0.18, sat))); }`,
};
function carMaterial(m, model) {
  const out = m.clone();
  out.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#ifdef USE_COLOR\n' + PAINT_GLSL[model] + '\n#endif'); };
  out.customProgramCacheKey = () => 'town-car-' + model;
  return out;
}
function ParkedModel({ model, cars }) {
  const { scene } = useGLTF(CAR_FILES[model]);
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const parts = []; scene.traverse(o => { if (o.isMesh) parts.push({ geometry: o.geometry.clone().applyMatrix4(o.matrixWorld), material: carMaterial(o.material, model) }); });
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    return parts.map(({ geometry, material }) => {
      const im = new THREE.InstancedMesh(geometry, material, cars.length);
      cars.forEach((c, i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(c.x, height(c.x, c.z), c.z), q.setFromAxisAngle(up, c.ry), one)); im.setColorAt(i, col.set(c.paint)); });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true;
      return im;
    });
  }, [scene, cars, model]);
  useEffect(() => () => meshes.forEach(m => { m.geometry.dispose(); m.material.dispose(); m.dispose(); }), [meshes]);
  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}
function ParkedCars({ cars }) {
  const by = useMemo(() => ({ pickup: cars.filter(c => c.model === 'pickup'), bug: cars.filter(c => c.model === 'bug') }), [cars]);
  return <Suspense fallback={null}>{Object.entries(by).map(([k, list]) => list.length > 0 && <ParkedModel key={k} model={k} cars={list} />)}</Suspense>;
}

/** the front-yard shade trees (the same tree models as the rest of the map, Flora.jsx) and the fan palms (ENV_Palm.glb);
 *  items [x, z, 'TREE_A' | 'TREE_B' | 'PALM_FAN', scale, ry] */
function ShadeTrees({ items }) {
  const scene = useGLTF('/models/ENV_Trees.glb').scene, palm = useGLTF('/models/ENV_Palm.glb').scene;
  const sets = useMemo(() => ['TREE_A', 'TREE_B', 'PALM_FAN'].map(k => ({ k, parts: partsOf(k === 'PALM_FAN' ? palm : scene, k), items: items.filter(t => t[2] === k).map(([x, z, , s, ry]) => [x, z, s, ry]) })).filter(s => s.items.length), [scene, palm, items]);
  return <>{sets.map(s => <Instances key={s.k} parts={s.parts} items={s.items} shadows />)}</>;
}

/** the storefront models of every shop, baked into one solid mesh and one night-glow mesh (the lit shops' windows) */
function StoreModels({ stores }) {
  const files = useGLTF(STORE_FILES), glowMat = useRef(), tick = useRef(0);
  const geo = useMemo(() => {
    const solid = [], glass = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    STORE_FILES.forEach((file, fi) => {
      const root = files[fi].scene, meshes = []; root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh) meshes.push(o); });
      for (const s of stores[file] || []) {
        m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.ry), new THREE.Vector3(s.sx, 1, s.sz));
        for (const o of meshes) {
          const name = o.material.name; if (name === 'Awning' && !s.awning) continue;
          const g = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(m);
          for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
          const own = STORE_TINT[name] && s[STORE_TINT[name]];   // a part this copy colours itself, else the model's colour
          (name === 'Glass' && s.lit ? glass : solid).push(paint(g, own || '#' + o.material.color.getHexString()));
        }
      }
    });
    return { solid: solid.length ? mergeGeometries(solid) : null, glass: glass.length ? mergeGeometries(glass) : null };
  }, [files, stores]);
  useEffect(() => () => { geo.solid?.dispose(); geo.glass?.dispose(); }, [geo]);
  useFrame((_, dt) => {   // the lit shops' windows glow after dark, as the old town's did
    tick.current += dt; if (tick.current < 1) return; tick.current = 0;
    if (glowMat.current) glowMat.current.emissiveIntensity = 0.75 * Math.max(0, Math.min(1, 1 - dayPhase(clockHour()) * 1.6));
  });
  return <>
    {geo.solid && <mesh geometry={geo.solid} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.88} /></mesh>}
    {geo.glass && <mesh geometry={geo.glass}><meshStandardMaterial ref={glowMat} vertexColors roughness={0.35} emissive="#f2b866" emissiveIntensity={0} /></mesh>}
  </>;
}

export default function ElCentro() {
  const P = useMemo(() => townPlan(EC_SPINE), []);
  const T = useMemo(() => buildTown(P), [P]);
  const tex = useMemo(() => ({ signs: signAtlas(T.words), name: nameTexture('EL CENTRO') }), [T]);
  const glassMat = useRef(), tick = useRef(0);
  useEffect(() => {
    TRUNKS.set('town', [...P.colliders, ...T.extra]);   // walls, tree trunks and the tower legs: solid for the car and on foot
    return () => { TRUNKS.remove('town'); for (const g of [T.solid, T.glass, T.signs, T.chain, T.tank]) g?.dispose(); tex.signs.dispose(); tex.name.dispose(); };
  }, [P, T, tex]);
  useFrame((_, dt) => {   // the windows light up as the day goes
    tick.current += dt; if (tick.current < 1) return; tick.current = 0;
    if (glassMat.current) glassMat.current.emissiveIntensity = 0.75 * Math.max(0, Math.min(1, 1 - dayPhase(clockHour()) * 1.6));
  });
  return <group>
    <mesh geometry={T.solid} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.92} flatShading /></mesh>
    {T.glass && <mesh geometry={T.glass}><meshStandardMaterial ref={glassMat} vertexColors roughness={0.35} emissive="#f2b866" emissiveIntensity={0} /></mesh>}
    {T.signs && <mesh geometry={T.signs}><meshStandardMaterial map={tex.signs} roughness={0.7} /></mesh>}
    {T.chain && <mesh geometry={T.chain}><meshStandardMaterial color="#9aa0a2" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} metalness={0.4} roughness={0.6} /></mesh>}
    {!OLD_TOWN && <Suspense fallback={null}><StoreModels stores={T.stores} /><ShadeTrees items={T.shade} /></Suspense>}
    <ParkedCars cars={P.cars} />
    <mesh geometry={T.tank} castShadow><meshStandardMaterial map={tex.name} roughness={0.6} metalness={0.2} side={THREE.DoubleSide} /></mesh>
  </group>;
}
void STREET_HALF; void WALK;
