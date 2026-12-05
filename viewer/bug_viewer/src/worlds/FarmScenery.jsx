// What stands on the farmland round you: farmstead buildings, cattle shades, orchard trees and date palms, and bales lying in
// freshly cut hay fields. All low-polygon shapes made here (no model files), drawn instanced. PROPOSAL look throughout.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height, onCore, SITES } from './county.js';
import { builtAt, onShoulder } from './cover.js';
import { farmAt, piecesNear } from './farmLayout.js';
import { frameToWorld, yardFrame, TRACK, CANAL } from './landLayout.js';
import { cropState } from './farmCrops.js';
import { yardItems, footprint, BUILDINGS } from './farmYards.js';
import { clockHour } from '../game/clock.js';
import { dayPhase } from './clock.js';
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

/** [x, z, turn] of each house window: three at the front (the porch side), two at the back, one each end */
const HOUSE_WINDOWS = [[-4, 4.03, 0], [1.6, 4.03, 0], [4, 4.03, 0], [-3, -4.03, Math.PI], [3, -4.03, Math.PI], [5.53, 1, Math.PI / 2], [-5.53, -1, -Math.PI / 2]];

/** an everyday pickup or car, nose along +x, painted `color`: low boxes, dark glass, chrome-grey bumpers */
function vehicle(car, color) {
  const glass = '#2f383d', trim = '#8a8a86', parts = [];
  if (car) parts.push(box(4.5, 0.62, 1.78, 0, 0.32, 0, color), box(2.2, 0.5, 1.6, -0.25, 0.94, 0, glass), box(2.3, 0.08, 1.66, -0.25, 1.44, 0, color),
    ...[-1.3, 0.8].map(x => box(0.12, 0.5, 1.64, x, 0.94, 0, color)), ...[2.28, -2.28].map(x => box(0.14, 0.22, 1.8, x, 0.34, 0, trim)),
    ...[1.45, -1.4].flatMap(x => [0.8, -0.8].map(z => wheel(0.33, 0.24, x, z))));
  else parts.push(box(5.2, 0.62, 1.9, 0, 0.5, 0, color), box(1.7, 0.78, 1.84, 0.55, 1.12, 0, color), box(0.06, 0.52, 1.6, 1.42, 1.28, 0, glass),
    ...[0.93, -0.93].map(z => box(1.2, 0.46, 0.04, 0.6, 1.3, z, glass)), box(0.08, 0.46, 1.6, -0.32, 1.3, 0, glass),
    ...[0.9, -0.9].map(z => box(2.3, 0.42, 0.1, -1.45, 1.12, z, color)), box(0.1, 0.42, 1.9, -2.55, 1.12, 0, color),
    ...[2.64, -2.64].map(x => box(0.14, 0.24, 1.96, x, 0.45, 0, trim)), ...[1.65, -1.65].flatMap(x => [0.86, -0.86].map(z => wheel(0.42, 0.3, x, z))));
  return mergeGeometries(parts);
}

