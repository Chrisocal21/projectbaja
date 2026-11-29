// What stands on the farmland round you: farmstead buildings, cattle shades, orchard trees and date palms, and bales lying in
// freshly cut hay fields. All low-polygon shapes made here (no model files), drawn instanced. PROPOSAL look throughout.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height, onCore, SITES } from './county.js';
import { valleyAt, builtAt, onShoulder } from './cover.js';
import { BLOCK, blockAt, parcelRect, farmAt } from './farmLayout.js';
import { cropState } from './farmCrops.js';
import { yardItems, footprint } from './farmYards.js';
import { farmDay } from '../game/farmDate.js';
import { savedClaims, claimsVersion } from '../game/claims.js';
import { claimAt } from './landClaims.js';
import { TRUNKS } from './biomes/trunks.js';

const SITE_CLEAR = 130;   // m: no farm buildings or orchards this close to the edge of one of the game's own places
const FAR = 1300, TREES_FAR = 520, BALES_FAR = 380, MOVE = 60;

// ---------------- shapes (vertex colours, base at y = 0) ----------------
function paint(g, color) {
  const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv');
  const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out;
}
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
const tube = (r1, r2, h, x, y, z, color, sides = 12) => paint(new THREE.CylinderGeometry(r1, r2, h, sides).translate(x, y + h / 2, z), color);
/** a pitched roof w long (along x) and d deep, its eaves at y */
function gable(w, d, rise, y, color, x = 0, z = 0) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, rise); s.closePath();
  return paint(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(x, y, z), color);
}
const wheel = (r, w, x, z) => paint(new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, r, z), '#2a2825');

