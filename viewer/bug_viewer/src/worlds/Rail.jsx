// World plan F2 (PROPOSAL): the rail line of worlds/railLine.js drawn: the stone bed, the ties, the rails, rubber crossing panels where
// a road crosses, crossbucks (and on a highway, signal masts with their gates up), a buffer stop at each end, and freight cars standing
// on the yard sidings north of El Centro, and a short girder bridge where the line crosses a creek. Built once (the whole line is only a few thousand pieces). ?realmap only. Code shapes.
import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAIL, railCrossings, railBed, railBridges, railDeck, railTop, height } from './county.js';
import { GAUGE, BALLAST } from './railLine.js';
import { TRUNKS } from './biomes/trunks.js';

const TIE_GAP = 0.6, TIE = { w: 2.6, h: 0.16, d: 0.24 }, RAIL_H = 0.15;
const mats = {
  bed: new THREE.MeshStandardMaterial({ color: '#8c8478', roughness: 1, side: THREE.DoubleSide }),
  tie: new THREE.MeshStandardMaterial({ color: '#4d4239', roughness: 1 }),
  rail: new THREE.MeshStandardMaterial({ color: '#77716b', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
};

/** heading and sideways unit vector at point i of a line */
function frame(L, i) {
  const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
  return { tx, tz, nx: -tz, nz: tx };
}
/** how far down the rails sink into a crossing road (0 = on the bed, 1 = flush with the road) */
const sunk = (x, z) => 1 - Math.min(1, railBed(x, z) / BALLAST.h);

function strip(rows, close = false) {   // rows: [[x, y, z] ...] per station, same length; quads between neighbouring stations and columns
  const pos = [], idx = [], n = rows[0].length;
  rows.forEach(r => r.forEach(p => pos.push(...p)));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1 + (close ? 1 : 0); j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + j, d = (i + 1) * n + (j + 1) % n; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function paint(g, color) { const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv'); const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out; }
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
const wheel = (x, z) => paint(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12).rotateZ(Math.PI / 2).translate(x, 0.42, z), '#2d2a27');

/** a freight car `len` long on two trucks, nose along +z, standing on the rails (y = 0 at the top of the ties) */
export function freightCar(kind, len) {
  const trucks = [-len / 2 + 2.4, len / 2 - 2.4].flatMap(z => [box(2.4, 0.5, 2.6, 0, 0.35, z, '#2d2a27'), ...[-1, 1].flatMap(dz => [-0.72, 0.72].map(x => wheel(x, z + dz * 0.85)))]);
  const ends = [-1, 1].map(sd => box(0.3, 0.25, 0.3, 0, 1.05, sd * (len / 2 + 0.1), '#2d2a27'));
  if (kind === 'tank') return mergeGeometries([...trucks, ...ends, box(2.6, 0.3, len, 0, 0.9, 0, '#2d2a27'), paint(new THREE.CylinderGeometry(1.45, 1.45, len - 1.2, 16).rotateX(Math.PI / 2).translate(0, 2.55, 0), '#2f2f31'),
    paint(new THREE.CylinderGeometry(0.55, 0.6, 0.45, 12).translate(0, 4.15, 0), '#2f2f31'), box(1.6, 0.06, 1.0, 0, 4.0, 0, '#575652'), ...[-1, 1].map(sd => box(0.05, 0.05, len - 2, sd * 1.5, 1.2, 0, '#575652'))]);
  if (kind === 'boxcar') return mergeGeometries([...trucks, ...ends, box(3.0, 0.3, len, 0, 0.9, 0, '#3a2f29'), box(3.0, 3.1, len - 0.2, 0, 1.2, 0, '#7a3b2a'), box(3.1, 0.12, len, 0, 4.3, 0, '#6a3324'),
    ...[-1, 1].map(sd => box(0.06, 2.6, 3.0, sd * 1.53, 1.35, 0, '#6b3426')), ...[-1, 1].flatMap(sd => Array.from({ length: 7 }, (_, i) => box(0.04, 3.0, 0.1, sd * 1.52, 1.25, -len / 2 + 1.5 + i * (len - 3) / 6, '#5e2e22')))]);
  return mergeGeometries([...trucks, ...ends, box(3.0, 0.3, len, 0, 0.9, 0, '#3a3a38'),   // a covered hopper: sloped bays under a round-shouldered body
    ...[-1, 0, 1].map(i => paint(new THREE.ConeGeometry(1.4, 1.1, 4).rotateY(Math.PI / 4).rotateX(Math.PI).translate(0, 1.15, i * len / 3.4), '#9b9a94')),
    box(3.1, 2.4, len - 0.6, 0, 1.6, 0, '#a9a8a2'), paint(new THREE.CylinderGeometry(1.55, 1.55, len - 0.6, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 4.0, 0), '#a9a8a2'),
    box(0.5, 0.12, len - 1.6, 0, 5.5, 0, '#8d8c86')]);
}
function crossbuck(signal) {
  const parts = [box(0.12, 3.6, 0.12, 0, 0, 0, '#c9c9c4'), ...[0.6, -0.6].map(a => paint(new THREE.BoxGeometry(1.5, 0.24, 0.04).rotateZ(a).translate(0, 3.35, 0.08), '#f0efe8'))];
  if (signal) parts.push(box(1.3, 0.1, 0.1, 0, 2.45, 0.1, '#2b2b2b'), ...[-0.55, 0.55].flatMap(x => [paint(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14).rotateX(Math.PI / 2).translate(x, 2.45, 0.2), '#7a1d16'), paint(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 14).rotateX(Math.PI / 2).translate(x, 2.45, 0.16), '#1f1f1f')]),
    box(0.5, 0.9, 0.4, 0.45, 0, -0.1, '#9a9b98'));   // the gate mechanism (the arm itself swings: worlds/Train.jsx)
  return mergeGeometries(parts);
}
/** where each crossing's signs stand: [{ x, z, ry, signal, half, cs (the crossing's arc length) }] (local +z faces the traffic coming
 *  toward the track, local -x points across the road) */
export function crossingSigns() {
  const out = [];
  for (const c of railCrossings()) {
    const signal = /CA-|I-|US-|highway|Main St/.test(c.name || '');   // the highways and El Centro's Main Street have signals and gates
    for (const sd of [-1, 1]) {   // on the right of the road for traffic coming toward the track from each side
      const fx = c.rd.x * sd, fz = c.rd.z * sd, x = c.x - fx * (BALLAST.foot / 2 + 2.5) - fz * (c.half + 3.5), z = c.z - fz * (BALLAST.foot / 2 + 2.5) + fx * (c.half + 3.5);
      out.push({ x, z, ry: Math.atan2(-fx, -fz), signal, half: c.half, cs: c.s });
    }
  }
  return out;
}
const bufferStop = () => mergeGeometries([...[-0.75, 0.75].map(x => box(0.2, 1.1, 0.2, x, 0, 0, '#3a3836')), box(2.0, 0.5, 0.3, 0, 0.7, 0.1, '#b8261c'), box(1.0, 0.5, 0.31, 0, 0.7, 0.1, '#f0efe8'),
  ...[-0.75, 0.75].map(x => paint(new THREE.BoxGeometry(0.15, 0.15, 1.8).rotateX(-0.55).translate(x, 0.5, -0.75), '#3a3836'))]);

/** the pose of a point `d` m along line L: { x, z, ry } */
function along(L, d) {
  let acc = 0;
  for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); if (acc + l >= d) { const t = (d - acc) / l; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ry: Math.atan2(b.x - a.x, b.z - a.z) }; } acc += l; }
  const a = L[L.length - 2], b = L[L.length - 1]; return { x: b.x, z: b.z, ry: Math.atan2(b.x - a.x, b.z - a.z) };
}
const lineLen = L => L.reduce((s, p, i) => s + (i ? Math.hypot(p.x - L[i - 1].x, p.z - L[i - 1].z) : 0), 0);