function shapes() {
  const merge = parts => mergeGeometries(parts);
  const house = merge([box(11, 3, 8, 0, 0, 0, '#d9d0bc'), gable(12, 9, 1.7, 3, '#7a5748'), box(11, 0.18, 2.6, 0, 2.5, 5.2, '#8d8577'),
    ...[-5, 0, 5].map(x => box(0.18, 2.5, 0.18, x, 0, 6.3, '#c9c0ac')), box(1.1, 2.1, 0.12, -1.5, 0, 4.03, '#5d4a3a'),
    ...HOUSE_WINDOWS.map(([x, z, ry]) => box(1.3, 1, 0.12, 0, 1.1, 0, '#46545c').rotateY(ry).translate(x, 0, z)), box(1, 0.8, 1, 5.8, 3, -2, '#b8b2a4')]);
  // the same windows lit from inside, a hair proud of the dark glass: drawn only on houses with someone home, glowing after dark
  const glow = merge([...HOUSE_WINDOWS.map(([x, z, ry]) => box(1.16, 0.86, 0.04, 0, 1.17, 0.08, '#3e4a50').rotateY(ry).translate(x, 0, z)), box(0.3, 0.22, 0.14, -1.5, 2.25, 4.1, '#f3e6c4')]);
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
  const pickup = vehicle(false, '#cfcbc0'), pickupRed = vehicle(false, '#7e3a2f'), car = vehicle(true, '#8b8471');
  const mailbox = merge([box(0.1, 1.05, 0.1, 0, 0, 0, '#6c5a46'), box(0.48, 0.13, 0.26, 0.08, 1.05, 0, '#9fa29e'), paint(new THREE.CylinderGeometry(0.13, 0.13, 0.48, 10).rotateZ(Math.PI / 2).translate(0.08, 1.18, 0), '#9fa29e'),
    box(0.04, 0.16, 0.03, -0.06, 1.18, 0.15, '#b03a2e')]);
  // World plan E2 (PROPOSAL, Nov 30): the canals' irrigation gates. A turnout lets water from the canal into one field: a concrete
  // headwall on the field side of the canal, a steel slide gate on its canal face, lifted by a threaded stem and a red handwheel
  // (local +z faces the canal). A check gate stands across the canal to hold the water up: a concrete wall with a gate frame in it.
  const conc = '#b3ab98', steel = '#6b5a48', wheelRed = '#a3392b', handwheel = (y, z) => paint(new THREE.TorusGeometry(0.22, 0.03, 6, 14).rotateX(Math.PI / 2).translate(0, y, z), wheelRed);
  const turnout = merge([box(1.5, 0.95, 0.35, 0, -0.15, 0.15, conc), box(0.9, 0.35, 0.9, 0, -0.1, -0.6, conc), box(0.9, 0.75, 0.06, 0, -0.05, 0.36, steel),
    ...[-0.48, 0.48].map(x => box(0.06, 1.05, 0.06, x, 0.7, 0.36, steel)), box(1.02, 0.08, 0.1, 0, 1.72, 0.36, steel), tube(0.025, 0.025, 1.1, 0, 0.7, 0.36, '#55524c', 6), handwheel(1.86, 0.36)]);
  const check = merge([box(0.45, 0.9, CANAL + 0.8, 0, -0.25, 0, conc), box(0.12, 0.7, 1.4, 0.26, -0.05, 0, steel),
    ...[-0.78, 0.78].map(z => box(0.08, 1.45, 0.08, 0.26, 0.6, z, steel)), box(0.1, 0.1, 1.66, 0.26, 2.0, 0, steel), tube(0.025, 0.025, 1.3, 0.26, 0.7, 0, '#55524c', 6), handwheel(2.16, 0).translate(0.26, 0, 0)]);
  // F1 (PROPOSAL): packing sheds and hay yards. Local +z is the back of the yard, so the loading dock faces -z (the road side).
  const hayA = '#bda964', hayB = '#ad9a57', seam = '#8d7c45', steelG = '#8a8d8e';
  const packing = merge([box(84, 1.2, 30, 0, 0, 0, conc), ...[-42, -30, -18, -6, 6, 18, 30, 42].flatMap(x => [-14.6, 14.6].map(z => box(0.3, 6.5, 0.3, Math.max(-41.8, Math.min(41.8, x)), 1.2, z, steelG))),
    gable(86, 32, 1.6, 7.7, '#c4c6c2'), box(16, 6.5, 29.4, 33, 1.2, 0, '#e4e2dc'), ...[27.5, 33, 38.5].map(x => box(3, 3.2, 0.12, x, 1.2, -14.76, '#55606a')),
    ...[[-30, -6], [-24, -6], [-30, 4], [-8, 2], [-2, 2], [10, -4], [16, 6]].map(([x, z]) => box(4.8, 2.4, 2.4, x, 1.2, z, '#9a7a52')), box(84.2, 0.3, 0.3, 0, 0.9, -15.05, '#3a3836')]);
  const reefer = merge([box(15.6, 2.9, 2.55, 0, 1.25, 0, '#e8e8e4'), box(0.6, 1.6, 2.2, 8.1, 2.3, 0, '#9a9c9a'), box(0.04, 2.7, 2.4, -7.82, 1.35, 0, '#c9c9c4'),
    ...[-0.9, 0.9].map(z => box(0.15, 1.25, 0.15, 5, 0, z, '#3a3836')), ...[-6.6, -5.4].flatMap(x => [-1.02, 1.02].map(z => wheel(0.5, 0.32, x, z)))]);
  const crates = merge([0, 1].flatMap(t => [-0.62, 0.62].flatMap(x => [-0.62, 0.62].map(z => box(1.2, 1.2, 1.2, x, t * 1.22, z, (t + (x > 0) + (z > 0)) % 2 ? '#9a7a52' : '#8a6c48')))));
  const haystack = merge([...[0, 1, 2, 3, 4].map(t => box(30 - t * 0.3, 1.15, 7 - t * 0.2, 0, t * 1.16, 0, t % 2 ? hayB : hayA)),
    ...Array.from({ length: 13 }, (_, i) => -14.4 + i * 2.4).flatMap(x => [-1, 1].map(sd => box(0.06, 5.6, 0.04, x, 0, sd * 3.52, seam)))]);
  const polebarn = merge([...[-20.5, -10.25, 0, 10.25, 20.5].flatMap(x => [-7.8, 7.8].map(z => box(0.35, 8, 0.35, x, 0, z, '#6c6256'))), gable(43, 17, 1.4, 8, '#a8aaa4'),
    box(38, 5.8, 13, 0, 0, 0, hayA), ...[1.16, 2.32, 3.48, 4.64].map(y => box(38.1, 0.06, 13.1, 0, y, 0, seam))]);
  const flatbed = merge([box(13, 0.25, 2.5, 0, 1.0, 0, '#4a4743'), box(12.6, 0.9, 2.4, 0, 1.25, 0, hayA), box(12.6, 0.9, 2.4, 0, 2.16, 0, hayB),
    ...[-0.9, 0.9].map(z => box(0.15, 1.0, 0.15, 5.4, 0, z, '#3a3836')), ...[-5.4, -4.2].flatMap(x => [-1.02, 1.02].map(z => wheel(0.48, 0.3, x, z)))]);
  return { packing, reefer, crates, haystack, polebarn, flatbed, turnout, check, glow, pickup, pickupRed, car, mailbox, house, barn, hayshed, bins, tank, tractor, trailer, stack, culvert, shade, bale: bale1, citrus, palm };
}
const CAP = { packing: 30, reefer: 90, crates: 60, haystack: 120, polebarn: 30, flatbed: 30, turnout: 400, check: 160, glow: 60, pickup: 60, pickupRed: 60, car: 60, mailbox: 60, house: 60, barn: 60, hayshed: 90, bins: 60, tank: 60, tractor: 60, trailer: 60, stack: 120, culvert: 60, shade: 120, bale: 700, citrus: 2600, palm: 1400 };

