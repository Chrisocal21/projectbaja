// A picture, seen from above, of where the roads run across the farmland round you (read by the terrain shader: farmShader.js).
// Red: the dirt shoulder along every road. Green: the ditch bank beyond it. Blue: one side of every field a road cuts in two,
// which the shader draws as a second field with its own crop.
import * as THREE from 'three';
import { SHOULDER, ROAD_BANK, crossings, sidePolygon } from './farmRoads.js';
import { CELL, parcelOfCell, parcelRect } from './farmLayout.js';

const PX = 2048, SPAN = 6144;   // 3 m a pixel
let canvas = null;
const texture = new THREE.Texture(); texture.flipY = false; texture.generateMipmaps = false; texture.minFilter = texture.magFilter = THREE.LinearFilter;
export const farmRoadUniforms = { tFarmRoad: { value: texture }, uFarmRoad: { value: new THREE.Vector3(0, 0, 0) } };   // x0, z0, 1 / span (0 = not drawn yet)

export function paintFarmRoads(index, cx, cz) {
  if (!canvas) { canvas = document.createElement('canvas'); canvas.width = canvas.height = PX; texture.image = canvas; }
  const g = canvas.getContext('2d'), x0 = cx - SPAN / 2, z0 = cz - SPAN / 2, k = PX / SPAN;
  const near = index.lines.filter(l => {
    if (!l.box) { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const p of l.pts) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); } l.box = [a, b, c, d]; }
    return l.box[1] > x0 && l.box[0] < x0 + SPAN && l.box[3] > z0 && l.box[2] < z0 + SPAN;
  });
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, PX, PX);
  // one side of each field a road crosses (two roads across one field make a patchwork of sides)
  g.globalCompositeOperation = 'difference'; g.fillStyle = '#0000ff';
  for (const line of near) {
    const parcels = new Map();
    for (let i = 1; i < line.pts.length; i++) {
      const a = line.pts[i - 1], b = line.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20));
      for (let s = 0; s <= n; s++) {
        const x = a.x + (b.x - a.x) * s / n, z = a.z + (b.z - a.z) * s / n;
        if (x < x0 || x > x0 + SPAN || z < z0 || z > z0 + SPAN) continue;
        const p = parcelOfCell(Math.floor(x / CELL.w), Math.floor(z / CELL.d)); if (p.type === 'field') parcels.set(p.id, p);
      }
    }
    for (const p of parcels.values()) {
      const rect = parcelRect(p);
      for (const run of crossings(rect, line.pts)) {
        g.beginPath(); sidePolygon(rect, run).forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q.x - x0) * k, (q.z - z0) * k)); g.closePath(); g.fill();
      }
    }
  }
  g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  for (const [color, extra] of [['#00ff00', SHOULDER + ROAD_BANK], ['#ff0000', SHOULDER]]) {
    g.strokeStyle = color;
    for (const line of near) { g.lineWidth = (line.half + extra) * 2 * k; g.beginPath(); line.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p.x - x0) * k, (p.z - z0) * k)); g.stroke(); }
  }
  texture.needsUpdate = true;
  farmRoadUniforms.uFarmRoad.value.set(x0, z0, 1 / SPAN);
}
