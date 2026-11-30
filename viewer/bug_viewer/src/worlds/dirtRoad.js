// The one dirt road look (D3): a neutral grey texture that carries only the road's shape (two packed wheel tracks, a loose crown
// between them, a windrow of graded-off stones along each edge, a crisp ragged edge) and is tinted per vertex by the soil it crosses
// (worlds/dirtLook.js, County.jsx roadSoil). Wet ground is darker and shinier: per vertex (out of a ford) or everywhere (ROAD_WET, rain later).
import * as THREE from 'three';
import { tex, rnd, wrapDraw, blurred } from './TestCenter.jsx';
import { applyGroundDetail } from './groundDetail.js';
import { WET } from './dirtLook.js';

/** 0..1: how wet every dirt road is (weather, Phase 3; window.__game.roadWet sets it for testing) */
export const ROAD_WET = { value: 0 };

const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
/** u across the whole ribbon (0..1), v along it. gravel: more and bigger stones, a firmer crown */
const roadTex = gravel => () => tex(512, 1024, (g, w, h) => {
  const r = rnd(gravel ? 41 : 37), C = w / 2, T = 0.1 * w;   // wheel tracks at the centre +- T
  g.fillStyle = grey(176); g.fillRect(0, 0, w, h);
  // fine soil grain everywhere (small, so it never repeats visibly)
  for (let i = 0; i < 42000; i++) { const v = 150 + Math.floor(r() * 60); g.fillStyle = grey(v, 0.35 + r() * 0.3); g.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 2.2); }
  // faint streaks along the direction of travel
  blurred(g, 1.2, () => { for (let i = 0; i < 900; i++) { g.strokeStyle = r() > 0.5 ? grey(230, 0.06) : grey(60, 0.06); g.lineWidth = 1 + r() * 2; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + 30 + r() * 80); g.stroke(); } });
  // the two wheel tracks: packed smooth and a little darker, wandering gently; tread lines inside them
  for (const side of [-1, 1]) {
    const cx = C + side * T, ph = r() * 6;
    const xAt = y => cx + Math.sin(y * 2 * Math.PI / h + ph) * w * 0.012 + Math.sin(y * 6 * Math.PI / h + ph * 2) * w * 0.005;   // whole waves: tiles along v
    blurred(g, 5, () => wrapDraw(g, w, h, () => { g.strokeStyle = grey(95, 0.26); g.lineWidth = 0.075 * w; g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(xAt(y), y); g.stroke(); }));
    blurred(g, 1, () => wrapDraw(g, w, h, () => { for (let k = -2; k <= 2; k++) { g.strokeStyle = grey(k % 2 ? 70 : 215, 0.07); g.lineWidth = 1.5; g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(xAt(y) + k * w * 0.008, y); g.stroke(); } }));
  }
  // the crown between the tracks and the shoulders outside them: loose, lighter fines
  blurred(g, 10, () => { g.fillStyle = grey(225, 0.16); g.fillRect(C - 0.045 * w, 0, 0.09 * w, h); g.fillRect(0.09 * w, 0, 0.14 * w, h); g.fillRect(w - 0.23 * w, 0, 0.14 * w, h); });
  // the windrow: graded-off stones heaped along each edge, lit on top, shadowed on the outside
  for (const side of [0, 1]) {
    const x0 = side ? w * 0.89 : w * 0.11;
    blurred(g, 4, () => { g.fillStyle = grey(232, 0.22); g.fillRect(x0 - 0.02 * w, 0, 0.04 * w, h); g.fillStyle = grey(70, 0.2); g.fillRect(side ? x0 + 0.02 * w : x0 - 0.035 * w, 0, 0.015 * w, h); });
  }
  // stones: scattered, more in the windrows and on the crown, few in the tracks
  const stones = gravel ? 1500 : 650;
  for (let i = 0; i < stones; i++) {
    let x = r() * w; const y = r() * h, edge = Math.min(x, w - x) / w;
    if (Math.abs(Math.abs(x - C) - T) < 0.035 * w && r() < 0.8) continue;   // wheels have swept the tracks clean
    if (edge > 0.16 && r() < (gravel ? 0.2 : 0.55)) x = r() < 0.5 ? (0.08 + r() * 0.07) * w : (0.85 + r() * 0.07) * w;   // most stones lie in the windrows
    const s = (gravel ? 1.1 : 1) * (0.7 + r() * r() * 2.4);
    wrapDraw(g, w, h, () => { g.fillStyle = grey(50, 0.22); g.beginPath(); g.ellipse(x + 1, y + 1.2, s, s * 0.8, 0, 0, 6.3); g.fill(); g.fillStyle = grey(150 + Math.floor(r() * 70), 0.85); g.beginPath(); g.ellipse(x, y, s, s * 0.78, r() * 3, 0, 6.3); g.fill(); });
  }
  // a crisp, ragged edge: fully cut away outside, a short 2 % fade, the line itself wandering a little
  g.globalCompositeOperation = 'destination-out';
  for (const side of [0, 1]) for (let y = 0; y < h; y += 2) {
    const wob = (Math.sin(y * 2 * Math.PI / h * 3 + side) * 0.006 + Math.sin(y * 2 * Math.PI / h * 17 + side * 4) * 0.004 + (r() - 0.5) * 0.008) * w, cut = 0.055 * w + wob;
    const gr = g.createLinearGradient(side ? w - cut : cut, 0, side ? w - cut + 0.022 * w : cut - 0.022 * w, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = gr;
    if (side) g.fillRect(w - cut, y, cut, 2); else g.fillRect(0, y, cut, 2);
  }
  g.globalCompositeOperation = 'source-over';
});
export const dirtRoadTex = roadTex(false), gravelRoadTex = roadTex(true);

/** the texture's mean grey is about 176 (sRGB): this scale brings the road back to the soil's own brightness, a touch lighter */
const SCALE = 1 / Math.pow(176 / 255, 2.2) * 1.0;

/** a dirt road material: texture x vertex colour (rgb = soil, a = fade) x wetness (attribute aWet, or ROAD_WET everywhere) */
export function dirtRoadMaterial(map, detail = { grain: 0.35, bump: 0.75, macro: 0.12 }) {
  const mat = applyGroundDetail(new THREE.MeshStandardMaterial({ map, color: new THREE.Color(SCALE, SCALE, SCALE), roughness: 0.95, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), detail);
  const ground = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    ground(sh);
    sh.uniforms.uWet = ROAD_WET;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWet;\nvarying float vWet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = aWet;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;\nvarying float vWet;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wetK = clamp(max(vWet, uWet), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.25)) * ${WET.dark.toFixed(2)}, wetK);
        roughnessFactor = mix(roughnessFactor, ${WET.roughness.toFixed(2)}, wetK);`);
  };
  mat.customProgramCacheKey = () => 'dirt-road';
  return mat;
}