function shapes() {
  const merge = parts => mergeGeometries(parts);
  const house = merge([box(11, 3, 8, 0, 0, 0, '#d9d0bc'), gable(12, 9, 1.7, 3, '#7a5748'), box(11, 0.18, 2.6, 0, 2.5, 5.2, '#8d8577'),
    ...[-5, 0, 5].map(x => box(0.18, 2.5, 0.18, x, 0, 6.3, '#c9c0ac')), box(1.1, 2.1, 0.12, -1.5, 0, 4.03, '#5d4a3a'),
    ...[-4, 1.6, 4].map(x => box(1.3, 1, 0.12, x, 1.1, 4.03, '#46545c')), box(1, 0.8, 1, 5.8, 3, -2, '#b8b2a4')]);
  const barn = merge([box(21, 4.6, 12, 0, 0, 0, '#8f4a38'), gable(22, 13, 2.8, 4.6, '#a3a49c'), box(5.4, 3.8, 0.14, 0, 0, 6.03, '#5a2f26'),
    box(0.16, 3.8, 0.2, 0, 0, 6.05, '#d8cdb4'), ...[-8, 8].map(x => box(1.5, 1, 0.12, x, 2, 6.03, '#d8cdb4'))]);
  const bale = (x, y, z) => box(2.3, 1.15, 1.2, x, y, z, (Math.round(x * 3 + y * 7 + z) % 2 ? '#b8a45c' : '#a99650'));
  const hayshed = merge([...[-11.5, -3.8, 3.8, 11.5].flatMap(x => [-5, 5].map(z => box(0.28, 4.8, 0.28, x, 0, z, '#6c6256'))), gable(24.6, 11.6, 1.4, 4.8, '#b4b0a2'),
    ...[0, 1, 2].flatMap(tier => Array.from({ length: 6 - tier * 2 }, (_, i) => [-2, 0, 2].map(k => bale(-8 + i * 2.45 + tier * 2.4, tier * 1.16, k * 1.3))).flat())]);
  const bins = merge([-3.3, 3.3].flatMap(x => [tube(3, 3, 6.4, x, 0, 0, '#b9bcb8', 16), paint(new THREE.ConeGeometry(3.2, 1.8, 16).translate(x, 7.3, 0), '#8f9390'),
    tube(3.05, 3.05, 0.14, x, 2.1, 0, '#8f9390', 16), tube(3.05, 3.05, 0.14, x, 4.3, 0, '#8f9390', 16)]));
  const tank = merge([...[-1.7, 1.7].flatMap(x => [-1.7, 1.7].map(z => box(0.22, 5, 0.22, x, 0, z, '#5b554c'))), tube(2.4, 2.4, 2.8, 0, 5, 0, '#8c6a50'), paint(new THREE.ConeGeometry(2.6, 0.9, 12).translate(0, 8.25, 0), '#6f5442')]);
  const tractor = merge([box(2.1, 0.75, 1.1, 0.8, 0.75, 0, '#4f7a46'), box(1.5, 0.5, 1.5, -1, 1, 0, '#4f7a46'), box(1.3, 1.25, 1.35, -0.8, 1.5, 0, '#394a52'), box(1.5, 0.12, 1.5, -0.8, 2.75, 0, '#4f7a46'),
    tube(0.07, 0.07, 1, 0.9, 1.5, 0.35, '#3a3733', 8), wheel(0.95, 0.5, -1.1, 1), wheel(0.95, 0.5, -1.1, -1), wheel(0.52, 0.3, 1.5, 0.85), wheel(0.52, 0.3, 1.5, -0.85)]);
  const trailer = merge([box(7, 0.22, 2.5, 0, 0.8, 0, '#6a4f3a'), box(1.4, 0.12, 0.2, 4.1, 0.8, 0, '#44403a'), wheel(0.45, 0.3, -1.6, 1.35), wheel(0.45, 0.3, -1.6, -1.35), wheel(0.45, 0.3, -2.7, 1.35), wheel(0.45, 0.3, -2.7, -1.35)]);
  const stack = merge([0, 1, 2].flatMap(tier => Array.from({ length: 3 - (tier === 2 ? 1 : 0) }, (_, i) => [-1, 0, 1].map(k => bale(-2.5 + i * 2.45 + (tier === 2 ? 1.2 : 0), tier * 1.16, k * 1.25))).flat()));
  const culvert = merge([box(7, 0.14, 5.2, 0, 0, 0, '#a89f8c'), ...[-3.4, 3.4].map(x => box(0.3, 0.4, 5.2, x, 0, 0, '#928a78'))]);
  const shade = merge([...[-8, 0, 8].flatMap(x => [-2.4, 2.4].map(z => box(0.24, 3.2, 0.24, x, 0, z, '#6c6256'))), box(18, 0.2, 6, 0, 3.2, 0, '#b4b0a2')]);
  const bale1 = merge([box(2.2, 1.1, 1.2, 0, 0, 0, '#bba85e'), box(0.08, 1.14, 1.24, -0.6, 0, 0, '#8d7c45'), box(0.08, 1.14, 1.24, 0.6, 0, 0, '#8d7c45')]);
  const leafBall = (r, y, color) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.85, 1); g.translate(0, y, 0); return paint(g, color); };
  const citrus = merge([tube(0.16, 0.22, 1, 0, 0, 0, '#6b5440', 6), leafBall(1.9, 2.2, '#335c2c'),
    ...[[1.5, 2, 0.6], [-1.2, 2.5, 1.1], [0.3, 2.9, -1.5], [-1.4, 1.8, -0.9], [0.9, 1.6, 1.5]].map(([x, y, z]) => paint(new THREE.IcosahedronGeometry(0.17, 0).translate(x, y, z), '#e08a24'))]);
  const palm = merge([tube(0.28, 0.42, 7.5, 0, 0, 0, '#8a6c4c', 8), leafBall(0.7, 7.6, '#6f7a3a'),
    ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2, droop = 0.22 + (i % 3) * 0.24; return paint(new THREE.BoxGeometry(3.6, 0.06, 0.62).translate(1.8, 0, 0).rotateZ(-droop).rotateY(a).translate(0, 7.9, 0), i % 2 ? '#587a34' : '#4a6a2c'); }),
    ...[0, 2.1, 4.2].map(a => paint(new THREE.IcosahedronGeometry(0.34, 0).translate(Math.cos(a) * 0.6, 7.1, Math.sin(a) * 0.6), '#b5782c'))]);
  return { house, barn, hayshed, bins, tank, tractor, trailer, stack, culvert, shade, bale: bale1, citrus, palm };
}
const CAP = { house: 60, barn: 60, hayshed: 90, bins: 60, tank: 60, tractor: 60, trailer: 60, stack: 120, culvert: 60, shade: 120, bale: 700, citrus: 2600, palm: 1400 };

/** open farm ground: inside the valley, clear of roads and of the game's own places */
const open = (x, z, r = 0) => valleyAt(x, z) > 0.7 && !builtAt(x, z) && !claimAt(savedClaims(), x, z, r + 2) && !onShoulder(x, z, r) && !Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + SITE_CLEAR) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => !onCore(x + dx, z + dz));

/** everything standing in one block, worked out once: buildings and shades never change, orchard trees neither */
export function blockScenery(bx, bz) {
  const block = blockAt(bx, bz), out = { built: [], trees: [], colliders: [] };
  for (const it of yardItems(bx, bz)) {
    if (!open(it.x, it.z, it.kind === 'culvert' ? 0 : 9)) continue;
    out.built.push({ ...it, y: height(it.x, it.z) });
    for (const [x, z, r] of footprint(it)) out.colliders.push([x, z, r, 99]);
  }
  for (const p of block.parcels) {
    const r = parcelRect(p);
    if (p.type === 'pens') for (let x = r.x0 + 21; x < r.x1 - 10; x += 42) for (const z of [r.z0 + 28, r.z0 + 68]) if (z < r.z1 - 6 && open(x, z, 9)) out.built.push({ kind: 'shade', x, z, ry: 0, y: height(x, z) });
    if (p.type !== 'orchard') continue;
    const palm = p.crop === 'dates', gap = palm ? 9 : 7;   // the same grid the ground shader paints the trees on
    for (let x = (Math.ceil((r.x0 + 4) / gap - 0.5) + 0.5) * gap; x < r.x1 - 4; x += gap) for (let z = (Math.ceil((r.z0 + 4) / gap - 0.5) + 0.5) * gap; z < r.z1 - 4; z += gap) {
      const f = farmAt(x, z); if (f.part !== 'field' || !open(x, z, 3)) continue;
      const k = Math.abs(Math.round(x * 13 + z * 7)), s = 0.82 + (k % 40) / 100;
      out.trees.push({ kind: palm ? 'palm' : 'citrus', x, z, ry: k % 7, s, y: height(x, z) });
      out.colliders.push([x, z, palm ? 0.4 : 0.7, 99]);
    }
  }
  return out;
}