/** open farm ground: inside the valley, clear of roads and of the game's own places */
const open = (x, z, r = 0) => !!farmAt(x, z)?.parcel && !builtAt(x, z) && !claimAt(savedClaims(), x, z, r + 2) && !onShoulder(x, z, r) && !Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + SITE_CLEAR) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => !onCore(x + dx, z + dz));

/** everything standing on one piece of farmland (the land between farm tracks), worked out once: buildings and shades never change,
 *  orchard trees neither. Yards and pens are lined up with the road they face, orchard rows with the field's own frame. */
export function pieceScenery(pc) {
  const out = { built: [], trees: [], small: [], colliders: [] };
  canalGates(pc, out);
  for (const p of pc.parcels) {
    if (p.type === 'yard') for (const it of yardItems(p)) {
      const B0 = BUILDINGS[it.kind]; if (!open(it.x, it.z, !B0 ? 0 : Math.min(9, Math.min(B0.w, B0.d) / 2 + 1))) continue;   // as wide as the thing (a long trailer is narrow)
      out.built.push({ ...it, y: height(it.x, it.z) });
      if (it.lit) out.built.push({ ...it, kind: 'glow', y: height(it.x, it.z) });
      for (const [x, z, r] of footprint(it)) out.colliders.push([x, z, r, 99]);
    }
    if (p.type === 'pens') {
      const F = yardFrame(p);
      for (let lx = 21; lx < F.width - 10; lx += 42) for (const lz of [28, 68]) {
        if (lz > F.depth - 6) continue;
        const { x, z } = F.at(lx, lz); if (open(x, z, 9)) out.built.push({ kind: 'shade', x, z, ry: F.turn, y: height(x, z) });
      }
    }
    if (p.type !== 'orchard') continue;
    const palm = p.crop === 'dates', gap = palm ? 9 : 7, B = pc.block;   // the same grid the ground shader paints the trees on
    for (let u = (Math.ceil((p.u0 + 4) / gap - 0.5) + 0.5) * gap; u < p.u1 - 4; u += gap) for (let v = (Math.ceil((p.v0 + 4) / gap - 0.5) + 0.5) * gap; v < p.v1 - 4; v += gap) {
      const [x, z] = frameToWorld(B, u, v), f = farmAt(x, z); if (f?.part !== 'field' || !open(x, z, 3)) continue;
      const k = Math.abs(Math.round(x * 13 + z * 7)), s = 0.82 + (k % 40) / 100;
      out.trees.push({ kind: palm ? 'palm' : 'citrus', x, z, ry: k % 7, s, y: height(x, z) });
      out.colliders.push([x, z, palm ? 0.4 : 0.7, 99]);
    }
  }
  return out;
}

