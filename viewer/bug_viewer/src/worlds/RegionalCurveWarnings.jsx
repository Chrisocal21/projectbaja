import React, { useEffect, useMemo } from 'react';
import { useNearSites } from './drawDistance.js';
import * as THREE from 'three';
import { highways, groundHeight } from './county.js';
import { border } from './border.js';
import { curveWarnings } from './roadsideWarnings.js';

function warningTexture(turn) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.translate(128, 128);
  g.fillStyle = '#e9b83f'; g.strokeStyle = '#28251d'; g.lineWidth = 11;
  g.beginPath(); g.moveTo(0, -113); g.lineTo(113, 0); g.lineTo(0, 113); g.lineTo(-113, 0); g.closePath(); g.fill(); g.stroke();
  if (turn === 'trail') {
    g.fillStyle = '#24231e'; g.textAlign = 'center'; g.font = 'bold 35px sans-serif';
    g.fillText('TRAIL', 0, 2); g.font = 'bold 22px sans-serif'; g.fillText('JUNCTION', 0, 31);
  } else {
  g.scale(turn === 'left' ? -1 : 1, 1);
  g.strokeStyle = '#24231e'; g.lineWidth = 22; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-49, 65); g.lineTo(-49, 12); g.quadraticCurveTo(-49, -42, 29, -42); g.stroke();
  g.fillStyle = '#24231e'; g.beginPath(); g.moveTo(59, -42); g.lineTo(17, -70); g.lineTo(17, -14); g.closePath(); g.fill();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

export default function RegionalCurveWarnings() {
  const sites = useMemo(() => {
    const network = highways(), water = border().waterAt;
    const signs = curveWarnings(network, water, groundHeight);
    for (const { road, s, other, along } of network.junctions) {
      for (const [route, at] of [[road, s], [other, along]]) for (const dir of [-1, 1]) {
        const available = dir === 1 ? at : route.total - at;
        if (available < 15) continue;
        const lead = Math.min(available - 3, route.kind === 'dirt' ? 42 : 80);
        const target = at - dir * lead;
        let lo = 0, hi = route.pts.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (route.pts[m].s < target) lo = m + 1; else hi = m; }
        const p = route.pts[lo], offset = dir * (route.style.half + 2.8);
        const x = p.x + p.tz * offset, z = p.z - p.tx * offset;
        if (water(x, z) != null || network.isNear(x, z, 0.6)) continue;
        signs.push({ x, y: groundHeight(x, z), z, h: Math.atan2(dir * p.tx, dir * p.tz) + Math.PI, turn: 'trail' });
      }
    }
    for (const road of network.roads) {
      if (road.kind !== 'ramp' || !road.name.includes(' to ')) continue;
      const destination = road.name.split(' to ')[1];
      const p = road.pts[Math.floor(road.pts.length / 4)], end = road.pts.at(-1);
      const direction = Math.abs(end.tx) > Math.abs(end.tz) ? (end.tx > 0 ? 'EAST' : 'WEST') : (end.tz > 0 ? 'SOUTH' : 'NORTH');
      const city = destination === 'I-8' ? (direction === 'EAST' ? 'El Centro' : 'Beaches') :
        destination === 'I-5' && direction === 'NORTH' && road.name.startsWith('I-8 ') ? 'Los Angeles' : '';
      const x = p.x - p.tz * 8, z = p.z + p.tx * 8;
      if (water(x,z) != null || network.isNear(x,z,1)) continue;
      signs.push({ x, z, y: groundHeight(x,z), h: Math.atan2(p.tx,p.tz) + Math.PI, guide: destination + ' ' + direction, city });
    }
    return signs;
  }, []);
  const maps = useMemo(() => ({ trail: warningTexture('trail'), left: warningTexture('left'), right: warningTexture('right') }), []);
  const guides = useMemo(() => {
    const out = {};
    for (const p of sites) {
      if (!p.guide || out[p.guide + p.city]) continue;
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 224;
      const g = canvas.getContext('2d');
      g.fillStyle = '#20573e'; g.fillRect(0,0,512,224);
      g.strokeStyle = '#f2eedc'; g.lineWidth = 5; g.strokeRect(8,8,496,208);
      g.fillStyle = '#fffbee'; g.textAlign = 'center'; g.font = 'bold 56px sans-serif';
      g.fillText(p.guide,256,p.city ? 97 : 132);
      g.font = '46px sans-serif'; g.fillText(p.city,256,168);
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      out[p.guide + p.city] = tex;
    }
    return out;
  }, [sites]);
  useEffect(() => () => Object.values(guides).forEach(t => t.dispose()), [guides]);
  useEffect(() => () => Object.values(maps).forEach(map => map.dispose()), [maps]);
  const near = useNearSites(sites);   // only the signs within the draw distance exist
  return <>{near.map(k => sites[k]).map((p, i) => <group key={near[i]} position={[p.x, p.y, p.z]} rotation={[0, p.h, 0]}>
    <mesh position={[0, 1.35, 0]} castShadow><cylinderGeometry args={[0.045, 0.055, 2.7, 6]} /><meshStandardMaterial color="#817f78" metalness={0.45} roughness={0.7} /></mesh>
    <mesh position={[0, 2.66, 0.02]} castShadow><planeGeometry args={p.guide ? [4.8, 2.1] : [1.25, 1.25]} /><meshStandardMaterial map={p.guide ? guides[p.guide + p.city] : maps[p.turn]} transparent alphaTest={0.05} side={THREE.DoubleSide} roughness={0.78} /></mesh>
  </group>)}</>;
}
