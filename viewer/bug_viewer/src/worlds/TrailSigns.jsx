// Warning signs at both ways into every hard section, and a heads-up as you drive toward one. Each sign says what is ahead and,
// for the vehicle you are in right now: SEND IT, CAUTION or TURN BACK. The posts are not solid and stand beside the road. PROPOSAL look.
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { height } from './county.js';
import { HAZARDS, VERDICTS, verdict, measureText } from './trailHazards.js';
import { scanHazards, hazards, hazardsVersion, currentRide } from '../game/trailWarnings.js';
import { game, say } from '../game/store.js';

const VIEW = 500, AHEAD = 20, WARN = 110, AGAIN = 90000;

function face(hazard, ride, v) {
  const el = document.createElement('canvas'); el.width = 512; el.height = 384; const g = el.getContext('2d');
  g.fillStyle = '#f6c31c'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#17140d'; g.lineWidth = 12; g.strokeRect(10, 10, 492, 364);
  g.textAlign = 'center'; g.fillStyle = '#17140d';
  g.font = '900 54px sans-serif'; g.fillText(HAZARDS[hazard.kind].name.toUpperCase(), 256, 92, 460);
  g.font = '800 46px sans-serif'; g.fillText(measureText(hazard), 256, 154, 460);
  const look = VERDICTS[v];
  g.fillStyle = look.color; g.fillRect(28, 190, 456, 166);
  g.fillStyle = v === 'care' ? '#17140d' : '#ffffff';
  g.font = '700 34px sans-serif'; g.fillText(ride.name.toUpperCase(), 256, 240, 430);
  g.font = '900 84px sans-serif'; g.fillText(look.word, 256, 328, 430);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeSign(hazard, end, ride) {
  // on the right-hand side of the road, a little before the section, facing whoever is coming
  const x = end.x - end.tx * AHEAD - end.tz * (hazard.half + 2.2), z = end.z - end.tz * AHEAD + end.tx * (hazard.half + 2.2);
  const group = new THREE.Group(), post = new THREE.MeshStandardMaterial({ color: '#6d5236' }), back = new THREE.MeshStandardMaterial({ color: '#8a6a2a' });
  for (const dx of [-0.8, 0.8]) group.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12).translate(dx, 0.8, 0), post));
  group.add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.575, 0.07).translate(0, 2.05, 0), [back, back, back, back, new THREE.MeshBasicMaterial({ map: face(hazard, ride, verdict(hazard, ride.cap)) }), back]));
  group.position.set(x, height(x, z), z); group.rotation.y = Math.atan2(-end.tx, -end.tz);
  return group;
}
const dispose = g => g.traverse(o => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { m.map?.dispose(); m.dispose(); }); });

export default function TrailSigns() {
  const { camera } = useThree(), root = useRef(), signs = useRef(new Map()), shown = useRef(null), warned = useRef(new Map()), wait = useRef(0), tick = useRef(0), prev = useRef(null);
  useEffect(() => () => { signs.current.forEach(s => dispose(s)); signs.current.clear(); shown.current = null; }, []);
  useFrame((_, dt) => {
    if ((wait.current += dt) < 3) return;   // let the world arrive first
    if (!scanHazards(6)) return;
    if ((tick.current += dt) < 0.25) return; tick.current = 0;
    const ride = currentRide(); if (!ride) return;
    const { x, z } = camera.position, s = shown.current, v = hazardsVersion();
    if (!s || s.v !== v || s.ride !== ride.key || Math.hypot(x - s.x, z - s.z) > 80) {
      const want = new Map();
      for (const h of hazards()) if (Math.hypot(h.x - x, h.z - z) < VIEW + h.length / 2) h.ends.forEach((end, i) => want.set(`${h.id}:${i}:${ride.key}`, [h, end]));
      for (const [k, g] of signs.current) if (!want.has(k)) { root.current.remove(g); dispose(g); signs.current.delete(k); }
      for (const [k, [h, end]] of want) if (!signs.current.has(k)) { const g = makeSign(h, end, ride); signs.current.set(k, g); root.current.add(g); }
      shown.current = { x, z, v, ride: ride.key };
    }
    // a heads-up while driving toward one
    const car = game.pose, was = prev.current; prev.current = car ? { x: car.x, z: car.z } : null;
    if (game.onFoot || game.flyMode || !car || !was) return;
    const mx = car.x - was.x, mz = car.z - was.z, moved = Math.hypot(mx, mz); if (moved < 0.4 || moved > 40) return;
    for (const h of hazards()) {
      const call = verdict(h, ride.cap); if (call === 'send') continue;
      for (const end of h.ends) {
        const dx = end.x - car.x, dz = end.z - car.z, d = Math.hypot(dx, dz);
        if (d > WARN || d < 6 || (mx * dx + mz * dz) / (moved * d) < 0.7 || (mx * end.tx + mz * end.tz) / moved < 0.4) continue;
        const key = h.id + ride.key; if (performance.now() - (warned.current.get(key) || -AGAIN) < AGAIN) continue;
        warned.current.set(key, performance.now());
        say(`${VERDICTS[call].word}: ${HAZARDS[h.kind].name.toLowerCase()} ahead, ${measureText(h)}.${h.kind === 'water' ? ` Your ${ride.name} wades to ${Math.round(ride.cap.wade * 100)} cm.` : ''}`);
        return;
      }
    }
  });
  return <group ref={root} />;
}
