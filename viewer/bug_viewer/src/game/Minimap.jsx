// HUD minimap, bottom left (GTA / Forza style): a rounded-square map that turns with where you face (up = ahead), on foot and driving.
// Light by day, dark at night. Shows paved roads, dirt tracks, discovered places (labelled, and pinned to the edge when off the map),
// parked vehicles and you. Drawn straight to a canvas on its own timer (not React state) so it never forces a 60 fps re-render.
// In a vehicle it becomes the dash GPS unit (Chris, Nov 29): a bezel with page buttons down the side (Z flips the page): MAP, and CAR
// (the car's condition in full, game/driveHud.js gpsCarHtml); the CAR button lights up when something is wrong. PROPOSAL look, no brand.
import { VERDICTS, verdict } from '../worlds/trailHazards.js';
import { hazards, currentRide } from './trailWarnings.js';
import React, { useEffect, useRef } from 'react';
import { game } from './store.js';
import { SITES, ROADS, propertyDrives, highways, junctions, RAIL } from '../worlds/county.js';
import { standingVehicles } from './fleet.js';
import { LABELS } from './MapPanel.jsx';
import { headingForMode, onMap } from './compass.js';
import { playSpots } from './playSpotsLive.js';
import { shown } from './explorer.js';
import { SPOT_KINDS } from '../worlds/playSpots.js';
import { clockHour } from './clock.js';
import { routeNow } from './navigation.js';
import { regionAt, unproject } from './region.js';
import { border } from '../worlds/border.js';
import { vehicleReport } from './condition.js';
import { gpsCarHtml, worstLevel } from './driveHud.js';
import { FRESH } from '../wear.js';
import { tankOf, startFuel, gaugeWord } from '../rules/fuel.js';
import { VEHICLE_TYPES } from './fleet.js';

/** the car you are in, read for the GPS unit's CAR page (heat and fuel from the last drive frame: DriveWorld sets game.carLive) */
export function carReport() {
  const id = game.active, L = game.carLive?.id === id ? game.carLive : {}, fuel = L.fuel ?? game.home?.fuel?.[id] ?? startFuel(id), tank = tankOf(id);
  return vehicleReport({ temp: L.temp ?? 70, damage: L.damage || 0, wear: game.home?.wear?.[id] || FRESH(), psi: game.home?.tirePsi ?? 30, tempUnit: game.settings.tempUnit, fuel, tank, fuelWord: gaugeWord(fuel, tank) });
}

const PW = 640, PH = 420, CX = PW / 2, CY = PH / 2, IX = CX - 28, IY = CY - 28, RAD = 34;   // a wide rounded rectangle like the GTA 6 minimap (320 x 210 on screen)
const edgeness = (a, b) => Math.max(Math.abs(a - CX) / IX, Math.abs(b - CY) / IY);   // < 1 = inside the map, 1 = on its inner edge
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
/** 0 = broad day, 1 = night, with a ramp at dawn and dusk */
const nightK = h => (h >= 19.5 || h < 5.5 ? 1 : h < 7.5 ? (7.5 - h) / 2 : h < 17 ? 0 : (h - 17) / 2.5);
const bbox = new WeakMap();
const boxOf = pts => { let b = bbox.get(pts); if (!b) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z; } b = [x0, x1, z0, z1]; bbox.set(pts, b); } return b; };
const miles = m => { const mi = m / 1609.34; return mi >= 0.2 ? mi.toFixed(1) + ' mi' : Math.max(50, Math.round(m * 3.281 / 50) * 50) + ' ft'; };
const regionText = (x, z) => { try { const meta = border()?.meta; if (!meta) return ''; const [lat, lon] = unproject(x, z, meta), r = regionAt(lat, lon); return `${r.name}${r.country === 'MEX' ? ', MEX' : ''}`; } catch { return ''; } };
const dist = m => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m');

