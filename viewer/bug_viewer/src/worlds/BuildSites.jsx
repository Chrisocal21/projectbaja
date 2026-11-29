// What stands on land saved for building: dirt and gravel piles, lumber, pipe, survey stakes with pink ribbon, an
// UNDER CONSTRUCTION sign and, on bigger sites, a parked excavator. Always there (the tape is the part J switches). Nothing is
// put on a road or its shoulder. Simple shapes made here. PROPOSAL look.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height } from './county.js';
import { onShoulder } from './cover.js';
import { savedClaims, claimsVersion } from '../game/claims.js';
import { TRUNKS } from './biomes/trunks.js';

const VIEW = 900;

function paint(g, color) {
  const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv');
  const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out;
}
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
/** a heap: a squat cone with a lumpy skin */
function heap(r, h, color) {
  const g = new THREE.ConeGeometry(r, h, 14, 4).translate(0, h / 2, 0), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (y > 0.05 && y < h - 0.05) { const k = 1 + 0.16 * Math.sin(x * 4.1 + z * 2.7) * Math.cos(y * 5.3 + z * 3.1); a.setX(i, x * k); a.setZ(i, z * k); } }
  g.computeVertexNormals(); return paint(g, color);
}
function shapes() {
  const merge = list => mergeGeometries(list);
  const lumber = merge([0, 1, 2, 3].flatMap(t => [-0.75, -0.25, 0.25, 0.75].map(z => box(3.6, 0.14, 0.42, (t % 2) * 0.12, 0.12 + t * 0.18, z, t % 2 ? '#c69a5f' : '#b58a52'))).concat([-1.3, 1.3].map(x => box(0.16, 0.12, 1.9, x, 0, 0, '#6d5236'))));
  const pipe = (y, z) => paint(new THREE.CylinderGeometry(0.28, 0.28, 4.2, 10).rotateZ(Math.PI / 2).translate(0, y, z), '#8f938f');
  const pipes = merge([pipe(0.28, -0.6), pipe(0.28, 0), pipe(0.28, 0.6), pipe(0.76, -0.3), pipe(0.76, 0.3), pipe(1.24, 0)]);
  const stake = merge([box(0.07, 1.1, 0.07, 0, 0, 0, '#c8a671'), box(0.34, 0.1, 0.02, 0.18, 0.98, 0, '#ff3f8e')]);
  const excavator = merge([...[-1.05, 1.05].flatMap(z => [box(3.9, 0.62, 0.55, 0, 0, z, '#2b2a27')]), box(2.8, 0.35, 1.7, -0.1, 0.62, 0, '#e3a91d'),
    box(1.35, 1.35, 0.85, 0.35, 0.97, -0.45, '#e3a91d'), box(1.2, 0.75, 0.9, 0.38, 1.45, -0.45, '#38474f'), box(1.2, 0.85, 1.7, -1.1, 0.97, 0, '#c9921a'),
    paint(new THREE.BoxGeometry(3.1, 0.34, 0.34).rotateZ(0.62).translate(2.2, 2.35, 0.35), '#e3a91d'),
    paint(new THREE.BoxGeometry(2.7, 0.28, 0.28).rotateZ(-1.02).translate(4.05, 2.05, 0.35), '#e3a91d'),
    box(0.9, 0.6, 1.05, 4.9, 0, 0.35, '#4a4640')]);
  return { dirt: heap(2.6, 2.1, '#7f5a3c'), gravel: heap(2.2, 1.7, '#8e897f'), lumber, pipes, stake, excavator };
}
const CAP = { dirt: 90, gravel: 70, lumber: 60, pipes: 50, stake: 900, excavator: 24 };
// where things stand on a site, as shares of its half width and depth: [kind, x, z, turn, min width, scale]
const PLAN = [
  ['dirt', -0.62, -0.58, 0.3, 0, 1], ['dirt', -0.4, -0.66, 1.9, 40, 0.75], ['gravel', 0.64, -0.55, 1.1, 0, 1], ['gravel', 0.7, -0.28, 2.6, 60, 0.7],
  ['lumber', -0.6, 0.5, 0.15, 0, 1], ['lumber', -0.58, 0.28, 1.65, 60, 1], ['pipes', 0.55, 0.55, 1.57, 28, 1], ['excavator', 0.12, -0.12, 2.4, 40, 1], ['dirt', 0.38, -0.3, 4.1, 76, 0.9],
];
const SOLID = { dirt: 1.7, gravel: 1.4, lumber: 1.3, pipes: 1.4, excavator: 2.0 };