/** the irrigation gates along a piece's canals (E2): a turnout into each field beside the canal, and a check gate across the canal near
 *  where it starts. Side s of a piece: 0 / 1 the u = U0 / U1 edge, 2 / 3 the v = V0 / V1 edge; the canal runs just inside the track. */
function canalGates(pc, out) {
  const B = pc.block;
  for (let s = 0; s < 4; s++) {
    if (!pc.canal[s]) continue;
    const alongU = s >= 2, sign = s % 2 ? -1 : 1, line = [pc.U0, pc.U1, pc.V0, pc.V1][s];
    const at = (d, a) => alongU ? frameToWorld(B, a, line + sign * d) : frameToWorld(B, line + sign * d, a);   // d m in from the track's centre line, a along it
    const toCanal = alongU ? [sign * B.sa, -sign * B.ca] : [-sign * B.ca, -sign * B.sa], ry = Math.atan2(toCanal[0], toCanal[1]);
    const put = (kind, x, z, cols) => { if (!open(x, z, 1)) return; out.small.push({ kind, x, z, ry, y: height(x, z) }); out.colliders.push(...cols); };
    const [a0, a1] = alongU ? [pc.U0, pc.U1] : [pc.V0, pc.V1];
    if (a1 - a0 > 60) {   // a check gate 18 m in from the start, with solid circles across the canal
      const [x, z] = at(TRACK / 2 + CANAL / 2, a0 + 18), cols = [-1.5, 0, 1.5].map(k => { const [cx, cz] = at(TRACK / 2 + CANAL / 2 + k, a0 + 18); return [cx, cz, 0.6, 99]; });
      put('check', x, z, cols);
    }
    for (const p of pc.parcels) {
      if (p.type === 'yard') continue;
      const touches = Math.abs([p.u0 - pc.u0, p.u1 - pc.u1, p.v0 - pc.v0, p.v1 - pc.v1][s]) < 3; if (!touches) continue;
      const [b0, b1] = alongU ? [p.u0, p.u1] : [p.v0, p.v1]; if (b1 - b0 < 30) continue;
      const [x, z] = at(TRACK / 2 + CANAL + 0.05, b0 + (b1 - b0) * 0.42);
      put('turnout', x, z, [[x, z, 0.7, 99]]);
    }
  }
}