export default function Minimap() {
  const cv = useRef(null), carPg = useRef(null), carBtn = useRef(null), mapBtn = useRef(null), box = useRef(null), cap = useRef(null), reg = useRef(null), rte = useRef(null), left = useRef(0), zoomR = useRef(240);
  useEffect(() => {
    let raf, last = 0, capAt = 0, carAt = 0;
    const terrain = document.createElement('canvas'); terrain.width = 80; terrain.height = 53;
    const tg = terrain.getContext('2d');
    const loop = t => {
      raf = requestAnimationFrame(loop);
      if (t - last < 50) return; last = t;
      const el = cv.current, wrap = box.current; if (!el || !wrap) return;
      const hide = game.paused; wrap.style.display = hide ? 'none' : ''; if (hide) return;
      const gps = !game.onFoot && !game.flyMode, carPage = gps && game.gpsPage === 'car';
      wrap.classList.toggle('gps', gps); wrap.classList.toggle('car-page', carPage); mapBtn.current?.classList.toggle('on', !carPage); carBtn.current?.classList.toggle('on', carPage);
      if (!carPage) draw(el.getContext('2d'));
      if (gps && t - carAt > 300) { carAt = t; const rows = carReport(), w = worstLevel(rows); if (carBtn.current) carBtn.current.dataset.lv = w; if (carPage && carPg.current) { const h = gpsCarHtml(rows, VEHICLE_TYPES[game.active]?.name || ''); if (carPg.current.__h !== h) { carPg.current.__h = h; carPg.current.innerHTML = h; } } }
      if (t - capAt > 300 && cap.current) { capAt = t; cap.current.textContent = nearestText(); if (reg.current) reg.current.textContent = regionText(game.pos.x, game.pos.z); if (rte.current) { rte.current.textContent = left.current > 0 ? miles(left.current) : ''; rte.current.style.display = left.current > 0 ? '' : 'none'; } }
    };
    const draw = g => {
      const px = game.pos.x, pz = game.pos.z, driving = !game.onFoot;
      const target = game.flyMode ? Math.max(400, Math.min(2400, (game.flyAlt || 0) * 4)) : driving ? Math.min(800, 320 + Math.abs(game.speed || 0) * 12) * (game.gpsZoom || 1) : 240;   // metres from the centre to the edge: wider the faster you go, or the higher you fly
      zoomR.current += (target - zoomR.current) * 0.08;
      const R = zoomR.current, s = IY / R, th = -headingForMode(game) * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
      const toScreen = (x, z) => { const dx = x - px, dz = z - pz; return [CX + (dx * cs - dz * sn) * s, CY + (dx * sn + dz * cs) * s]; };
      const nk = nightK(clockHour());
      const PAL = { base: mix('#b8ab8c', '#18222b', nk), dirt: mix('#979a97', '#838683', nk), dirtEdge: mix('#c8cac8', '#15171a', nk), paved: mix('#f9f9f9', '#939593', nk), major: mix('#ffffff', '#b4b6b4', nk), edge: mix('#9c9f9d', '#111b23', nk), text: mix('#1d292d', '#f4f6ee', nk), halo: mix('#f4ead1', '#101b22', nk) };
      g.clearRect(0, 0, PW, PH); g.save();
      g.beginPath(); g.roundRect(4, 4, PW - 8, PH - 8, RAD); g.clip();
      // Sample the real height field into a small smooth image. The old square
      // tiles looked like a debug grid and hid the road shapes at night.
      const land = border(), pixels = tg.createImageData(terrain.width, terrain.height), day = hex('#dce0d9'), night = hex('#263441'), base = day.map((v, i) => v + (night[i] - v) * nk);
      for (let y = 0; y < terrain.height; y++) for (let x = 0; x < terrain.width; x++) {
        const dx = (x + .5) / terrain.width * PW - CX, dy = (y + .5) / terrain.height * PH - CY;
        const wx = px + (dx * cs + dy * sn) / s, wz = pz + (-dx * sn + dy * cs) / s;
        const h = land?.heightAt(wx, wz) || 0, high = Math.max(0, Math.min(1, h / 650));
        const hill = land ? Math.max(-1, Math.min(1, (land.heightAt(wx - 22, wz - 22) - land.heightAt(wx + 22, wz + 22)) / 55)) : 0;
        const grain = Math.sin(wx * .022) * Math.cos(wz * .017) * 2;
        const k = (y * terrain.width + x) * 4;
        pixels.data[k] = base[0] - high * (30 - nk * 7) + hill * 13 + grain;
        pixels.data[k + 1] = base[1] - high * (39 - nk * 8) + hill * 13 + grain;
        pixels.data[k + 2] = base[2] - high * (38 - nk * 7) + hill * 12 + grain;
        pixels.data[k + 3] = 255;
      }
      tg.putImageData(pixels, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(terrain, 0, 0, PW, PH);
      const reach = R * 2.6, near = pts => { const b = boxOf(pts); return b[1] > px - reach && b[0] < px + reach && b[3] > pz - reach && b[2] < pz + reach; };
      const road = (pts, step, color, w) => { g.beginPath(); for (let i = 0; i < pts.length; i += step) { const p = pts[i], [a, b] = toScreen(p.x, p.z); if (i) g.lineTo(a, b); else g.moveTo(a, b); } const end = pts[pts.length - 1], [ex, ey] = toScreen(end.x, end.z); g.lineTo(ex, ey); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
      const net = highways()?.roads || [], lines = [];
      for (const r of net) if (r.pts?.length > 1 && near(r.pts)) lines.push([r.pts, r.style?.freeway ? 'freeway' : r.kind === 'dirt' ? 'dirt' : r.kind === 'major' ? 'major' : 'paved', r.kind === 'dirt' ? 2 : 3]);
      for (const r of ROADS) if (r.path?.pts?.length > 1 && near(r.path.pts)) lines.push([r.path.pts, r.kind === 'dirt' || r.kind === 'gravel' ? 'dirt' : r.kind === 'highway' ? 'major' : 'paved', 2]);
      for (const d of propertyDrives) if (near(d.pts)) lines.push([d.pts, d.material === 'dirt' ? 'dirt' : 'paved', 1]);
      for (const site of junctions()?.roadside?.sites || []) {
        const d = site.drive;
        if (d && near(d.pts)) lines.push([d.pts, d.material === 'asphalt' ? 'paved' : 'dirt', 1]);
      }
      const ORDER = { dirt: 0, paved: 1, major: 2, freeway: 3 }, W = { dirt: 4, paved: 8, major: 11, freeway: 15 }, COL = { dirt: PAL.dirt, paved: PAL.paved, major: PAL.major, freeway: PAL.major }, EDGEC = { dirt: PAL.dirtEdge, paved: PAL.edge, major: PAL.edge, freeway: PAL.edge };
      lines.sort((a, b) => ORDER[a[1]] - ORDER[b[1]]);
      for (const [pts, k, step] of lines) road(pts, step, EDGEC[k], W[k] + 2);
      for (const [pts, k, step] of lines) { if (k === 'dirt') g.setLineDash([9, 6]); road(pts, step, COL[k], W[k]); g.setLineDash([]); }
      if (RAIL) for (const L of [RAIL.main, ...RAIL.sidings]) if (near(L)) {   // the rail line: a dark line with cross-ties
        road(L, 2, '#4f5457', 3); g.beginPath(); g.strokeStyle = '#4f5457'; g.lineWidth = 2.5;
        for (let i = 4; i < L.length - 1; i += 6) { const [a, b] = toScreen(L[i - 1].x, L[i - 1].z), [c, d] = toScreen(L[i + 1].x, L[i + 1].z), [m, n] = toScreen(L[i].x, L[i].z), l = Math.hypot(c - a, d - b) || 1; g.moveTo(m - (d - b) / l * 7, n + (c - a) / l * 7); g.lineTo(m + (d - b) / l * 7, n - (c - a) / l * 7); }
        g.stroke();
      }
      // the route to your waypoint, along the roads (dashed straight line when no road leads there)
      const rt = routeNow(px, pz, performance.now()); left.current = rt ? rt.left : 0;
      if (rt) { g.lineJoin = g.lineCap = 'round'; if (rt.straight) g.setLineDash([16, 14]); const draw1 = (c, w) => { g.beginPath(); rt.pts.forEach((p, i) => { const [a, b] = toScreen(p.x, p.z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; draw1('rgba(36,79,152,0.85)', 15); draw1('#3879ea', 9); g.setLineDash([]); }
      // parked vehicles
      g.fillStyle = '#2aa9d8'; g.strokeStyle = PAL.halo; g.lineWidth = 3;
      for (const s of junctions()?.roadside?.sites || []) {   // gas stations (G) and rest stops (R)
        if (Math.abs(s.x - px) > 900 || Math.abs(s.z - pz) > 900) continue;
        const [a, b] = toScreen(s.x, s.z); if (edgeness(a, b) > 0.9) continue;
        const mk = { gas: ['#f2a33a', 'G'], rest: ['#3a8fd8', 'R'], barn: ['#c0392b', 'B'], junk: ['#8e8e8e', 'J'], offroad: ['#e0661a', 'O'] }[s.type] || ['#3a8fd8', 'R']; g.save(); g.fillStyle = mk[0]; g.strokeStyle = '#0b0e10'; g.lineWidth = 3; g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 12px sans-serif'; g.textAlign = 'center'; g.fillText(mk[1], a, b + 4); g.restore();
      }
      const ride = currentRide();
      if (ride) for (const h of hazards()) {   // hard sections for what you drive (a clear run is not marked)
        const call = verdict(h, ride.cap); if (call === 'send' || Math.abs(h.x - px) > reach || Math.abs(h.z - pz) > reach) continue;
        const [a, b] = toScreen(h.x, h.z); if (edgeness(a, b) > 0.9) continue;
        g.save(); g.beginPath(); g.moveTo(a, b - 13); g.lineTo(a + 13, b + 10); g.lineTo(a - 13, b + 10); g.closePath(); g.fillStyle = VERDICTS[call].color; g.strokeStyle = '#0b0e10'; g.lineWidth = 3; g.stroke(); g.fill(); g.fillStyle = call === 'care' ? '#0b0e10' : '#ffffff'; g.font = '900 16px sans-serif'; g.textAlign = 'center'; g.fillText(call === 'no' ? '×' : '!', a, b + 8); g.restore();
      }
      for (const v of standingVehicles()) if (!v.forSale && v.pose) { const [a, b] = toScreen(v.pose.x, v.pose.z); if (edgeness(a, b) < 0.95) { g.beginPath(); g.arc(a, b, 6, 0, 7); g.stroke(); g.fill(); } }
      g.restore();
      // places: marker + name inside the map, a pin on the edge when they are further out
      g.textAlign = 'center';
      for (const id of Object.keys(LABELS)) {
        if (!onMap(game.home, id) || !SITES[id]) continue;
        const [a, b] = toScreen(SITES[id].x, SITES[id].z), d = edgeness(a, b), home = id === 'garage';
        if (d < 0.9) {
          marker(g, a, b, 10, home);
          g.font = '700 21px "Barlow Condensed", sans-serif'; g.lineWidth = 6; g.strokeStyle = PAL.halo; g.fillStyle = PAL.text; g.strokeText(LABELS[id], a, b + 32); g.fillText(LABELS[id], a, b + 32);
        } else { const k = 1.02 / d; marker(g, CX + (a - CX) * k, CY + (b - CY) * k, 7, home, Math.atan2(b - CY, a - CX)); }
      }
      // M4: tracks, hill climbs, stages and stomping grounds you have found (a lettered dot; the name when it is close)
      { for (const s of playSpots()) {
        if (!shown('spot-' + s.id) || Math.abs(s.x - px) > reach || Math.abs(s.z - pz) > reach) continue;
        const [a, b] = toScreen(s.x, s.z); if (edgeness(a, b) > 0.9) continue; const k = SPOT_KINDS[s.kind];
        g.fillStyle = k.color; g.strokeStyle = '#0b0e10'; g.lineWidth = 3; g.beginPath(); g.arc(a, b, 11, 0, 7); g.stroke(); g.fill();
        g.fillStyle = '#fff'; g.font = '900 13px sans-serif'; g.textAlign = 'center'; g.fillText(k.letter, a, b + 5);
        if (Math.hypot(s.x - px, s.z - pz) < 700) { g.font = '700 19px "Barlow Condensed", sans-serif'; g.lineWidth = 6; g.strokeStyle = PAL.halo; g.fillStyle = PAL.text; g.strokeText(s.name, a, b + 30); g.fillText(s.name, a, b + 30); }
      } }
      // the waypoint pin (an arrow on the edge when it is off the map)
      if (rt) { const [a, b] = toScreen(rt.wp.x, rt.wp.z), d = edgeness(a, b); if (d < 0.92) pin(g, a, b); else { const k = 1.02 / d; marker(g, CX + (a - CX) * k, CY + (b - CY) * k, 9, false, Math.atan2(b - CY, a - CX), '#3879ea'); } }
      // north badge: fixed in the bottom-left corner (the map turns, so it points where north is)
      { const bx = 46, by = PH - 46, [nx, ny] = toScreen(px, pz - 100); g.save(); g.translate(bx, by); g.fillStyle = '#101b22'; g.strokeStyle = '#f4f6ee'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.stroke(); g.fill(); g.rotate(Math.atan2(nx - CX, CY - ny)); g.fillStyle = '#f4f6ee'; g.beginPath(); g.moveTo(0, -15); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore(); }
      // you: fixed in the centre, pointing up
      g.save(); g.translate(CX, CY); g.fillStyle = '#ffffff'; g.strokeStyle = '#0b0e10'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -20); g.lineTo(14, 15); g.lineTo(0, 8); g.lineTo(-14, 15); g.closePath(); g.stroke(); g.fill(); g.restore();
    };
    const pin = (g, x, y) => { g.save(); g.translate(x, y); g.fillStyle = '#3879ea'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(0, -22, 13, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(0, 0); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -22, 5, 0, 7); g.fill(); g.restore(); };
    const marker = (g, x, y, r, home, ang, color) => {
      g.save(); g.translate(x, y); g.fillStyle = color || (home ? '#f2a33a' : '#35b873'); g.strokeStyle = '#0b0e10'; g.lineWidth = 3; g.beginPath();
      if (ang != null) { g.rotate(ang); g.moveTo(r + 2, 0); g.lineTo(-r, r); g.lineTo(-r, -r); } else if (home) { g.moveTo(0, -r - 2); g.lineTo(r + 1, -1); g.lineTo(r + 1, r); g.lineTo(-r - 1, r); g.lineTo(-r - 1, -1); } else { g.moveTo(0, -r - 1); g.lineTo(r + 1, 0); g.lineTo(0, r + 1); g.lineTo(-r - 1, 0); }
      g.closePath(); g.stroke(); g.fill(); g.restore();
    };
    const nearestText = () => {
      let best = null;
      for (const id of Object.keys(LABELS)) if (onMap(game.home, id) && SITES[id]) { const m = Math.hypot(SITES[id].x - game.pos.x, SITES[id].z - game.pos.z); if (!best || m < best.m) best = { id, m }; }
      return best ? (best.m < 40 ? LABELS[best.id] : `${LABELS[best.id]} · ${dist(best.m)}`) : '';
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, []);
  const page = p => e => { e.stopPropagation(); game.gpsPage = p; };
  const zoom = k => e => { e.stopPropagation(); game.gpsPage = 'map'; game.gpsZoom = Math.max(0.5, Math.min(2.5, (game.gpsZoom || 1) * k)); };
  return <div ref={box} className="minimap"><div className="gps-screen"><canvas ref={cv} width={PW} height={PH} /><div ref={cap} className="mm-cap" /><div ref={reg} className="mm-region" /><div ref={rte} className="mm-route" /><div ref={carPg} className="gps-car" /></div>
    <div className="gps-keys"><button ref={mapBtn} onClick={page('map')}>MAP</button><button ref={carBtn} onClick={page('car')}>CAR<i /></button><span /><button onClick={zoom(0.7)}>+</button><button onClick={zoom(1 / 0.7)}>−</button></div></div>;
}