/** everything on one site, clear of roads */
export function siteItems(c, clear = (x, z, r) => !onShoulder(x, z, r)) {
  const out = [], hw = c.w / 2, hd = c.d / 2;
  for (const [kind, sx, sz, ry, minW, scale] of PLAN) {
    const s = scale * Math.min(1, Math.min(hw, hd) / 14), x = c.x + sx * hw, z = c.z + sz * hd;
    if (c.w >= minW && clear(x, z, (SOLID[kind] || 1) * s + 1.5)) out.push({ kind, x, z, ry, s });
  }
  for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
    const n = Math.max(2, Math.round(Math.hypot((bx - ax) * hw, (bz - az) * hd) / 11));
    for (let i = 0; i < n; i++) { const x = c.x + (ax + (bx - ax) * i / n) * (hw - 0.6), z = c.z + (az + (bz - az) * i / n) * (hd - 0.6); if (clear(x, z, 0)) out.push({ kind: 'stake', x, z, ry: (i * 2.3) % 6.28, s: 1 }); }
  }
  return out;
}

function signTexture(claim) {
  const el = document.createElement('canvas'); el.width = 512; el.height = 256; const g = el.getContext('2d');
  g.fillStyle = '#f3b51b'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#17140d'; g.lineWidth = 12; g.strokeRect(10, 10, 492, 236);
  g.fillStyle = '#17140d'; g.textAlign = 'center'; g.font = '900 58px sans-serif'; g.fillText('UNDER', 256, 82); g.fillText('CONSTRUCTION', 256, 146, 460);
  g.font = '700 40px sans-serif'; g.fillText(claim.name, 256, 212, 450);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function sign(claim) {
  const group = new THREE.Group(), z = claim.z + claim.d / 2 - 1.5, x = claim.x - claim.w / 2 + Math.min(8, claim.w / 4), y = height(x, z);
  const post = new THREE.MeshStandardMaterial({ color: '#6d5236' });
  for (const dx of [-1.05, 1.05]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14).translate(dx, 0.95, 0), post); group.add(m); }
  const face = new THREE.MeshBasicMaterial({ map: signTexture(claim) }), edge = new THREE.MeshStandardMaterial({ color: '#8a6a2a' });
  // the board is printed on both faces
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.08).translate(0, 2.2, 0), [edge, edge, edge, edge, face, face]); group.add(board);
  group.position.set(x, y, z); return group;
}
const disposeGroup = g => g.traverse(o => { o.geometry?.dispose?.(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { m.map?.dispose(); m.dispose(); }); });

export default function BuildSites() {
  const { camera } = useThree(), root = useRef(), signs = useRef([]), last = useRef(null);
  const sets = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    return Object.fromEntries(Object.entries(shapes()).map(([k, g]) => { const m = new THREE.InstancedMesh(g, material, CAP[k]); m.count = 0; m.frustumCulled = false; m.castShadow = k !== 'stake'; m.receiveShadow = true; return [k, m]; }));
  }, []);
  const clearSigns = () => { signs.current.forEach(s => { root.current?.remove(s); disposeGroup(s); }); signs.current = []; };
  useEffect(() => {
    const g = root.current; Object.values(sets).forEach(m => g.add(m));
    return () => { clearSigns(); Object.values(sets).forEach(m => { g.remove(m); m.geometry.dispose(); m.dispose(); }); TRUNKS.remove('build-sites'); last.current = null; };
  }, [sets]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const { x, z } = camera.position, l = last.current, v = claimsVersion();
    if (l && l.v === v && Math.hypot(x - l.x, z - l.z) < 120) return;
    last.current = { x, z, v };
    clearSigns();
    const n = Object.fromEntries(Object.keys(sets).map(k => [k, 0])), solid = [];
    for (const c of savedClaims()) {
      if (Math.hypot(c.x - x, c.z - z) > VIEW) continue;
      for (const it of siteItems(c)) {
        if (n[it.kind] >= CAP[it.kind]) continue;
        dummy.position.set(it.x, height(it.x, it.z), it.z); dummy.rotation.set(0, it.ry, 0); dummy.scale.setScalar(it.s); dummy.updateMatrix(); sets[it.kind].setMatrixAt(n[it.kind]++, dummy.matrix);
        if (SOLID[it.kind]) solid.push([it.x, it.z, SOLID[it.kind] * it.s, 99]);
      }
      if (!onShoulder(c.x - c.w / 2 + Math.min(8, c.w / 4), c.z + c.d / 2 - 1.5, 1.5)) { const s = sign(c); signs.current.push(s); root.current.add(s); }
    }
    for (const [k, m] of Object.entries(sets)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }
    TRUNKS.set('build-sites', solid);
  });
  return <group ref={root} />;
}
