// A rough stand-in for the far ground. The detailed tiles (County.jsx StreamTerrain) take about a minute to fill out to the horizon;
// until then distant poles, rocks and trees hung in the sky and the land ended in white. This is one coarse sheet, built in a second
// or so, that sits just under the real ground and so only shows where a tile has not arrived yet.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { height } from './county.js';
import { valleyAt } from './cover.js';
import { game } from '../game/store.js';

const SPAN = 4800, STEP = 100, MOVE = 300;
const HOLE = 600, HOLE_DROP = 40;   // around you the real ground is always first: keep the stand-in far below it
const SINK = 3, SLOPE_SINK = 0.4;   // measured: no point of it pokes above the real ground at the garage, the hills or the badlands
const FARM = new THREE.Color('#8d8450'), DESERT = new THREE.Color('#b0946a'), HILL = new THREE.Color('#917356');

function* build(cx, cz, geometry, until) {
  // heights every half step (padded), so the "lowest ground near this point" search catches the narrow gullies
  const n = Math.round(SPAN * 2 / STEP) + 1, half = STEP / 2, P = 2 * n + 3, H = new Float32Array(P * P);
  const x0 = cx - SPAN, z0 = cz - SPAN;
  for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) { H[j * P + i] = height(x0 + (i - 2) * half, z0 + (j - 2) * half); if (!(i & 15) && performance.now() >= until.t) yield; }
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), c = new THREE.Color();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * STEP, z = z0 + j * STEP, h = H[(2 * j + 2) * P + 2 * i + 2];
      let low = h; for (let b = 0; b <= 4; b++) for (let a = 0; a <= 4; a++) low = Math.min(low, H[(2 * j + b) * P + 2 * i + a]);
      const near = Math.hypot(x - cx, z - cz) < HOLE;
      pos.set([x, low - SINK - SLOPE_SINK * (h - low) - (near ? HOLE_DROP : 0), z], (j * n + i) * 3);
      if (valleyAt(x, z) > 0.5) c.copy(FARM); else c.copy(DESERT).lerp(HILL, THREE.MathUtils.clamp((h - 25) / 90, 0, 1));
      col.set([c.r, c.g, c.b], (j * n + i) * 3);
    }
    if (performance.now() >= until.t) yield;
  }
  const idx = [];
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, d = a + n, e = d + 1; idx.push(a, d, b, b, d, e); }
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setIndex(idx); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  return geometry;
}

export default function TerrainBackdrop() {
  const { camera } = useThree(), mesh = useRef(), job = useRef(null), at = useRef({ x: 1e9, z: 1e9 }), until = useRef({ t: 0 });
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), []);
  useEffect(() => () => { mesh.current?.geometry.dispose(); material.dispose(); }, [material]);
  useFrame(() => {
    const p = game.onFoot || game.flyMode ? camera.position : game.pos, m = mesh.current; if (!p || !m) return;
    if (!job.current) {
      if (Math.hypot(p.x - at.current.x, p.z - at.current.z) < MOVE) return;
      at.current = { x: p.x, z: p.z };
      const x = Math.round(p.x / STEP) * STEP, z = Math.round(p.z / STEP) * STEP;
      job.current = build(x, z, new THREE.BufferGeometry(), until.current);
    }
    until.current.t = performance.now() + (m.visible ? 3 : 8);   // the first one is worth hurrying: it is what fills the horizon on arrival
    const r = job.current.next();
    if (r.done) { const old = m.geometry; m.geometry = r.value; m.visible = true; old.dispose(); job.current = null; }
  });
  return <mesh ref={mesh} material={material} visible={false} />;
}
