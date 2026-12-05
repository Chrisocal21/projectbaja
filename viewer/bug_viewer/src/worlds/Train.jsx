// World plan F3 (PROPOSAL): the local freight of worlds/train.js on the rail line, drawn instanced (one mesh per kind of car), plus the
// crossing gates that swing down and the lamps that flash while it is near. Solid: it carries its own colliders. No sound (on hold).
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAIL, height } from './county.js';
import { STEP } from './railLine.js';
import { freightCar, crossingSigns } from './Rail.jsx';
import { layout, newTrain, stepTrain, leadS, heading, crossingActive, CONSIST } from './train.js';
import { TRUNKS } from './biomes/trunks.js';
import { game } from '../game/store.js';

const ON_RAIL = 0.31;   // the top of the rails above the bed

function paint(g, color) { const out = g.index ? g.toNonIndexed() : g; out.deleteAttribute('uv'); const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out; }
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
const wheel = (x, z) => paint(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 12).rotateZ(Math.PI / 2).translate(x, 0.5, z), '#2d2a27');

/** a road-switcher diesel, `len` long, cab and short hood toward +z. Plain paint, no railroad's colours or name (PROPOSAL) */
function loco(len) {
  const body = '#3f5160', stripe = '#e3ddcc', dark = '#262626', h = len / 2;
  const trucks = [-h + 3.4, h - 3.4].flatMap(z => [box(2.5, 0.6, 4.2, 0, 0.4, z, dark), ...[-1.7, 0, 1.7].flatMap(dz => [-0.72, 0.72].map(x => wheel(x, z + dz)))]);
  return mergeGeometries([...trucks, box(3.0, 0.4, len, 0, 1.1, 0, dark), box(2.4, 1.1, 6, 0, 0.35, 0, '#34393d'),
    box(2.2, 2.7, len - 7.5, 0, 1.5, -3.2, body), box(2.24, 0.18, len - 7.5, 0, 2.6, -3.2, stripe), box(1.6, 0.3, 5, 0, 4.2, -4, '#596a77'),
    box(3.0, 3.0, 3.0, 0, 1.5, h - 4.6, body), box(3.04, 0.18, 3.04, 0, 2.6, h - 4.6, stripe), box(3.1, 0.15, 3.2, 0, 4.5, h - 4.6, dark),
    box(2.6, 0.8, 0.06, 0, 3.3, h - 3.08, '#1d2328'), ...[-1, 1].map(sd => box(0.06, 0.8, 1.6, sd * 1.52, 3.3, h - 4.6, '#1d2328')),
    box(2.2, 1.6, 2.2, 0, 1.5, h - 2.0, body), box(0.5, 0.25, 0.08, 0, 2.9, h - 0.86, '#fff4cc'),
    ...[-1, 1].map(sd => box(0.04, 0.04, len - 1, sd * 1.45, 2.4, 0, '#c9c4b4')), box(3.0, 0.5, 0.3, 0, 1.0, h, '#b8261c'), box(3.0, 0.5, 0.3, 0, 1.0, -h, '#b8261c')]);
}

let TOP = null;   // the top of the bed at each point of the main line, worked out once
/** the point of the main line at arc length s, with the height of its rails: { x, z, y } */
function at(s) {
  TOP ??= RAIL.main.map(p => height(p.x, p.z) + ON_RAIL);
  const L = RAIL.main; let lo = 0, hi = L.length - 1;
  s = Math.max(0, Math.min(L[hi].s, s));
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m].s <= s) lo = m; else hi = m; }
  const a = L[lo], b = L[hi], t = (s - a.s) / (b.s - a.s || 1);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: TOP[lo] + (TOP[hi] - TOP[lo]) * t };
}
/** how far along the main line a point is, if it stands on the track (within 3.2 m of the middle), else null */
function onTrack(x, z) {
  const n = RAIL.index.near(x, z, 3.2); if (!n || n.line !== 0) return null;
  return RAIL.main[n.i].s + n.t * (RAIL.main[n.i + 1].s - RAIL.main[n.i].s);
}

