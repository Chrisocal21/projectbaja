// World plan E2 (PROPOSAL, Nov 30): the birds of worlds/birds.js drawn instanced. Small birds flap by switching each one between a
// wings-up and a wings-down shape; vultures glide on flat, slightly raised wings and lean into their turn. Daytime only.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height } from './county.js';
import { farmAt } from './farmLayout.js';
import { clockHour } from '../game/clock.js';
import { dayPhase } from './clock.js';
import { flocksNear, flockBird, vulturesNear } from './birds.js';

const CAP_SMALL = 200, CAP_BIG = 24;

/** a bird facing +z: a thin body and two wings of span `span`, each raised by `lift` radians at the shoulder */
function birdShape(span, len, lift) {
  const wing = side => { const g = new THREE.BufferGeometry(), h = span / 2, c = Math.cos(lift) * h, y = Math.sin(lift) * h * 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, len * 0.25, side * c, y, -len * 0.05, 0, 0, -len * 0.2], 3)); g.computeVertexNormals(); return g; };
  const body = new THREE.ConeGeometry(len * 0.09, len, 5).rotateX(Math.PI / 2).toNonIndexed(); body.deleteAttribute('uv');
  return mergeGeometries([body, wing(1), wing(-1)]);
}

export default function Birds() {
  const { camera } = useThree(), group = useRef();
  const m = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ color: '#24211f', roughness: 1, side: THREE.DoubleSide });
    const make = (g, cap) => { const im = new THREE.InstancedMesh(g, mat, cap); im.count = 0; im.frustumCulled = false; return im; };
    return { up: make(birdShape(0.42, 0.24, 0.6), CAP_SMALL), down: make(birdShape(0.42, 0.24, -0.45), CAP_SMALL), big: make(birdShape(1.75, 0.7, 0.12), CAP_BIG) };
  }, []);
  useEffect(() => { const g = group.current; Object.values(m).forEach(o => g.add(o)); return () => Object.values(m).forEach(o => { g.remove(o); o.geometry.dispose(); }); }, [m]);
  const d = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const day = dayPhase(clockHour()) > 0.12, t = clock.elapsedTime, px = camera.position.x, pz = camera.position.z;
    let nu = 0, nd = 0, nb = 0;
    if (day) {
      const farm = (x, z) => farmAt(x, z)?.part === 'field';
      for (const f of flocksNear(px, pz, t, farm)) {
        const g = height(f.x, f.z);
        for (let b = 0; b < f.n; b++) {
          const p = flockBird(f, b, t), up = p.flap < 0.5, mesh = up ? m.up : m.down, i = up ? nu : nd; if (i >= CAP_SMALL) continue;
          d.position.set(p.x, g + p.y, p.z); d.rotation.set(0, p.heading, 0); d.scale.setScalar(1); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
          if (up) nu++; else nd++;
        }
      }
      for (const v of vulturesNear(px, pz, t)) {
        if (nb >= CAP_BIG) break;
        d.position.set(v.x, height(v.x, v.z) + v.y, v.z); d.rotation.set(0, v.heading, 0); d.rotateZ(-0.25); d.scale.setScalar(1); d.updateMatrix(); m.big.setMatrixAt(nb++, d.matrix);
      }
    }
    m.up.count = nu; m.down.count = nd; m.big.count = nb;
    for (const o of Object.values(m)) o.instanceMatrix.needsUpdate = true;
  });
  return <group ref={group} />;
}
