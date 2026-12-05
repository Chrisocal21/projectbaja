import { stepFitVisual, finishFitVisual } from './fitVisual.js';
import { aimedFit } from './aimedFit.js';
import { FALL } from './fall.js';
import { useEffect, useRef } from 'react';
import { WEAR_PARTS, FRESH, serviceJob, SERVICE_VERB, partCost } from '../wear.js';
import { cutPrompt, salvageHint } from './matWork.js';
import { bpPrompt } from './bpWork.js';
import { useFrame, useThree } from '@react-three/fiber';
import { game, setPrompt } from './store.js';
import { lookScale, settings } from './settings.js';
import { TARGETS } from '../worlds/siteData.js';
import { GOODS_SPOTS } from '../worlds/dustyGoods.js';
import { goodPrompt, counterPrompt, tickDustyShop } from './dustyShop.js';
import { inStore } from './dustyRules.js';
import { SITES, junctions } from '../worlds/county.js';
import { stationLayout, siteToWorld } from '../worlds/stationLayout.js';
import { GAS_BRANDS } from '../worlds/brands.js';
import { shopName, isShop } from '../worlds/shopSites.js';
import { activeType, vehicleType, standingVehicles } from './fleet.js';


// what the crosshair is on comes from the real mesh under it (BuildModel's DetachGlow sets game.look), not from guessed boxes
/** looking at a seat through the cage tubes: the mesh ray hits the tubes first, so a seat also answers to a plain look-at box */
const seatAim = (eye, look, pose, y) => {   // two roomy boxes over each seat (floor to roof, with a cage and lift in the way)
  const c = Math.cos(pose.h), sn = Math.sin(pose.h);
  for (const [id, lx] of [['seatL', 0.4], ['seatR', -0.4]]) if (aimsAtBox(eye, look, { x: pose.x + c * lx - sn * 0.1, z: pose.z - sn * lx - c * 0.1, y: y + 0.1, hx: 0.5, hz: 0.75, h: 1.9, yaw: pose.h }, 4.5)) return id;
  return null;
};
const AIM_AP = { hoodPanel: 'hood', engineLid: 'lid', doorL: 'doorL', doorR: 'doorR', seatDriver: 'seatL', seatPassenger: 'seatR' };
import { buildById } from './home.js';
import { isPiece } from '../worlds/structures.js';
import { binText } from './bins.js';
import { isBin } from './binRules.js';
import { haulPrompt } from './junkRules.js';
import { junkWorld, isCleared, garageClean, onProperty, raceCarWorld, raceCarStage, SCRAP_HEAPS, heapTaken, bugAsleep, homeLocal, tirePileWorld } from './home.js';
import { isScrapTire, JUNK_TIRE_PAY } from './yardTires.js';
import { isTire } from '../placement/gameItems.js';
import { jobById } from './jobs.js';
import { STANDS } from './stock.js';
import { standText } from './standActions.js';
import { toWorld as toW } from '../worlds/county.js';
import { CAMPER, walkingLevel, STAIRS, LOFT, inOffice, inWing, wingLevel } from '../worlds/office.js';
import { hasStage } from './upgrades.js';
import { sunDirection } from '../worlds/clock.js';
import { clockHour, SUN_FOLLOW } from './clock.js';
import { aimsAtBox, lookDir } from './aim.js';   // one rule
import { pad } from './gamepad.js';
import { FEEL } from './restPose.js';
import { pickWork } from './workTarget.js';
import { workVehicles } from './projects.js';
import { zoneAt, isDriveable, missingToDrive } from '../rules/restore.js';
import { planAtMachine } from './tireMachine.js';
import { aimingHeld } from '../placement/input.js';   // ?placement=1: Shift snaps (not runs) while a held item is aimed at a vehicle surface
const TRAILER_DOOR = (() => { const [x, z] = toW(SITES.garage, CAMPER.doorX, CAMPER.doorZ); return { x, z }; })();
import { finishPrompt } from './finishWork.js';
import { pressurePrompt } from './pressureWork.js';
import { recoveryPrompt } from './recoveryWork.js';
import { canPrompt } from './fuelCan.js';
import { PICK_REACH, firstPick } from './pickRay.js';
import { modelHit, pickModel, pickOverlay, zone } from './PickGroup.jsx';
import { held, toolInHand, nameOfItem, sizeOf, inGarageZone, boxItems, carItems } from './items.js';
import { containers, containerById, CONTAINER_RULES } from './loot.js';
import { partById, partState, bodyById, wheelSetFits, wheelById } from '../build.js';
import { carLocal, fitCandidate, driveable, whyNotDrive, DEF, openCovers, planRemove } from './workshop.js';
import { isFitted } from '../rules/restore.js';

