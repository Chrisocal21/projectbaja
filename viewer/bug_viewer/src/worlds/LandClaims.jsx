// Shows land claims: J turns them on and off. Each is ringed with property tape (you drive straight through; it drops and then
// springs back), tinted on the ground, with tall corner flags and a name you can read from the air. While flying you can stake
// new ones where you look: Enter stakes, H changes what it is for, comma and period change the size, Backspace removes the one
// you are aiming at, O copies your list.
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { height, junctions, SITES, PROPERTY } from './county.js';
import { game } from '../game/store.js';
import { KINDS, SIZES, kindName, placeClaims, claimAt, stake, unstake, claimText } from './landClaims.js';
import { savedClaims, stakedClaims, setStaked, claimsVersion } from '../game/claims.js';

const VIEW = 2600, TAPE_LOW = 0.75, TAPE_HIGH = 1.1, STEP = 2.5, DOWN_FOR = 2.5;
const STYLE = {   // PROPOSAL colours
  saved: { color: '#ffd21f', word: 'SAVED' }, art: { color: '#ff7a1a', word: 'NEEDS ART' }, built: { color: '#38a8ff', word: 'IN USE' }, mine: { color: '#4fd06a', word: 'YOUR LAND' },
};

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const tapeTexture = style => canvasTexture(512, 48, g => {
  g.fillStyle = style.color; g.fillRect(0, 0, 512, 48);
  g.fillStyle = '#14120c'; for (let x = -48; x < 90; x += 40) { g.beginPath(); g.moveTo(x, 48); g.lineTo(x + 48, 0); g.lineTo(x + 68, 0); g.lineTo(x + 20, 48); g.fill(); }
  g.fillStyle = style.color; g.fillRect(124, 0, 388, 48);
  g.fillStyle = '#14120c'; g.font = '900 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(style.word, 318, 25);
});
function label(claim, style) {
  const map = canvasTexture(640, 150, g => {
    g.fillStyle = 'rgba(14,16,18,0.86)'; g.beginPath(); g.roundRect(4, 4, 632, 142, 18); g.fill();
    g.fillStyle = style.color; g.fillRect(22, 20, 12, 110);
    g.textAlign = 'left'; g.font = '800 54px sans-serif'; g.fillStyle = '#ffffff'; g.fillText(claim.name, 54, 70, 566);
    g.font = '600 38px sans-serif'; g.fillStyle = style.color; g.fillText(`${style.word}  ${claim.w} x ${claim.d} m`, 54, 122, 566);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, fog: false }));
  s.scale.set(0.2, 0.047, 1); s.renderOrder = 20; s.center.set(0.5, 0);
  return s;
}
/** points round the edge of the claim, about STEP apart */
function edge(c) {
  const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2, z0 = c.z - c.d / 2, z1 = c.z + c.d / 2, out = [];
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / STEP));
    for (let i = 0; i < n; i++) out.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]);
  }
  out.push(out[0]); return out;
}