/** bales lying where a hay field was just cut: [{ kind: 'bale', x, z, ry }] near (px, pz) */
function balesNear(px, pz, day) {
  const out = [], SX = 21, SZ = 16;
  for (let i = Math.floor((px - BALES_FAR) / SX); i <= (px + BALES_FAR) / SX; i++) for (let j = Math.floor((pz - BALES_FAR) / SZ); j <= (pz + BALES_FAR) / SZ; j++) {
    const k = Math.abs((i * 7919) ^ (j * 104729)), x = i * SX + 3 + (k % 7), z = j * SZ + 2 + (k % 5);
    if (k % 3 === 0 || Math.hypot(x - px, z - pz) > BALES_FAR) continue;
    const f = farmAt(x, z); if (f?.part !== 'field' || f.edge < 6 || !f.parcel.crop) continue;
    if (cropState(f.parcel.crop, day + f.parcel.shift).look !== 'cutHay' || !open(x, z, 3)) continue;
    const B = f.parcel.piece.block;   // lying along the windrows
    out.push({ kind: 'bale', x, z, ry: -Math.atan2(B.sa, B.ca) + (f.parcel.rowsAlongU ? 0 : Math.PI / 2), y: height(x, z) });
  }
  return out;
}

export default function FarmScenery() {
  const { camera } = useThree(), group = useRef(), last = useRef(null), cache = useRef(new Map()), claimed = useRef(claimsVersion());
  const sets = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    const lamp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#f2b866', emissiveIntensity: 0 });   // lit windows (El Centro's glow)
    return Object.fromEntries(Object.entries(shapes()).map(([k, g]) => {
      const m = new THREE.InstancedMesh(g, k === 'glow' ? lamp : material, CAP[k]); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = k !== 'bale' && k !== 'culvert' && k !== 'glow'; return [k, m];
    }));
  }, []);
  useEffect(() => {
    const g = group.current; Object.values(sets).forEach(m => g.add(m));
    return () => { Object.values(sets).forEach(m => { g.remove(m); m.geometry.dispose(); m.dispose(); }); TRUNKS.remove('farms'); };
  }, [sets]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    sets.glow.material.emissiveIntensity = 0.85 * Math.max(0, Math.min(1, 1 - dayPhase(clockHour()) * 1.6));
    const px = camera.position.x, pz = camera.position.z, day = farmDay(), l = last.current;
    const claims = claimsVersion();
    if (claims !== claimed.current) { claimed.current = claims; cache.current.clear(); }   // newly saved land: farm things move off it
    else if (l && l.day === day && Math.hypot(px - l.x, pz - l.z) < MOVE) return;
    const blocks = piecesNear(px, pz, FAR + 300);
    // new pieces are worked out a few at a time (their ground heights cost the most), nearest first
    const until = performance.now() + (l ? 4 : 40); let waiting = false;
    for (const b of blocks) {
      b.data = cache.current.get(b.piece);
      if (!b.data) { if (performance.now() > until) { waiting = true; continue; } b.data = pieceScenery(b.piece); cache.current.set(b.piece, b.data); }
    }
    if (cache.current.size > 900) cache.current.clear();
    last.current = waiting ? null : { x: px, z: pz, day };
    const n = Object.fromEntries(Object.keys(sets).map(k => [k, 0])), colliders = [];
    const add = it => { if (n[it.kind] >= CAP[it.kind]) return; dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(0, it.ry, 0); dummy.scale.setScalar(it.s || 1); dummy.updateMatrix(); sets[it.kind].setMatrixAt(n[it.kind]++, dummy.matrix); };
    for (const b of blocks) {
      if (!b.data) continue;
      for (const it of b.data.built) if (Math.hypot(it.x - px, it.z - pz) < FAR) add(it);
      for (const it of b.data.trees) if (Math.hypot(it.x - px, it.z - pz) < TREES_FAR) add(it);
      for (const it of b.data.small) if (Math.hypot(it.x - px, it.z - pz) < TREES_FAR) add(it);
      if (b.dist < TREES_FAR + 300) colliders.push(...b.data.colliders);
    }
    for (const it of balesNear(px, pz, day)) add(it);
    for (const [k, m] of Object.entries(sets)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }
    TRUNKS.set('farms', colliders);   // solid for the car and for you on foot
  });
  return <group ref={group} />;
}