function build() {
  const tracks = [RAIL.main, ...RAIL.sidings], bedRows = [], beds = [], railGeo = [], ties = [];
  tracks.forEach((L, k) => {
    const deck = L.map(p => (k ? null : railDeck(p.x, p.z))), top = L.map((p, i) => deck[i] ?? height(p.x, p.z)), dip = L.map((p, i) => (deck[i] != null ? 0 : sunk(p.x, p.z))), rows = [];
    let run = [];
    const flush = () => { if (run.length > 1) beds.push(strip(run)); run = []; };
    L.forEach((p, i) => {
      const f = frame(L, i), at = d => [p.x + f.nx * d, height(p.x + f.nx * d, p.z + f.nz * d) + 0.01 + k * 0.012, p.z + f.nz * d];   // (a hair apart where yard beds overlap)
      if (dip[i] > 0.9 || deck[i] != null) flush(); else run.push([at(-BALLAST.foot / 2), at(-BALLAST.top / 2), at(BALLAST.top / 2), at(BALLAST.foot / 2)]);
      const y = top[i] + TIE.h - dip[i] * (TIE.h + RAIL_H - 0.02);
      rows.push([-1, 1].map(sd => [-0.035, 0.035].map(w => [p.x + f.nx * (sd * GAUGE / 2 + w), y, p.z + f.nz * (sd * GAUGE / 2 + w)])));
    });
    flush();
    for (const sd of [0, 1]) railGeo.push(strip(rows.map(r => [[r[sd][0][0], r[sd][0][1], r[sd][0][2]], [r[sd][0][0], r[sd][0][1] + RAIL_H, r[sd][0][2]], [r[sd][1][0], r[sd][1][1] + RAIL_H, r[sd][1][2]], [r[sd][1][0], r[sd][1][1], r[sd][1][2]]])));
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
      for (let d = (i ? 0 : TIE_GAP / 2); d < l; d += TIE_GAP) { const t = d / l; if (dip[i] > 0.5) continue; ties.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: top[i] + (top[i + 1] - top[i]) * t, ry }); }
    }
  });
  const painted = [], solid = [];
  const place = (g, x, z, ry, y = height(x, z)) => painted.push(g.clone().rotateY(ry).translate(x, y, z));
  for (const c of railCrossings()) {
    const L = c.half / Math.sin(c.angle * Math.PI / 180) + 1.5;
    painted.push(paint(new THREE.BoxGeometry(TIE.w + 0.4, 0.05, L * 2), '#3d3b38').rotateY(c.ry).translate(c.x, height(c.x, c.z) + 0.01, c.z));
  }
  for (const g of crossingSigns()) { place(crossbuck(g.signal), g.x, g.z, g.ry); solid.push([g.x, g.z, 0.3, 99]); }
  for (const b of railBridges()) {   // two plate girders under the ties, a concrete abutment at each bank and a pier in the middle
    const m = RAIL.main, len = b.s1 - b.s0, ends = [along(m, b.s0), along(m, b.s1)], mid = along(m, (b.s0 + b.s1) / 2), y = (b.y0 + b.y1) / 2 - 0.01;   // the girders' tops, under the ties
    painted.push(...[-1, 1].map(sd => box(0.3, 1.1, len + 1, sd * 1.0, -1.1, 0, '#4a4642').rotateY(mid.ry).translate(mid.x, y, mid.z)));
    for (const [i, e] of ends.entries()) { const g = height(e.x, e.z), top = i ? b.y1 : b.y0; painted.push(box(4.6, top - g + 2.2, 1.6, 0, g - 2.2 - top + 0.02, 0, '#a39d92').rotateY(e.ry).translate(e.x, top - 0.02, e.z)); solid.push([e.x, e.z, 2.3, 99]); }
    if (len > 22) { const g = height(mid.x, mid.z); painted.push(box(1.0, y - 1.1 - g + 1.5, 3.4, 0, 0, 0, '#a39d92').rotateY(mid.ry).translate(mid.x, g - 1.5, mid.z)); }
    for (let d = 0; d <= len; d += 2) { const p = along(m, b.s0 + d); solid.push([p.x, p.z, 1.6, 99]); }   // nothing drives under it or along it
  }
  const m = RAIL.main, e0 = along(m, 2), e1 = along(m, lineLen(m) - 2);
  place(bufferStop(), e0.x, e0.z, e0.ry, railTop(e0.x, e0.z) + TIE.h); place(bufferStop(), e1.x, e1.z, e1.ry + Math.PI, railTop(e1.x, e1.z) + TIE.h);   // facing back along the track
  const cars = { boxcar: freightCar('boxcar', 15.5), hopper: freightCar('hopper', 18) };
  RAIL.sidings.forEach((L, k) => {
    const len = lineLen(L); let d = 55 + k * 14, n = 0;
    while (d < len - 55) {
      const kind = (k * 3 + n) % 5 < 2 ? 'hopper' : 'boxcar', l = kind === 'hopper' ? 18 : 15.5, p = along(L, d + l / 2);
      if ((n + k) % 7 !== 6) { place(cars[kind], p.x, p.z, p.ry, height(p.x, p.z) + TIE.h + RAIL_H); for (let q = -l / 2 + 1.6; q <= l / 2 - 1.6; q += 3.1) solid.push([p.x + Math.sin(p.ry) * q, p.z + Math.cos(p.ry) * q, 1.55, 99]); }
      d += l + 1.3; n++;
    }
  });
  return { bed: mergeGeometries(beds), rails: mergeGeometries(railGeo), ties, painted: mergeGeometries(painted), solid };
}

export default function Rail() {
  const B = useMemo(() => (RAIL ? build() : null), []);
  const tieMesh = useMemo(() => {
    if (!B) return null;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(TIE.w, TIE.h, TIE.d).translate(0, TIE.h / 2, 0), mats.tie, B.ties.length), d = new THREE.Object3D();
    B.ties.forEach((t, i) => { d.position.set(t.x, t.y, t.z); d.rotation.set(0, t.ry, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.receiveShadow = true; m.computeBoundingSphere(); return m;
  }, [B]);
  useEffect(() => { if (!B) return; TRUNKS.set('rail', B.solid); return () => TRUNKS.remove('rail'); }, [B]);
  if (!B) return null;
  return <>
    <mesh geometry={B.bed} material={mats.bed} receiveShadow />
    <mesh geometry={B.rails} material={mats.rail} castShadow />
    <primitive object={tieMesh} />
    <mesh geometry={B.painted} material={mats.paint} castShadow receiveShadow />
  </>;
}