/** bales lying where a hay field was just cut: [{ kind: 'bale', x, z, ry }] near (px, pz) */
function balesNear(px, pz, day) {
  const out = [], SX = 21, SZ = 16;
  for (let i = Math.floor((px - BALES_FAR) / SX); i <= (px + BALES_FAR) / SX; i++) for (let j = Math.floor((pz - BALES_FAR) / SZ); j <= (pz + BALES_FAR) / SZ; j++) {
    const k = Math.abs((i * 7919) ^ (j * 104729)), x = i * SX + 3 + (k % 7), z = j * SZ + 2 + (k % 5);
    if (k % 3 === 0 || Math.hypot(x - px, z - pz) > BALES_FAR) continue;
    const f = farmAt(x, z); if (f.part !== 'field' || f.edge < 6 || !f.parcel.crop) continue;
    if (cropState(f.parcel.crop, day + f.parcel.shift).look !== 'cutHay' || !open(x, z, 3)) continue;
    out.push({ kind: 'bale', x, z, ry: f.parcel.rowsAlongX ? 0 : Math.PI / 2, y: height(x, z) });
  }
  return out;
}

export default function FarmScenery() {
  const { camera } = useThree(), group = useRef(), last = useRef(null), cache = useRef(new Map()), claimed = useRef(claimsVersion());
  const sets = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    return Object.fromEntries(Object.entries(shapes()).map(([k, g]) => {
      const m = new THREE.InstancedMesh(g, material, CAP[k]); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = k !== 'bale' && k !== 'culvert'; return [k, m];
    }));
  }, []);
  useEffect(() => {
    const g = group.current; Object.values(sets).forEach(m => g.add(m));
    return () => { Object.values(sets).forEach(m => { g.remove(m); m.geometry.dispose(); m.dispose(); }); TRUNKS.remove('farms'); };
  }, [sets]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const px = camera.position.x, pz = camera.position.z, day = farmDay(), l = last.current;
    const claims = claimsVersion();
    if (claims !== claimed.current) { claimed.current = claims; cache.current.clear(); }   // newly saved land: farm things move off it
    else if (l && l.day === day && Math.hypot(px - l.x, pz - l.z) < MOVE) return;
    const blocks = [], reach = FAR + BLOCK.w;
    for (let bx = Math.floor((px - reach) / BLOCK.w); bx <= Math.floor((px + reach) / BLOCK.w); bx++) for (let bz = Math.floor((pz - reach) / BLOCK.d); bz <= Math.floor((pz + reach) / BLOCK.d); bz++) {
      const dist = Math.hypot((bx + 0.5) * BLOCK.w - px, (bz + 0.5) * BLOCK.d - pz); if (dist < reach) blocks.push({ bx, bz, dist });
    }
    blocks.sort((a, b) => a.dist - b.dist);
    // new blocks are worked out a few at a time (their ground heights cost the most), nearest first
    const until = performance.now() + (l ? 4 : 40); let waiting = false;
    for (const b of blocks) {
      const k = b.bx + ',' + b.bz; b.data = cache.current.get(k);
      if (!b.data) { if (performance.now() > until) { waiting = true; continue; } b.data = blockScenery(b.bx, b.bz); cache.current.set(k, b.data); }
    }
    if (cache.current.size > 900) cache.current.clear();
    last.current = waiting ? null : { x: px, z: pz, day };
    const n = Object.fromEntries(Object.keys(sets).map(k => [k, 0])), colliders = [];
    const add = it => { if (n[it.kind] >= CAP[it.kind]) return; dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.ry, 0); dummy.scale.setScalar(it.s || 1); dummy.updateMatrix(); sets[it.kind].setMatrixAt(n[it.kind]++, dummy.matrix); };
    for (const b of blocks) {
      if (!b.data) continue;
      for (const it of b.data.built) if (Math.hypot(it.x - px, it.z - pz) < FAR) add(it);
      for (const it of b.data.trees) if (Math.hypot(it.x - px, it.z - pz) < TREES_FAR) add(it);
      if (b.dist < TREES_FAR + BLOCK.w) colliders.push(...b.data.colliders);
    }
    for (const it of balesNear(px, pz, day)) add(it);
    for (const [k, m] of Object.entries(sets)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }
    TRUNKS.set('farms', colliders);   // solid for the car and for you on foot
  });
  return <group ref={group} />;
}