const PROMPTS = {
  shop: 'Press E — Baja parts shop', enter: 'Press E — Get in', exit: 'Press E — Get out', tarp: 'Press E — Look over the pickup', al: 'Press E — Talk to Al',
  peg: 'Press E — Pegboard: hang a tool, or take one', pc: 'Press E — Use the office PC', pump: 'Press E — Fill the tank ($0.80 a litre)', store: 'Press E — Corner store', stshop: 'Press E — Go in the shop', wash: 'Press E — Hose the car down ($120)', stfix: 'Press E — Quick fix: the mechanic does every worn part',
  letter: "Press E — Read the letter on the bench", breaker: 'Press E — Flip the main breaker', racecar: 'Press E — Pull the tarp back', trailer: "Press E — Grandpa's trailer", bench: 'Press E — Workbench (fabricate)', dealer: "Press E — Look over the '84 4x4 ($4,800)",
};
export const promptText = id => {
  if (id === 'racecar') return raceCarStage() === 0 ? 'Press E — Pull the tarp halfway back' : 'Press E — Pull the tarp off completely';
  if (!id) return '';
  if (id.startsWith('stand:')) return standText(id.slice(6));
  if (id === 'tirepile') return isScrapTire(held()) ? `Press E — Throw the bald tire on the scrap pile (+$${JUNK_TIRE_PAY})` : 'This one still has rubber: set it on a tire rack';
  if (id.startsWith('good:')) return goodPrompt(id.slice(5));
  if (id === 'store') return counterPrompt();
  if (id === 'warehouse') return 'Press E — Salvage & Surplus: sell scrap, tires and parts';
  if (id === 'bug') return `Press E — Look over the Classic Bug ($1,800)`;
  if (id === 'openSwitch') return game.home?.open ? 'Press E — Turn the OPEN light off (close up)' : 'Press E — Turn the OPEN light on (open for business)';
  if (id === 'crank') return game.cranking ? 'Cranking…' : `Press E — Turn the key${game.crankTries ? ' again' : ''}  ·  G — Get out`;
  if (id === 'box:racecar') return boxItems('racecar').length ? "Press E — Strip grandpa's race car (shocks, rims, race tires)" : "Grandpa's old #7 — nothing left worth taking";
  if (id.startsWith('box:')) { const c = containerById[id.slice(4)], b = game.boxes[c.id]; return `Press E — ${b?.searched ? (boxItems(c.id).length ? 'Look in' : 'Empty:') : 'Search'} the ${CONTAINER_RULES[c.type].label}`; }
  if (id.startsWith('job:')) { const w = game.jobs.find(x => x.uid === +id.slice(4)), j = w && jobById[w.id]; return j ? `Press E — Talk to ${j.who} (${j.title.toLowerCase()})` : ''; }
  if (id === 'bench') { const c = cutPrompt(); if (c) return c; }
  if (id.startsWith('item:')) { const j = game.items.find(i => i.uid === +id.slice(5)), hint = j && salvageHint(j); if (hint) return toolInHand()?.kind === 'tool' && hint.startsWith('Hold') ? `${nameOfItem(j)}: ${hint}` : `Press E — Pick up ${nameOfItem(j)}  ·  ${hint}`; }
  if (id.startsWith('bin:')) return binText(+id.slice(4));
  if (id.startsWith('bp:')) return bpPrompt(+id.slice(3));
  if (id.startsWith('furn:')) { const q = game.props.find(o => o.uid === +id.slice(5)); return q ? `Press V — Move the ${(buildById[q.id]?.name || 'furniture').replace(/ \(.*\)/, '').toLowerCase()}` : ''; }
  if (id === 'tirem') { const p = planAtMachine(); return p ? (p.ok ? `Hold left click — ${p.verb}` : p.why) : ''; }
  if (id.startsWith('heap:')) return 'Click — Pick through the scrap heap';
  if (id.startsWith('junk:')) { const j = junkWorld.find(x => x.id === id.slice(5)); return j ? haulPrompt(game.home, j) : ''; }
  if (id.startsWith('veh:')) { const t = vehicleType(id.slice(4)); return t.kind === 'build' ? `Press E — Work on the ${t.name}` : `Press E — Get in the ${t.name}`; }
  if (id.startsWith('item:')) { const it = game.items.find(i => i.uid === +id.slice(5)); return it ? (it.kind === 'shell' ? `Press E — ${nameOfItem(it)}` : it.kind === 'mat' ? `Press E — Pick up ${nameOfItem(it)} (onto your materials)` : it.kind === 'memento' ? `Press E — Read ${nameOfItem(it)}  ·  Click — Hold it` : `Press E — Pick up ${nameOfItem(it)}  ·  Click — Hold it`) : ''; }   // left click picks up (main.jsx), E never does
  const h = held();
  if (id === 'install') return `Press E — Install ${h ? nameOfItem(h) : ''}`;
  if (id === 'load') return `Press E — Load ${h ? nameOfItem(h) : 'it'} into the car${game.build?.parts?.roofRack ? ' (or roof rack)' : ''}`;
  if (id.startsWith('car:')) { const c = game.carPlan || {}; return c.text || ''; }
  if (id === 'enter' && game.inGarage) return 'Press E — Get in';
  if (id === 'enter' && carItems().length) return 'Press E — Get in  ·  F — Take from the car  ·  Tab — Inventory';
  return PROMPTS[id] || '';
};
const fitsCar = it => { const b = game.build, body = b && bodyById[b.body]; if (!body) return false; return it.kind === 'part' ? partState(partById[it.id], body) === 'ok' : it.kind === 'wheel' ? wheelSetFits(wheelById[it.id], b.body) : true; };
/** what E does at the car from this side (blueprint §2.2 + §3.4) */
/** what the car offers right now, plus "R — Take off …" for the part you're aiming at (empty hands) */
function carAction(zone, ap, W) {   // W = the restorable vehicle you stand at (game/projects.js workVehicles via game.work); none = the active vehicle as before
  const a0 = carAction0(zone, ap, W), tl = toolInHand(), wr = game.home?.wear?.[game.active] || FRESH(), job = tl && (!W || W.active) && activeType().kind === 'build' ? serviceJob(wr, tl.id) : null;   // a tool in hand and something worn: hold T services it (wear.js)
  const worn = WEAR_PARTS.some(p => wr[p] > 0.05), a = job ? { ...a0, part: job, text: (a0.text ? a0.text + '  ·  ' : '') + `Hold T — ${SERVICE_VERB[job]} ($${partCost(wr, job)})` } : !tl && worn && (!W || W.active) && activeType().kind === 'build' && !held() ? { ...a0, look: true, text: (a0.text ? a0.text + '  ·  ' : '') + 'Hold T — Look the car over' } : a0;
  { const pp = pressurePrompt(); if (pp) return { ...a, text: pp }; }
  { const cp = game.target?.startsWith('car:') ? canPrompt() : null; if (cp) return { ...a, text: cp }; }   // a jerry can in hand at the car: pour it in
  { const rp = recoveryPrompt(); if (rp) return { ...a, text: rp }; }   // a shovel or traction boards in hand: getting a bogged car out (bogDown.js)   // tire gauge or air chuck in hand: the prompt is the tire pressure
  { const fp = finishPrompt(); if (fp) return { ...a, text: fp }; }   // a grinder, spray can, buffer or hose in hand: the prompt is about the panel finish, not taking parts off
  if (!game.fitSocket && game.aim && toolInHand() && (W || activeType().kind === 'build') && (W ? W.build : game.build)) {
    const pd = planRemove(game.aim, W ? W.build : game.build, zone), n = pd.name;
    const D = W?.def || DEF, t = pd.ok ? `Hold left click — Take off the ${n}` : pd.openCover ? `Hold left click — Open the ${D.covers[pd.openCover].name} to get at the ${n}` : pd.why;
    if (a.type === 'fit' && (pd.ok || pd.openCover)) {   // the left button could take this part off or bolt on the one from your pack: the scroll wheel picks which (Chris, Nov 29)
      const items = [{ kind: 'remove', label: t.replace('Hold left click — ', '') }, { kind: 'fit', label: a0.label }], key = items.map(c => c.label).join('|');
      if (game.carPick?.key !== key) game.carPick = { key, i: 0 };
      const sel = items[game.carPick.i % items.length], rest = a.text.slice(a0.text.length);
      return { ...a, type: sel.kind, choices: items, text: `Hold left click — ${sel.label}  ·  Scroll — other job${rest}` };
    }
    return { ...a, text: t + (a.text ? '  ·  ' + a.text : '') };
  }
  return a;
}
function carAction0(zone, ap, W) {   // ap = the part of the car the crosshair is on (game/carAim.js): doors, hood and lid only react to a precise look
  if (!W && activeType().kind !== 'build') return held() ? { type: 'why', why: '', text: `F — Load ${nameOfItem(held())} into the ${activeType().name}` } : { type: 'enter', text: `Press E — Get in  ·  F — Unload  ·  Tab — Inventory` };
  const b = W ? W.build : game.build; if (!b) return { type: 'none', text: '' };
  const D = W?.def || DEF, canEnter = !W || W.active;   // D: this vehicle's own definition (the Bug or the El Cajon); you can only sit in the car you drive
  const fc = fitCandidate(b, zone), h = toolInHand() ? null : held(), fcName = fc && (fc.plan.slotName || nameOfItem(fc.it) || 'part').toLowerCase();   // bolt-on upgrades blocked by a lid carry no slotName
  const where = zone === 'driver' || zone === 'passenger' ? '' : '';
  if (h?.kind === 'stock' && fc?.plan.ok && game.fitSocket?.uid !== h.uid) return {type:'none',text:'Aim at the mounting point'};
  if (game.fitSocket && fc && !fc.plan.ok && !fc.plan.openCover) return { type: 'why', why: fc.plan.why, text: fc.plan.why };
  if (fc?.plan.ok && (fc.it.kind !== 'stock' || game.fitSocket?.uid === fc.it.uid)) { const label = `Bolt on the ${fcName}${fc.it.loc === 'pack' ? ' (from pack)' : ''}`; return { type: 'fit', uid: fc.it.uid, label, text: `Hold left click — ${label}` }; }
  if (fc?.plan.openCover) return { type: 'cover', id: fc.plan.openCover, text: `Press E — Open the ${D.covers[fc.plan.openCover].name} to fit the ${fcName}` };
  if (h) return { type: 'why', why: fc?.plan.why, text: `${fc?.plan.why || ''}${canEnter ? '  ·  F — put it in the car' : ''}` };
  const cover = D.covers[game.look] ? game.look : ap === 'lid' ? 'engineLid' : ap === 'hood' ? 'hoodPanel' : null;   // anything the crosshair is on that opens: lid, hood, doors, tailgate
  if (cover && isFitted(D, b, cover)) { const o = openCovers().has(cover); return { type: 'cover', id: cover, text: `Press E — ${o ? 'Close' : 'Open'} the ${D.covers[cover].name}` }; }
  if (ap === 'doorL' || ap === 'doorR') {   // look at the handle: E opens or closes that door
    const hasDoor = isFitted(D, b, ap), o = openCovers().has(ap);
    if (hasDoor) return { type: 'cover', id: ap, text: `Press E — ${o ? 'Close' : 'Open'} the ${D.covers[ap].name}` };
    return { type: 'none', text: 'No door on this side' };
  }
  if ((ap === 'seatL' || ap === 'seatR') && !canEnter && game.fleet?.[W.id]?.pose) return { type: 'veh', id: W.id, text: `Press E — Take the ${vehicleType(W.id).name} out (you're driving the ${activeType().name})` };   // a parked car of yours: E makes it the one you drive, then the seat works as usual
  if ((ap === 'seatL' || ap === 'seatR') && !canEnter) return { type: 'why', why: '', text: `This isn't the car you're driving (${W.name || W.id}). Park the ${activeType().name} and take this one out first.` };
  if ((ap === 'seatL' || ap === 'seatR') && canEnter) {   // look at a seat: E sits
    const door = ap === 'seatL' ? 'doorL' : 'doorR', hasDoor = isFitted(D, b, door);
    if (driveable(b)) return { type: 'enter', door: hasDoor ? door : null, text: `Press E — Sit in the ${ap === 'seatL' ? "driver's" : 'passenger'} seat` };
    return { type: 'why', why: whyNotDrive(b), text: `${whyNotDrive(b)}` };
  }
  if (W && !W.active && D.id === 'cajon' && !h) {   // the El Cajon project: once it runs, E takes it as your truck (game/cajonGift.js promoteCajon)
    if (isDriveable(D, b)) return { type: 'drive', uid: W.uid, text: 'Press E — Get in the El Cajon' };
    return { type: 'none', text: `Can't drive yet: ${missingToDrive(D, b).map(s => (s.name || s.id).toLowerCase()).slice(0, 3).join(', ')}` };
  }
  return { type: 'none', text: '' };
}
// Interaction areas on static sites which do not expose a separate model.
const SERVICE = { tarp:[2.4,1.3,0], al:[0.7,1.8,0], breaker:[0.55,0.8,0.9], openSwitch:[0.5,0.7,0.6], pump:[1.4,1.8,0], store:[2,1.3,0] };
let STATION_LIST = null;
/** the highway stations within 60 m of (x, z), with their layouts (computed once) */
function stationsNear(x, z) {
  STATION_LIST ||= (junctions()?.roadside?.sites || []).map(s => ({ s, layout: stationLayout(s) }));
  return STATION_LIST.filter(q => Math.abs(q.s.x - x) < 60 && Math.abs(q.s.z - z) < 60);
}
const SHOP = SITES.shop, PUMPS = TARGETS.filter(t => t.id === 'pump');