function buildClaim(c) {
  const style = STYLE[c.group] || STYLE.saved, group = new THREE.Group(), pts = edge(c);
  // the tape: a strip following the ground
  const pos = new Float32Array(pts.length * 6), uv = new Float32Array(pts.length * 4), base = new Float32Array(pts.length), idx = [];
  let along = 0;
  pts.forEach(([x, z], i) => {
    if (i) along += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    base[i] = height(x, z); pos.set([x, base[i] + TAPE_LOW, z, x, base[i] + TAPE_HIGH, z], i * 6); uv.set([-along / 4, 0, -along / 4, 1], i * 4);   // so the printing reads the right way from outside
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setIndex(idx);
  const map = tapeTexture(style); map.wrapS = THREE.RepeatWrapping;
  const tape = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); tape.frustumCulled = false; group.add(tape);
  // stakes every few metres
  const every = pts.filter((_, i) => i % 3 === 0), posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.25, 0.1).translate(0, 0.62, 0), new THREE.MeshStandardMaterial({ color: '#8a6a45' }), every.length), m = new THREE.Matrix4();
  every.forEach(([x, z], i) => posts.setMatrixAt(i, m.makeTranslation(x, height(x, z), z))); posts.frustumCulled = false; group.add(posts);
  // a see-through wash over the ground, so the shape reads from high up
  const N = 12, fp = [], fi = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = c.x + (i / N - 0.5) * c.w, z = c.z + (j / N - 0.5) * c.d; fp.push(x, height(x, z) + 0.35, z); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; fi.push(a, d, b, b, d, e); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setIndex(fi);
  const wash = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: style.color, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); group.add(wash);
  // tall corner poles with flags
  const poleG = new THREE.CylinderGeometry(0.18, 0.18, 9, 6).translate(0, 4.5, 0), flagG = new THREE.BoxGeometry(2.4, 1.3, 0.08).translate(1.3, 8.3, 0), flat = new THREE.MeshBasicMaterial({ color: style.color });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = c.x + sx * c.w / 2, z = c.z + sz * c.d / 2; for (const g of [poleG, flagG]) { const p = new THREE.Mesh(g, flat); p.position.set(x, height(x, z), z); group.add(p); } }
  const name = label(c, style); name.position.set(c.x, height(c.x, c.z) + 11, c.z); group.add(name);
  return { claim: c, group, tape: { geometry: tg, pts, base, down: new Float32Array(pts.length), live: false }, name };
}
function dispose(built) {
  built.group.traverse(o => { o.geometry?.dispose?.(); const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; mats.forEach(m => { m.map?.dispose(); m.dispose(); }); });
}
/** the tape drops where the car goes through, then springs back */
function flutter(t, car, dt) {
  let moved = false;
  for (let i = 0; i < t.pts.length; i++) {
    if (car && Math.abs(t.pts[i][0] - car.x) < 3.2 && Math.abs(t.pts[i][1] - car.z) < 3.2) t.down[i] = DOWN_FOR;
    else if (t.down[i] > 0) t.down[i] = Math.max(0, t.down[i] - dt);
    if (t.down[i] > 0) moved = true;
  }
  if (!moved && !t.live) return;
  t.live = moved;
  const a = t.geometry.attributes.position;
  for (let i = 0; i < t.pts.length; i++) {
    const flat = Math.min(1, t.down[i] / 0.5), low = TAPE_LOW + (0.04 - TAPE_LOW) * flat, high = TAPE_HIGH + (0.12 - TAPE_HIGH) * flat;
    a.setY(i * 2, t.base[i] + low); a.setY(i * 2 + 1, t.base[i] + high);
  }
  a.needsUpdate = true;
}
/** where the camera's centre meets the ground (up to 1.5 km away), or null */
function aimPoint(camera, dir) {
  camera.getWorldDirection(dir);
  let last = 0;
  for (let t = 3; t < 1500; t += Math.max(3, t * 0.02)) {
    const x = camera.position.x + dir.x * t, z = camera.position.z + dir.z * t;
    if (camera.position.y + dir.y * t <= height(x, z)) { const m = (t + last) / 2; return { x: camera.position.x + dir.x * m, z: camera.position.z + dir.z * m }; }
    last = t;
  }
  return null;
}

