import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, STAGES, stageById, stagesOf, ownedStages, whyNot, nextStage, effectsOf, ORDER_HOURS_BASE } from './upgrades.js';
import { rowsAtLevel } from './lot.js';
import { STANDS } from '../game/stock.js';

test('every stage has a track, a price, a note, known prerequisites and a unique id', () => {
  assert.equal(new Set(STAGES.map(s => s.id)).size, STAGES.length);
  for (const s of STAGES) {
    assert.ok(TRACKS.some(t => t.id === s.track), `${s.id} track`);
    assert.ok(s.price > 0 && s.note && s.name, s.id);
    for (const n of s.needs) assert.ok(stageById[n], `${s.id} needs ${n}`);
  }
  for (const t of TRACKS) assert.ok(stagesOf(t.id).length >= 2, `${t.id} has stages`);
});
test('prerequisites never loop (every stage can be reached by buying in some order)', () => {
  const owned = new Set(); let moved = true;
  while (moved) { moved = false; for (const s of STAGES) if (!owned.has(s.id) && s.needs.every(n => owned.has(n))) { owned.add(s.id); moved = true; } }
  assert.equal(owned.size, STAGES.length);
});
test('the parking stages match the lot they build', () => {
  assert.ok(stageById.parking1.note.includes(String(rowsAtLevel(1) * 2)));
  assert.ok(stageById.parking2.note.includes(String(rowsAtLevel(2) * 2)));
});
test('old saves read correctly: lift, lot, office annex and trailer keys map onto stages', () => {
  const o = ownedStages({ upgrades: { lift2: 1, parking: 1, office: 1 }, trailer: ['roof', 'paint'] });
  assert.deepEqual([...o].sort(), ['annex', 'camper-paint', 'camper-roof', 'lift2', 'parking1'].sort());
  assert.ok(ownedStages({ upgrades: { parking: 2 } }).has('parking2') && ownedStages({ upgrades: { parking: 2 } }).has('parking1'));
  assert.equal(ownedStages({}).size, 0); assert.equal(ownedStages(undefined).size, 0);
  assert.ok(ownedStages({ stages: ['airTools'] }).has('airTools'));
});
test('buying order: prerequisites, cash and already-built are each explained', () => {
  const none = new Set();
  assert.match(whyNot('proTools', none, 99999), /First: Air tools and Second car lift/);
  assert.match(whyNot('airTools', none, 100), /Not enough cash/);
  assert.equal(whyNot('airTools', none, 100, true), '', 'creative is free');
  assert.equal(whyNot('airTools', none, 900), '');
  assert.equal(whyNot('airTools', new Set(['airTools']), 9999), 'Already built.');
  assert.equal(whyNot('nope', none, 1), 'Unknown upgrade.');
});
test('nextStage walks a track in order and ends with null', () => {
  const owned = new Set();
  assert.equal(nextStage('office', owned).id, 'phoneLine');
  owned.add('phoneLine'); assert.equal(nextStage('office', owned).id, 'annex');
  owned.add('annex'); assert.equal(nextStage('office', owned).id, 'supplierAccount');
  owned.add('supplierAccount'); assert.equal(nextStage('office', owned).id, 'office1');
  owned.add('office1'); assert.equal(nextStage('office', owned).id, 'office2');
  owned.add('office2'); assert.equal(nextStage('office', owned).id, 'office3');
  owned.add('office3'); assert.equal(nextStage('office', owned), null);
});
test('effects: order time, hold speed and pack size step up with the stages', () => {
  assert.deepEqual(effectsOf(new Set()), { orderHours: ORDER_HOURS_BASE, holdScale: 1, packBonus: 0 });
  assert.equal(effectsOf(new Set(['phoneLine'])).orderHours, 2);
  assert.equal(effectsOf(new Set(['phoneLine', 'annex', 'supplierAccount'])).orderHours, 1);
  assert.equal(effectsOf(new Set(['airTools'])).holdScale, 0.7);
  assert.equal(effectsOf(new Set(['airTools', 'lift2', 'proTools'])).holdScale, 0.5);
  assert.equal(effectsOf(new Set(['camper-locker'])).packBonus, 10);
});

test('equipment stages set their pieces up inside the old shop, clear of the walkways, of each other, of the supply stands and of what a save starts with', () => {
  // footprints as circles along each piece (sizes from game/home.js ALL_BUILD_ITEMS: r, len; the workbench is 1.1 m deep)
  const SIZE = { tireChanger: [0.6], batteryCharger: [0.4], partsWasher: [0.5], welder: [0.45], bender: [0.5], toolChest: [0.5], shelfTires: [0.45, 2.4], shelfSupplies: [0.45, 2.4],
    compressor: [0.4], stand: [0.35], engineStand: [0.5], engineOnStand: [0.5], workbench: [0.55, 5.2], carLift: [0.3, 3.3], pegboard: [0.1, 5.4] };
  const circles = ([id, x, z, ry]) => { const [r, len = 0] = SIZE[id], n = Math.max(1, Math.ceil(len / 0.4)), out = [];
    for (let i = 0; i < n; i++) { const t = len ? -len / 2 + (i + 0.5) * len / n : 0; out.push([x + Math.cos(ry) * t, z - Math.sin(ry) * t, len ? Math.min(r, len / n / 2) : r]); } return out; };
  const starters = [['shelfTires', -6.5, 0, Math.PI / 2], ['shelfSupplies', 6.5, -3.0, -Math.PI / 2], ['compressor', 0.3, -5.4, 0], ['engineStand', -4.3, 0.9, Math.PI / 2],
    ['workbench', -3, -5.2, 0], ['carLift', 0, -0.5, 0], ['pegboard', -3, -5.85, 0], ['shelfSupplies', 6.5, -0.6, -Math.PI / 2], ['shelfTires', -6.5, -2.4, Math.PI / 2],
    ...STANDS.map(s => ['stand', s.lx, s.lz, s.ry])];   // Walt's supply stands along the right wall
  const eq = STAGES.filter(s => s.props); assert.ok(eq.length >= 6 && eq.every(s => s.track === 'equipment'));
  const placed = eq.flatMap(s => s.props.map(p => ({ s: s.id, p })));
  for (const { s, p } of placed) for (const [x, z, r] of circles(p)) {
    assert.ok(Math.abs(x) < 7 - r + 0.05 && Math.abs(z) < 6 - r + 0.05, `${s} inside the old shop`);
    assert.ok(!(Math.abs(x) - r < 3.6 && z + r > -3), `${s} clear of the drive to the lift (roller door 3.5 m each side)`);
    assert.ok(!(x - r < -5.4 && z + r > 3.6 && z - r < 5.2), `${s} clear of the office doorway`);
    assert.ok(!(x + r > 5.4 && z - r < -3.9), `${s} clear of the walk-through to the side bay`);
  }
  for (let i = 0; i < placed.length; i++) {
    const others = [...placed.slice(i + 1).map(o => o.p), ...starters.filter(f => !(f[0] === placed[i].p[0] && f[1] === placed[i].p[1] && f[2] === placed[i].p[2]))];
    for (const o of others) for (const [ax, az, ar] of circles(placed[i].p)) for (const [bx, bz, br] of circles(o)) assert.ok(Math.hypot(ax - bx, az - bz) >= ar + br - 0.05, `${placed[i].s} overlaps ${o[0]}`);
  }
});