/** First-person player on foot. Active while `game.onFoot`; otherwise the car is driven. Also decides what "Press E" would do right now. */
let promptErr = false;
let wallCache = { src: null, list: [] };
export default function Walker({ world, sun }) {
  const { camera, gl, scene } = useThree();
  useEffect(()=>finishFitVisual,[]);
  const boxes=useRef(false), zones=useRef(new Map()), overlay=useRef();
  useEffect(()=>{ overlay.current=pickOverlay(scene); return ()=>overlay.current.dispose(); },[scene]);
  const st = useRef({ x: 0, z: 0, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, t: 0, keys: {}, on: false });
  useEffect(() => {
    const s = st.current, el = gl.domElement;
    window.__walk = s;   // test hook
    const move = e => { if (!game.onFoot || game.flyMode || document.pointerLockElement !== el || game.paused) return; const [kx, ky] = lookScale(); s.yaw -= e.movementX * 0.0022 * kx; s.pitch = Math.max(-1.3, Math.min(1.3, s.pitch - e.movementY * 0.0022 * ky)); };
    const kd = e => { if (e.code === 'F8' && !e.repeat && new URLSearchParams(location.search).has('dev')) { e.preventDefault(); boxes.current = !boxes.current; } s.keys[e.code] = true; }, ku = e => { s.keys[e.code] = false; }, blur = () => { s.keys = {}; };
    window.addEventListener('mousemove', move); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); camera.rotation.order = 'XYZ'; };
  }, [camera, gl]);

  useFrame((_, rawDt) => {
    stepFitVisual();
    const s = st.current, dt = Math.min(rawDt, 0.05);
    if (game.paused || game.flyMode) { overlay.current?.update(null,null); return; }
    if (pad.on && game.onFoot && (pad.lookX || pad.lookY)) { const [kx, ky] = lookScale(); s.yaw -= pad.lookX * dt * 2.6 * kx; s.pitch = Math.max(-1.3, Math.min(1.3, s.pitch - pad.lookY * dt * 2.0 * ky)); }   // right stick looks
    if (game.teleportTo && game.onFoot) { const t = game.teleportTo; game.teleportTo = null; s.x = t.x; s.z = t.z; if (!t.keepYaw) s.yaw = t.h + Math.PI; s.y = world.height(t.x, t.z) + 0.3; s.vx = s.vz = 0; }   // Admin > Races: go to a course
    if (game.onFoot) {
      if (!s.on) {   // just stepped out (or the scene was rebuilt): take the saved spot
        s.on = true; s.vx = s.vz = 0; s.pitch = 0; s.fall = null;
        const at = game.walkStart || game.walkPose || { x: 0, z: 0, yaw: 0 }; game.walkStart = null;
        s.x = at.x; s.z = at.z; s.yaw = at.yaw; s.y = at.y ?? world.height(s.x, s.z); camera.rotation.order = 'YXZ'; camera.fov = settings().fov; camera.updateProjectionMatrix();
      }
      if (game.landAt) { const a = game.landAt; game.landAt = null; s.x = a.x; s.z = a.z; s.y = Math.max(world.height(a.x, a.z), a.y - 1.72); s.yaw = a.yaw; s.pitch = a.pitch; s.vx = s.vz = 0; s.fall = 0; }   // just stopped flying: fall from there
      const k = s.keys, fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), side = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      const hs = held() ? sizeOf(held().kind, held().id) : 0, load = hs >= 4 ? 0.55 : hs >= 3 ? 0.75 : hs ? 0.9 : 1;
      const speed = ((k.ShiftLeft || k.ShiftRight) && !aimingHeld() ? 6 : 3.2) * load, len = Math.hypot(fwd, side) || 1;
      const wx = (-Math.sin(s.yaw) * fwd + Math.cos(s.yaw) * side) / len * speed, wz = (-Math.cos(s.yaw) * fwd - Math.sin(s.yaw) * side) / len * speed;
      s.vx += (wx - s.vx) * Math.min(1, dt * 10); s.vz += (wz - s.vz) * Math.min(1, dt * 10);
      const oldX = s.x, oldZ = s.z;
      s.x += s.vx * dt; s.z += s.vz * dt;
      const car = game.pose;
      for (let pass = 0; pass < 2; pass++) {
        for (const [cx, cz, r, top, bottom] of world.trunks ? [...world.obstacles, ...world.trunks(s.x, s.z)] : world.obstacles) { if (Number.isFinite(top) && top !== 99 && s.y >= top - 0.05) continue; if (bottom != null && s.y < bottom) continue; const dx = s.x - cx, dz = s.z - cz, rr = r + 0.3; if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue; const d = Math.hypot(dx, dz); if (d < rr && d > 1e-4) { s.x += dx / d * (rr - d); s.z += dz / d * (rr - d); } }
        if (car) for (const o of (activeType().length > 4.5 ? [-1.9, -0.65, 0.65, 1.9] : [-1.3, 0, 1.3])) { const cx = car.x + Math.sin(car.h) * o, cz = car.z + Math.cos(car.h) * o, dx = s.x - cx, dz = s.z - cz, rr = 1.3 + 0.3, d = Math.hypot(dx, dz); if (d < rr && d > 1e-4) { s.x += dx / d * (rr - d); s.z += dz / d * (rr - d); } }
      }
      { const bd = world.bounds || { x0: -world.half, x1: world.half, z0: -world.half, z1: world.half }; s.x = Math.max(bd.x0, Math.min(bd.x1, s.x)); s.z = Math.max(bd.z0, Math.min(bd.z1, s.z)); }
      let floor = world.height(s.x, s.z);
      if (world.id === 'county') {
        const before = homeLocal(oldX, oldZ), next = homeLocal(s.x, s.z), level = s.y - SITES.garage.y;
        const onStairs = before.lx >= STAIRS.x0 && before.lx <= STAIRS.x1 && before.lz > STAIRS.z0 && before.lz < STAIRS.z1;
        const rail = onStairs && (next.lx < STAIRS.x0 || next.lx > STAIRS.x1)
          || level > 2.6 && inOffice(next.lx, next.lz) && before.lz <= LOFT.z1 && next.lz > LOFT.z1 && (next.lx < STAIRS.x0 || next.lx > STAIRS.x1);
        const target = walkingLevel(next.lx, next.lz, level);
        if (rail || inOffice(next.lx, next.lz) && target > Math.max(0.12, level) + 0.4) { s.x = oldX; s.z = oldZ; s.vx = 0; s.vz = 0; }
        // the wing's second floor (stage office3): the stair and upstairs floor; a step too high or a drop off the edge is a wall
        const up = hasStage('office3');
        if (up && inWing(next.lx, next.lz)) { const t = wingLevel(next.lx, next.lz, level); if (t > Math.max(0.12, level) + 0.4 || t < level - 0.5) { s.x = oldX; s.z = oldZ; s.vx = 0; s.vz = 0; } }
        const at = homeLocal(s.x, s.z);
        floor = world.height(s.x, s.z);
        if (inOffice(at.lx, at.lz)) floor = Math.max(floor, SITES.garage.y + walkingLevel(at.lx, at.lz, level));
        if (up && inWing(at.lx, at.lz)) floor = Math.max(floor, SITES.garage.y + wingLevel(at.lx, at.lz, level));
      }
      if (s.fall != null) { s.fall = Math.min(FALL.max, s.fall + FALL.accel * dt); s.y -= s.fall * dt; if (s.y <= floor) { s.y = floor; s.fall = null; } }   // no fall damage
      else s.y += (floor - s.y) * Math.min(1, dt * 16);
      s.t += Math.hypot(s.vx, s.vz) * dt * 2.1;
      const bob = Math.sin(s.t) * 0.028 * Math.min(1, Math.hypot(s.vx, s.vz) / 3);
      camera.position.set(s.x, s.y + 1.72 + bob + 0.025*Math.exp(-Math.max(0,performance.now()-(game.fitFeedbackAt ?? -10000))/65), s.z); camera.rotation.set(s.pitch, s.yaw, 0);
      if (camera.fov !== settings().fov) { camera.fov = settings().fov; camera.updateProjectionMatrix(); }
      game.pos.x = s.x; game.pos.z = s.z; game.walkPose = { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
      game.face.x = -Math.sin(s.yaw); game.face.z = -Math.cos(s.yaw);
      if (sun.current) { const [dx, dy, dz] = sunDirection(clockHour()); sun.current.position.set(s.x + dx * SUN_FOLLOW, s.y + dy * SUN_FOLLOW, s.z + dz * SUN_FOLLOW); sun.current.target.position.set(s.x, s.y, s.z); sun.current.target.updateMatrixWorld(); }
    } else s.on = false;

    // ---- what would E do right now? ----  (guarded: an error here must never stop the frame, or the whole screen goes black)
    try {
    const px = game.pos.x, pz = game.pos.z, foot = game.onFoot, pose = game.pose;
    const eye = camera.position, look = lookDir(s.yaw, s.pitch), hits = [], debug = boxes.current ? [] : null;
    const obstacles = world.obstacles;
    if (wallCache.src !== obstacles) wallCache = { src: obstacles, list: obstacles.filter(c => c[3] === 99 && !c.furniture) };
    const walls = wallCache.list;
    let best = null, driveDistance = Infinity;
    function offer(entry, action, reach, precise = false) {
      if (!foot || !entry) return;
      const hit = modelHit(entry,eye,look,reach,walls,precise);
      if (debug && !entry.dirty) debug.push(entry);
      if (hit) hits.push({ ...hit, action });
    }
    function nearby(x,z,r) { return Math.abs(px-x)<=r && Math.abs(pz-z)<=r; }
    function model(key,action,x,z,reach,precise=false) {
      if (nearby(x,z,reach+5)) offer(pickModel(key),action,reach,precise);
    }
    function area(id,x,z,width,height,length=width,yaw=0,dy=0,reach=PICK_REACH.station,driveReach=0) {
      if (!nearby(x,z,Math.max(driveReach,reach+Math.max(width,length)))) return;
      if (!foot) {
        const d = Math.hypot(px-x,pz-z);
        if (d < driveReach && d < driveDistance) { driveDistance=d; best=id; }
        return;
      }
      const key = id+'@'+x+','+z;
      let e = zones.current.get(key);
      if (!e) { e=zone(key,x,world.height(x,z)+dy,z,width,height,length,yaw); zones.current.set(key,e); }
      offer(e,id,reach);
    }
    area('shop',SHOP.x,SHOP.z,4,3,4,0,0,PICK_REACH.station,11);
    let nearPump = false;
    for (const t of TARGETS) {
      if (t.id === 'bench') continue;
      if (t.id === 'pump') { if (Math.hypot(px-t.x,pz-t.z)<14) nearPump=true; if (!foot && game.fueled) continue; }
      if (!foot && !t.car) continue;
      const [width,height,dy] = SERVICE[t.id] || [1,1.8,0];
      area(t.id,t.x,t.z,width,height,width,0,dy,PICK_REACH.station,t.car?t.r:0);
    }
    game.nearStation = null;
    for (const st of stationsNear(px,pz)) {
      const L=st.layout, w=(lx,lz)=>siteToWorld(st.s,lx,lz);
      if (Math.hypot(px-st.s.x,pz-st.s.z)<40) game.nearStation={name:L.brand>=0?GAS_BRANDS[L.brand].name:isShop(st.s)?shopName(st.s):'REST STOP',brand:L.brand>=0?L.brand:undefined,type:st.s.type,site:st.s};
      for (const p of L.spots.pump) {
        const [x,z]=w(...p); if (Math.hypot(px-x,pz-z)<14) nearPump=true;
        if (foot || !game.fueled) area('pump',x,z,1.6,1.8,1.6,0,0,PICK_REACH.station,7);
      }
      for (const [spot,id] of [['shop','stshop'],['wash','wash'],['fix','stfix']]) if (L.spots[spot]) {
        const [x,z]=w(...L.spots[spot]); area(id,x,z,2,2.4,2,0,0,PICK_REACH.station,spot==='shop'?0:5);
      }
    }
    if (!nearPump) game.fueled=false;
    tickDustyShop();
    const cl=foot && pose ? carLocal():null;
    game.nearCar=!!cl?.near; game.carZone=cl?.zone || null;
    game.inGarage=!!pose && inGarageZone(px,pz) && inGarageZone(pose.x,pose.z);
    game.onProperty=foot && onProperty(px,pz); game.canBuild=game.onProperty && garageClean();
    const vehicles=foot && !game.buildMode ? workVehicles():[];
    if (foot && !game.buildMode) {
      const {hand,furniture,vehicle}=PICK_REACH;
      for (const it of game.items) if (it.loc==='world') model('item:'+it.uid,'item:'+it.uid,it.x,it.z,hand);
      for (const p of game.props) {
        if (!nearby(p.x,p.z,9)) continue;
        let action=null;
        if (p.bp) action='bp:'+p.uid;
        else if (isBin(p.id)) action='bin:'+p.uid;
        else if (p.id==='workbench') action='bench';
        else if (p.id==='computer') action='pc';
        else if (p.id==='pegboard') action='peg';
        else if (p.id==='tireChanger' && held() && planAtMachine()) action='tirem';
        else if (!isPiece(p.id) && game.canBuild) action='furn:'+p.uid;
        model('prop:'+p.uid,action,p.x,p.z,furniture,true);
      }
      for (const c of containers) if (c.id!=='racecar' || raceCarStage()>=2) model('box:'+c.id,'box:'+c.id,c.x,c.z,furniture);
      for (const st of STANDS) { const [x,z]=toW(SITES.garage,st.lx,st.lz); model('stand:'+st.id,'stand:'+st.id,x,z,furniture,true); }
      for (const h of SCRAP_HEAPS) if (!heapTaken(h.id)) model('heap:'+h.id,'heap:'+h.id,h.x,h.z,furniture);
      for (const j of junkWorld) if (!isCleared(j.id)) model('junk:'+j.id,'junk:'+j.id,j.x,j.z,hand);
      for (const w of game.jobs) model('job:'+w.uid,'job:'+w.uid,w.x,w.z,vehicle,true);
      if (held() && isTire(held())) model('tirepile','tirepile',tirePileWorld.x,tirePileWorld.z,furniture);
      const G=SITES.gas, dx=px-G.x,dz=pz-G.z,c=Math.cos(G.rot),n=Math.sin(G.rot);
      if (inStore(dx*c-dz*n,dx*n+dz*c)) for (const [what,lx,,lz] of GOODS_SPOTS) {
        const [x,z]=toW(G,lx,lz); model('good:'+what,'good:'+what,x,z,hand);
      }
      const [wx,wz]=toW(SITES.warehouse,-9.4,0); area('warehouse',wx,wz,1.6,1.5);
      area('trailer',TRAILER_DOOR.x,TRAILER_DOOR.z,1,2);
      for (const v of vehicles) model('work:'+v.id,'work:'+v.id,v.pose.x,v.pose.z,vehicle,true);
      for (const v of standingVehicles()) {
        if (vehicles.some(w=>w.id===v.id)) continue;
        const t=vehicleType(v.id), action=v.forSale?'dealer':'veh:'+v.id;
        if (pickModel('vehicle:'+v.id)) model('vehicle:'+v.id,action,v.pose.x,v.pose.z,vehicle,true);
        else area(action,v.pose.x,v.pose.z,t.width,1.7,t.length,v.pose.h,0,vehicle);
      }
      if (pose && !vehicles.some(w=>w.active)) {
        const t=activeType();
        if (pickModel('vehicle:'+t.id)) model('vehicle:'+t.id,'active',pose.x,pose.z,vehicle,true);
        else area('active',pose.x,pose.z,t.width,1.7,t.length,pose.h,0,vehicle);
      }
    }
    const winner=firstPick(hits,game.pickKey);
    game.pickKey=winner?.key || null;
    game.look=winner?.slot || null;
    game.snapAim=!!winner?.action?.startsWith('work:');
    if (foot) best=winner?.action || null;
    const targetVehicle=vehicles.find(v=>'work:'+v.id===best);
    const wv=pickWork({x:px,z:pz},targetVehicle?[targetVehicle]:vehicles,targetVehicle || held() || game.items.some(it => it.loc === 'pack' && it.kind === 'stock') ? PICK_REACH.vehicle : 1.5);
    game.work=wv?{...wv.v,lx:wv.lx,lz:wv.lz,zone:zoneAt(wv.v.def,wv.lx,wv.lz)}:null;
    const W = game.work;
    const cycle = game.fitCycle ||= { offset:0 };
    const socket = W && (!winner || winner.action === 'work:'+W.id) ?
      aimedFit(W,eye,look,world.height(W.pose.x,W.pose.z),walls,cycle) : null;
    if (!socket) { cycle.signature=null; game.cancelledFit=null; }
    game.fitSocket = socket?.signature !== game.cancelledFit ? socket : null;
    if (game.fitSocket) { best='active'; game.snapAim=true; }
    if (targetVehicle && game.work || best==='active') {
      if ((targetVehicle?.id || game.fitSocket?.vehicle || game.active)==='bug' && !(game.owned.has('car:bug') || game.dev)) best='bug';
      else {
        const W=targetVehicle || game.fitSocket ? game.work:null;
        game.carPlan=carAction(W?.zone || cl?.zone,AIM_AP[game.look] || (W ? seatAim(eye,look,W.pose,s.y):null),W);
        best='car:'+game.carPlan.type;
      }
    } else if (!foot && pose && bugAsleep()) best='crank';
    else if (!foot && pose && !best && Math.abs(game.speed)<4) best='exit';
    if (game.buildMode) best=null;
    overlay.current?.update(best ? winner:null,debug);
    game.target = best; setPrompt(game.buildMode ? '' : promptText(best));
    game.choiceMenu = !game.buildMode && best?.startsWith('car:') && game.carPlan?.choices ? { items: game.carPlan.choices, pick: game.carPick.i % game.carPlan.choices.length } : null;
    } catch (err) { if (!promptErr) { promptErr = true; console.error('[walker] prompt failed (game keeps running):', err); } game.target = null; game.choiceMenu = null; setPrompt(''); }
  });
  return null;
}