export default function Train() {
  const { cars, length } = useMemo(() => layout(), []);
  const lineLen = RAIL ? RAIL.main[RAIL.main.length - 1].s : 0;
  const st = useRef(RAIL ? newTrain(lineLen, length, 90) : null), colAt = useRef(-1e9);
  const meshes = useMemo(() => {
    if (!RAIL) return null;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), count = k => CONSIST.filter(c => c === k).length;
    const geo = { loco: loco(21), boxcar: freightCar('boxcar', 15.5), hopper: freightCar('hopper', 18), tank: freightCar('tank', 17) };
    return Object.fromEntries(Object.entries(geo).map(([k, g]) => { const m = new THREE.InstancedMesh(g, mat, Math.max(1, count(k))); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return [k, m]; }));
  }, []);
  const signs = useMemo(() => (RAIL ? crossingSigns().filter(g => g.signal).map(g => ({ ...g, y: height(g.x, g.z), down: 0 })) : []), []);
  const gateRefs = useRef([]), lampMats = useMemo(() => [0, 1].map(() => new THREE.MeshStandardMaterial({ color: '#3a0d0a', emissive: '#ff2a1a', emissiveIntensity: 0 })), []);
  const group = useRef(), d = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => { if (typeof window !== 'undefined') window.__train = st; }, []);   // test hook
  useEffect(() => { if (!meshes) return; const g = group.current; Object.values(meshes).forEach(m => g.add(m)); return () => { Object.values(meshes).forEach(m => { g.remove(m); m.geometry.dispose(); }); TRUNKS.remove('train'); }; }, [meshes]);
  useFrame((_, rawDt) => {
    if (!RAIL || !meshes) return;
    const dt = game.paused ? 0 : Math.min(rawDt, 0.1);
    // anything on the track ahead of the leading end: you (on foot or driving) and the car you came in
    let s0 = st.current; const lead = leadS(s0, length), dir = heading(s0); let blocked = Infinity;
    if (dir) for (const p of [game.pos, game.pose].filter(Boolean)) { const s = onTrack(p.x, p.z); if (s != null && (s - lead) * dir > -2) blocked = Math.min(blocked, Math.abs(s - lead)); }
    st.current = s0 = stepTrain(s0, dt, lineLen, length, blocked);
    const n = { loco: 0, boxcar: 0, hopper: 0, tank: 0 }, solid = [];
    for (const c of cars) {
      const sc = s0.s + c.at, f = at(sc + c.len / 2 - 2.4), b = at(sc - c.len / 2 + 2.4), x = (f.x + b.x) / 2, z = (f.z + b.z) / 2;
      const ry = Math.atan2(f.x - b.x, f.z - b.z) + (c.flip ? Math.PI : 0), pitch = Math.atan2(f.y - b.y, Math.hypot(f.x - b.x, f.z - b.z));
      d.position.set(x, (f.y + b.y) / 2, z); d.rotation.set(c.flip ? pitch : -pitch, ry, 0, 'YXZ'); d.updateMatrix();
      meshes[c.kind].setMatrixAt(n[c.kind]++, d.matrix);
      for (let q = -c.len / 2 + 1.6; q <= c.len / 2 - 1.6; q += 3.2) { const p = at(sc + q); solid.push([p.x, p.z, 1.6, 99]); }
    }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    if (Math.abs(s0.s - colAt.current) > 0.8) { colAt.current = s0.s; TRUNKS.set('train', solid); }   // only when it has moved
    // the crossings: gates swing down ahead of the train and up once it has gone; the two lamps take turns
    const now = performance.now() / 1000, flash = Math.floor(now * 1.8) % 2;
    let any = false;
    signs.forEach((g, i) => {
      const on = crossingActive(s0, length, g.cs); any ||= on;
      g.down += ((on ? 1 : 0) - g.down) * Math.min(1, rawDt * 0.9);
      const r = gateRefs.current[i]; if (r) r.rotation.z = g.down * Math.PI / 2;
    });
    lampMats[0].emissiveIntensity = any ? (flash ? 2.2 : 0) : 0; lampMats[1].emissiveIntensity = any ? (flash ? 0 : 2.2) : 0;
  });
  if (!RAIL) return null;
  const lamp = new THREE.CircleGeometry(0.15, 14);
  return <group ref={group}>
    {signs.map((g, i) => <group key={i} position={[g.x, g.y, g.z]} rotation={[0, g.ry, 0]}>
      {[-0.55, 0.55].map((x, k) => <mesh key={k} geometry={lamp} material={lampMats[k]} position={[x, 2.45, 0.255]} />)}
      <group position={[0.45, 1.0, -0.1]} ref={el => { gateRefs.current[i] = el; }}>
        {Array.from({ length: Math.ceil((g.half + 3) / 0.6) }, (_, k) => <mesh key={k} position={[0, 0.3 + k * 0.6, 0]}><boxGeometry args={[0.1, 0.6, 0.1]} /><meshStandardMaterial color={k % 2 ? '#b8261c' : '#f0efe8'} /></mesh>)}
      </group>
    </group>)}
  </group>;
}