export default function LandClaims() {
  const { camera } = useThree(), root = useRef(), built = useRef(new Map()), places = useRef(null), shown = useRef(null), panel = useRef(null), ghost = useRef(null), aim = useRef(null);
  const pick = useRef({ kind: 0, size: 2 }), note = useRef({ text: '', until: 0 }), dir = useRef(new THREE.Vector3());
  const say = text => { note.current = { text, until: performance.now() + 3500 }; };
  const all = () => {
    if (!places.current) { const roadside = junctions()?.roadside?.sites; const list = placeClaims({ property: PROPERTY, sites: SITES, roadside: roadside || [] }); if (!roadside) return [...list, ...savedClaims()]; places.current = list; }
    return [...places.current, ...savedClaims()];
  };

  useEffect(() => {
    const key = e => {
      if (e.repeat || game.paused || e.target?.tagName === 'INPUT') return;
      if (e.code === 'KeyJ') { game.showClaims = !game.showClaims; return; }
      if (!game.showClaims || !game.flyMode) return;
      const p = pick.current;
      if (e.code === 'KeyH') { p.kind = (p.kind + 1) % KINDS.length; }
      else if (e.code === 'Period') p.size = Math.min(SIZES.length - 1, p.size + 1);
      else if (e.code === 'Comma') p.size = Math.max(0, p.size - 1);
      else if (e.code === 'Enter') {
        const a = aim.current; if (!a) return say('Look down at the ground first.');
        const c = stake(savedClaims(), KINDS[p.kind].id, p.size, a.x, a.z); setStaked([...stakedClaims(), c]); say(`Staked ${c.name}`);
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        const a = aim.current, c = a && claimAt(stakedClaims(), a.x, a.z); if (!c) return say('Aim at one of your own claims to remove it.');
        setStaked(unstake(stakedClaims(), c.id)); say(`Removed ${c.name}`);
      } else if (e.code === 'KeyO') {
        const text = claimText(savedClaims()); console.info('[claims]\n' + text);
        navigator.clipboard?.writeText(text).then(() => say('Claim list copied. Paste it to Claude or ChatGPT.'), () => say('Could not copy: the list is in the browser console.'));
      }
    };
    window.addEventListener('keydown', key);
    const el = document.createElement('div');
    el.className = 'claim-panel';
    el.style.cssText = 'position:fixed;top:88px;left:50%;transform:translateX(-50%);z-index:30;padding:10px 16px;border-radius:10px;background:rgba(14,16,18,.86);color:#fff;font:600 14px/1.55 sans-serif;text-align:center;pointer-events:none;display:none;white-space:pre';
    document.body.appendChild(el); panel.current = el;
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(32 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false, fog: false }));
    outline.renderOrder = 19; outline.frustumCulled = false; outline.visible = false; root.current.add(outline); ghost.current = outline;
    return () => {
      window.removeEventListener('keydown', key); el.remove(); outline.geometry.dispose(); outline.material.dispose(); root.current?.remove(outline);
      built.current.forEach(b => { root.current?.remove(b.group); dispose(b); }); built.current.clear();
    };
  }, []);

  useFrame((_, dt) => {
    const on = !!game.showClaims, el = panel.current, g = root.current;
    if (el) el.style.display = on && !game.paused ? '' : 'none';
    if (!on) { if (built.current.size) { built.current.forEach(b => { g.remove(b.group); dispose(b); }); built.current.clear(); shown.current = null; } if (ghost.current) ghost.current.visible = false; return; }
    const { x, z } = camera.position, s = shown.current, v = claimsVersion();
    if (!s || s.version !== v || Math.hypot(x - s.x, z - s.z) > 150) {
      const want = new Map(all().filter(c => Math.hypot(c.x - x, c.z - z) < VIEW).map(c => [`${c.id}:${c.x},${c.z},${c.w}`, c]));
      for (const [k, b] of built.current) if (!want.has(k)) { g.remove(b.group); dispose(b); built.current.delete(k); }
      for (const [k, c] of want) if (!built.current.has(k)) { const b = buildClaim(c); built.current.set(k, b); g.add(b.group); }
      shown.current = { x, z, version: v };
    }
    const car = !game.onFoot && !game.flyMode ? game.pose : null;
    for (const b of built.current.values()) { flutter(b.tape, car, Math.min(dt, 0.05)); b.name.visible = Math.hypot(b.claim.x - x, b.claim.z - z) < (b.claim.group === 'saved' ? VIEW : 1400); }
    const p = pick.current, [w, d] = SIZES[p.size], a = game.flyMode ? aimPoint(camera, dir.current) : null; aim.current = a;
    const outline = ghost.current; outline.visible = !!a;
    if (a) {
      const pos = outline.geometry.attributes.position;
      for (let side = 0; side < 4; side++) for (let i = 0; i < 8; i++) {
        const t = i / 8, [ax, az, bx, bz] = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]][side], px = a.x + (ax + (bx - ax) * t) * w / 2, pz = a.z + (az + (bz - az) * t) * d / 2;
        pos.setXYZ(side * 8 + i, px, height(px, pz) + 0.8, pz);
      }
      pos.needsUpdate = true;
    }
    const over = a && claimAt(all(), a.x, a.z);
    const text = (note.current.until > performance.now() ? note.current.text + '\n' : '')
      + `LAND CLAIMS   J: hide   |   yellow: saved   orange: needs art   blue: in use   green: yours\n`
      + (game.flyMode ? `New: ${kindName(KINDS[p.kind].id)}, ${w} x ${d} m${over ? `   (over ${over.name})` : ''}\nEnter: stake   H: type   , . : size   Backspace: remove yours   O: copy list` : 'Fly to stake new land');
    if (el && el.textContent !== text) el.textContent = text;
  });
  return <group ref={root} />;
}
